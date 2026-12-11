import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { buildApp } from '../../src/app.js';
import { generateSeedRows } from '../../src/db/seed.js';
const payouts = readFileSync(path.join(process.cwd(),'simulators/payouts.csv'),'utf8');
const bank = readFileSync(path.join(process.cwd(),'simulators/bank.csv'),'utf8');
describe('API (in-memory store; Postgres integration skipped when unavailable)', ()=>{
  const app=buildApp(); beforeAll(async()=>{ await app.ready(); }); afterAll(async()=>{ await app.close(); });
  it('health and ready', async ()=>{ expect((await app.inject({method:'GET',url:'/health'})).statusCode).toBe(200); expect((await app.inject({method:'GET',url:'/ready'})).statusCode).toBe(200); });
  it('full flow finds the five planted problems', async ()=>{
    const res=await app.inject({method:'POST',url:'/v1/imports',payload:{payoutCsv:payouts,bankCsv:bank,referenceDate:'2026-12-11'}});
    expect(res.statusCode).toBe(202); const body=JSON.parse(res.body); expect(body.status).toBe('REPORTED'); expect(body.totals.matched).toBe(3); expect(body.totals.unmatched).toBe(5);
    const ex=JSON.parse((await app.inject({method:'GET',url:`/v1/imports/${body.id}/exceptions?limit=100`})).body);
    expect(ex.items.map((e:{reasonCode:string})=>e.reasonCode).sort()).toEqual(['AMOUNT_MISMATCH','DUPLICATE','FEE_DIFFERENCE','MISSING_IN_BANK','TIMING']);
    expect(body.checklist.some((c:{status:string})=>c.status==='outstanding')).toBe(true);
    const pdf=await app.inject({method:'GET',url:`/v1/imports/${body.id}/dispute-pack.pdf`}); expect(pdf.statusCode).toBe(200); expect(pdf.headers['content-type']).toContain('application/pdf');
    const dig=JSON.parse((await app.inject({method:'GET',url:'/v1/digests/weekly'})).body); expect(dig.totals.unmatched).toBeGreaterThanOrEqual(5);
    const first=ex.items[0]; const resolved=await app.inject({method:'POST',url:`/v1/exceptions/${first.id}/resolve`,payload:{note:'checked'}}); expect(resolved.statusCode).toBe(200);
  });
  it('bad date gives FAILED with row errors', async ()=>{ const bad=readFileSync(path.join(process.cwd(),'simulators/invalid-date.csv'),'utf8'); const res=await app.inject({method:'POST',url:'/v1/imports',payload:{payoutCsv:bad,bankCsv:bank}}); const body=JSON.parse(res.body); expect(body.status).toBe('FAILED'); expect(body.rowErrors.length).toBeGreaterThan(0); });
  it('unknown import 404 with error shape', async ()=>{ const res=await app.inject({method:'GET',url:'/v1/imports/00000000-0000-0000-0000-000000000000'}); expect(res.statusCode).toBe(404); const b=JSON.parse(res.body); expect(b.code).toBe('NOT_FOUND'); expect(b.requestId).toBeDefined(); });
  it('seed is deterministic', ()=>{ expect(generateSeedRows(42)).toEqual(generateSeedRows(42)); });
});
