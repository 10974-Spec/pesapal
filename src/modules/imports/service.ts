import { randomUUID } from 'node:crypto';
import { parsePayoutCsv, parseBankCsv } from '../../domain/csv.js';
import { matchRows } from '../../domain/matching.js';
import { transition } from '../../domain/stateMachine.js';
import { documentChecklist } from '../../domain/checklist.js';
import type { AppConfig } from '../../config/index.js';
import { store, type ImportRecord } from '../../db/store.js';
import { AppError } from '../../lib/errors.js';
export function reconcileImport(rec: ImportRecord, cfg: AppConfig, referenceDate?: string){
  const refDate = referenceDate ?? new Date().toISOString().slice(0,10);
  rec.status = transition(rec.status,'VALIDATED');
  const result = matchRows(rec.payouts.map(p=>({reference:p.reference,amountMinor:p.amountMinor,paidOn:p.paidOn})), rec.banks.map(b=>({narration:b.narration,amountMinor:b.amountMinor,postedOn:b.postedOn})), {feeToleranceMinor:cfg.FEE_TOLERANCE_MINOR, dateWindowDays:cfg.DATE_WINDOW_DAYS, confidenceThreshold:cfg.CONFIDENCE_THRESHOLD}, refDate);
  rec.status = transition(rec.status,'MATCHING');
  const payoutByRef = new Map(rec.payouts.map(p=>[p.reference,p])); const bankByNar = new Map(rec.banks.map(b=>[b.narration,b]));
  rec.matches = result.matches.map(m=>({id:randomUUID(), payoutId:payoutByRef.get(m.payoutReference)?.id??'', bankId:bankByNar.get(m.bankNarration)?.id??'', confidence:m.confidence, method:m.method}));
  rec.exceptions = result.exceptions.map(e=>({id:randomUUID(), importId:rec.id, payoutId:payoutByRef.get(e.payoutReference)?.id??'', payoutReference:e.payoutReference, reasonCode:e.reasonCode, ageDays:e.ageDays, ageBucket:e.ageBucket, suggestedAction:e.suggestedAction, status:'open'}));
  rec.possible = result.possible; rec.totals = result.totals;
  rec.status = transition(rec.status,'REPORTED'); rec.updatedAt=new Date().toISOString();
  return rec;
}
export function createImportFromCsv(payoutCsv: string, bankCsv: string, cfg: AppConfig, referenceDate?: string): ImportRecord {
  const payouts = parsePayoutCsv(payoutCsv, cfg.MAX_ROWS); const banks = parseBankCsv(bankCsv, cfg.MAX_ROWS);
  const errors=[...payouts.errors, ...banks.errors];
  const rec = store.create();
  if(errors.length){ rec.status='FAILED'; rec.rowErrors=errors; rec.updatedAt=new Date().toISOString(); return rec; }
  rec.payouts = payouts.rows.map(r=>({id:randomUUID(), importId:rec.id, reference:r.reference, amountMinor:r.amountMinor, paidOn:r.paidOn}));
  rec.banks = banks.rows.map(r=>({id:randomUUID(), importId:rec.id, narration:r.narration, amountMinor:r.amountMinor, postedOn:r.postedOn}));
  return reconcileImport(rec, cfg, referenceDate);
}
export function getImportOrThrow(id: string): ImportRecord { const rec=store.get(id); if(!rec) throw new AppError('NOT_FOUND',404,`Import ${id} not found`); return rec; }
export function resolveException(id: string, note?: string){
  for(const imp of store.list()){ const ex=imp.exceptions.find(e=>e.id===id); if(ex){ ex.status='resolved'; if(note) ex.note=note; imp.updatedAt=new Date().toISOString(); return ex; } }
  throw new AppError('NOT_FOUND',404,`Exception ${id} not found`);
}
export function weeklyDigest(){
  const imports=store.list();
  const totals={imports:imports.length, payouts:0, banks:0, matched:0, unmatched:0, matchedMinor:0, unmatchedMinor:0};
  const byReason: Record<string,number>={}; const byBucket: Record<string,number>={};
  for(const imp of imports){ if(imp.totals){ totals.payouts+=imp.totals.payouts; totals.banks+=imp.totals.banks; totals.matched+=imp.totals.matched; totals.unmatched+=imp.totals.unmatched; totals.matchedMinor+=imp.totals.matchedMinor; totals.unmatchedMinor+=imp.totals.unmatchedMinor; }
    for(const e of imp.exceptions){ if(e.status==='open'){ byReason[e.reasonCode]=(byReason[e.reasonCode]??0)+1; byBucket[e.ageBucket]=(byBucket[e.ageBucket]??0)+1; } } }
  return { period:'weekly', generatedAt:new Date().toISOString(), totals, byReason, byBucket, checklist: documentChecklist(Object.keys(byReason)) };
}
export function checklistForImport(rec: ImportRecord){ return documentChecklist([...new Set(rec.exceptions.filter(e=>e.status==='open').map(e=>e.reasonCode))]); }
