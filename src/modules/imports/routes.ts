import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { config } from '../../config/index.js';
import { store } from '../../db/store.js';
import { createImportFromCsv, getImportOrThrow, resolveException, weeklyDigest, checklistForImport } from './service.js';
import { ImportJsonSchema, ResolveSchema, PaginationSchema } from './schemas.js';
import { AppError } from '../../lib/errors.js';
import { paginate } from '../../lib/pagination.js';
import { buildDisputePackPdf } from '../../lib/pdf.js';
import { httpDuration, jobOutcomes, matchedCounter, exceptionCounter } from '../../plugins/metrics.js';
import { trace } from '@opentelemetry/api';
const idempotency = new Map<string, unknown>();
export function publicImport(rec: ReturnType<typeof getImportOrThrow>){
  return { id: rec.id, status: rec.status, createdAt: rec.createdAt, updatedAt: rec.updatedAt, totals: rec.totals ?? null, rowErrors: rec.rowErrors ?? [], possibleMatches: rec.possible, checklist: checklistForImport(rec) };
}
export async function registerImportRoutes(app: FastifyInstance){
  app.addHook('onResponse', async (req, reply)=>{ const route=(req.routeOptions?.url ?? req.url); httpDuration.observe({method:req.method, route, status:String(reply.statusCode)}, (Date.now()-(req as unknown as {startTime:number}).startTime||0)/1000); });
  app.addHook('onRequest', async (req)=>{ (req as unknown as {startTime:number}).startTime=Date.now(); });
  app.post('/v1/imports', async (req, reply)=>{
    const tracer = trace.getTracer('payout-reconciler'); const span=tracer.startSpan('import.create');
    try{
      const ct = req.headers['content-type'] ?? '';
      let payoutCsv='', bankCsv='', referenceDate: string|undefined;
      if(ct.includes('multipart/form-data')){
        const parts = req.parts(); for await (const part of parts){ if(part.type==='file'){ const buf=await part.toBuffer(); if(part.fieldname==='payouts') payoutCsv=buf.toString('utf8'); if(part.fieldname==='bank') bankCsv=buf.toString('utf8'); } else if(part.type==='field' && part.fieldname==='referenceDate') referenceDate=part.value as string; }
      } else {
        const parsed = ImportJsonSchema.safeParse(req.body); if(!parsed.success) throw new AppError('VALIDATION_ERROR',400,parsed.error.message);
        payoutCsv=parsed.data.payoutCsv; bankCsv=parsed.data.bankCsv; referenceDate=parsed.data.referenceDate;
      }
      if(!payoutCsv || !bankCsv) throw new AppError('VALIDATION_ERROR',400,'Both payouts and bank CSV files are required');
      if(payoutCsv.length>5_000_000 || bankCsv.length>5_000_000) throw new AppError('PAYLOAD_TOO_LARGE',413,'CSV file too large');
      const key = req.headers['idempotency-key'] as string|undefined; if(key && idempotency.has(key)) return reply.code(202).send(idempotency.get(key));
      const rec = createImportFromCsv(payoutCsv, bankCsv, config, referenceDate);
      jobOutcomes.inc({outcome: rec.status==='REPORTED'?'success':'failed'});
      if(rec.totals){ matchedCounter.inc(rec.totals.matched); for(const e of rec.exceptions) exceptionCounter.inc({reason:e.reasonCode}); }
      const body = publicImport(rec); if(key) idempotency.set(key, body);
      return reply.code(202).send(body);
    } finally { span.end(); }
  });
  app.get('/v1/imports/:id', async (req)=>{
    const { id } = z.object({id:z.string().uuid()}).parse(req.params); return publicImport(getImportOrThrow(id));
  });
  app.get('/v1/imports/:id/exceptions', async (req)=>{
    const { id } = z.object({id:z.string().uuid()}).parse(req.params);
    const q = PaginationSchema.parse(req.query); const rec=getImportOrThrow(id);
    const open=rec.exceptions.filter(e=>e.status==='open');
    const {items, nextCursor}=paginate(open, q.limit, q.cursor);
    return { items, nextCursor, total: open.length };
  });
  app.post('/v1/exceptions/:id/resolve', async (req, reply)=>{
    const { id } = z.object({id:z.string().uuid()}).parse(req.params);
    const parsed=ResolveSchema.safeParse(req.body ?? {}); if(!parsed.success) throw new AppError('VALIDATION_ERROR',400,parsed.error.message);
    const key=req.headers['idempotency-key'] as string|undefined; if(key && idempotency.has(key)) return reply.send(idempotency.get(key));
    const ex=resolveException(id, parsed.data.note); if(key) idempotency.set(key, ex); return ex;
  });
  app.get('/v1/imports/:id/dispute-pack.pdf', async (req, reply)=>{
    const { id } = z.object({id:z.string().uuid()}).parse(req.params); const rec=getImportOrThrow(id);
    const lines=['Payout Reconciler - Dispute Pack (unofficial demo, synthetic data)',`Import: ${rec.id}`,`Status: ${rec.status}`,`Totals: matched ${rec.totals?.matched??0} / unmatched ${rec.totals?.unmatched??0}`, 'Exceptions:'];
    for(const e of rec.exceptions) lines.push(`- ${e.payoutReference} ${e.reasonCode} age ${e.ageDays}d bucket ${e.ageBucket}: ${e.suggestedAction}`);
    lines.push('Checklist:'); for(const c of checklistForImport(rec)) lines.push(`- ${c.document} (${c.status})`);
    const pdf=buildDisputePackPdf(lines); reply.header('Content-Type','application/pdf').header('Content-Disposition',`attachment; filename="dispute-pack-${rec.id}.pdf"`); return reply.send(pdf);
  });
  app.get('/v1/digests/weekly', async ()=> weeklyDigest());
  app.get('/v1/imports', async (req)=>{ const q=PaginationSchema.parse(req.query); const {items,nextCursor}=paginate(store.list().map(publicImport), q.limit, q.cursor); return {items, nextCursor}; });
}
