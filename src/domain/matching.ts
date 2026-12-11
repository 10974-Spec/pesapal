export interface PayoutInput { reference: string; amountMinor: number; paidOn: string; }
export interface BankInput { narration: string; amountMinor: number; postedOn: string; }
export interface MatchResult { payoutReference: string; bankNarration: string; confidence: number; method: 'exact'|'fuzzy'; feeDifferenceMinor: number; }
export interface PossibleMatch { payoutReference: string; bankNarration: string; confidence: number; }
export interface ExceptionResult { payoutReference: string; reasonCode: string; ageDays: number; ageBucket: string; suggestedAction: string; }
export interface ReconcileResult { matches: MatchResult[]; possible: PossibleMatch[]; exceptions: ExceptionResult[]; totals: { payouts: number; banks: number; matched: number; unmatched: number; matchedMinor: number; unmatchedMinor: number; }; }
export interface MatchConfig { feeToleranceMinor: number; dateWindowDays: number; confidenceThreshold: number; }
export function normalizeReference(ref: string): string { return ref.trim().toUpperCase().replace(/[\s\-_]+/g,''); }
export function parseDateStrict(s: string): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return null;
  const d = new Date(s+'T00:00:00Z'); if (Number.isNaN(d.getTime())) return null;
  if (d.toISOString().slice(0,10)!==s) return null; return d;
}
export function daysBetween(a: string, b: string): number {
  const da=parseDateStrict(a), db=parseDateStrict(b); if(!da||!db) return 0;
  return Math.round((db.getTime()-da.getTime())/86400000);
}
export function parseAmountMinor(raw: string): number | null {
  const s=String(raw).trim().replace(/,/g,''); if(!/^-?\d+(\.\d{1,2})?$/.test(s)) return null;
  const v=Math.round(parseFloat(s)*100); return Number.isFinite(v)?v:null;
}
export function levenshtein(a: string, b: string): number {
  const m=a.length,n=b.length; if(!m) return n; if(!n) return m;
  let prev=Array.from({length:n+1},(_,i)=>i);
  for(let i=1;i<=m;i++){ const cur=[i]; for(let j=1;j<=n;j++){ cur[j]=Math.min(prev[j]!+1, cur[j-1]!+1, prev[j-1]!+(a[i-1]===b[j-1]?0:1)); } prev=cur; }
  return prev[n]!;
}
export function referenceSimilarity(a: string, b: string): number {
  const na=normalizeReference(a), nb=normalizeReference(b); if(!na||!nb) return 0;
  if(na===nb) return 1; if(na.includes(nb)||nb.includes(na)) return 0.9;
  const d=levenshtein(na,nb); return Math.max(0, 1-d/Math.max(na.length,nb.length));
}
export function ageBucket(ageDays: number): string { if(ageDays<=2) return '1-2'; if(ageDays<=5) return '3-5'; return '6+'; }
export function confidenceFor(feeDiff: number, dateDiff: number, sim: number, cfg: MatchConfig): number {
  const feePart = 1 - Math.min(1, feeDiff/Math.max(1,cfg.feeToleranceMinor))*0.15;
  const datePart = dateDiff<=cfg.dateWindowDays ? 1 : Math.max(0, 1-(dateDiff-cfg.dateWindowDays)/7);
  return Math.round((0.7*sim + 0.2*feePart + 0.1*datePart)*100)/100;
}
export function matchRows(payouts: PayoutInput[], banks: BankInput[], cfg: MatchConfig, referenceDate: string): ReconcileResult {
  const sortedP=[...payouts].sort((a,b)=> normalizeReference(a.reference).localeCompare(normalizeReference(b.reference)) || a.paidOn.localeCompare(b.paidOn));
  const usedBank=new Set<number>(); const matches: MatchResult[]=[]; const possible: PossibleMatch[]=[]; const exceptions: ExceptionResult[]=[];
  const refCounts=new Map<string,number>(); for(const p of sortedP) refCounts.set(normalizeReference(p.reference),(refCounts.get(normalizeReference(p.reference))||0)+1);
  const seenRef=new Set<string>();
  for(const p of sortedP){
    const norm=normalizeReference(p.reference); const isDup=seenRef.has(norm); seenRef.add(norm);
    const ageDays=Math.max(0, daysBetween(p.paidOn, referenceDate));
    const mk=(code:string, action:string): ExceptionResult=>({payoutReference:p.reference, reasonCode:code, ageDays, ageBucket:ageBucket(ageDays), suggestedAction:action});
    if(isDup){ exceptions.push(mk('DUPLICATE','Check the payout export for a duplicated reference; confirm with support whether it was paid twice.')); continue; }
    // exact
    let exactIdx=-1; banks.forEach((b,i)=>{ if(usedBank.has(i)) return; if(normalizeReference(b.narration)===norm && b.amountMinor===p.amountMinor && Math.abs(daysBetween(p.paidOn,b.postedOn))<=cfg.dateWindowDays) exactIdx=i; });
    if(exactIdx>=0){ usedBank.add(exactIdx); const b=banks[exactIdx]!; matches.push({payoutReference:p.reference,bankNarration:b.narration,confidence:1,method:'exact',feeDifferenceMinor:0}); continue; }
    // fuzzy candidates
    const cands=banks.map((b,i)=>({i,b,sim:referenceSimilarity(p.reference,b.narration),feeDiff:Math.abs(b.amountMinor-p.amountMinor),dateDiff:Math.abs(daysBetween(p.paidOn,b.postedOn))})).filter(c=>!usedBank.has(c.i)).map(c=>({...c,conf:confidenceFor(c.feeDiff,c.dateDiff,c.sim,cfg)})).sort((a,b)=>b.conf-a.conf || a.feeDiff-b.feeDiff);
    const best=cands[0];
    if(best && best.sim>=0.8 && best.feeDiff<=cfg.feeToleranceMinor && best.dateDiff<=cfg.dateWindowDays && best.conf>=cfg.confidenceThreshold){
      usedBank.add(best.i); matches.push({payoutReference:p.reference,bankNarration:best.b.narration,confidence:best.conf,method:'fuzzy',feeDifferenceMinor:best.feeDiff}); continue;
    }
    if(best && best.conf>0 && best.conf<cfg.confidenceThreshold) possible.push({payoutReference:p.reference,bankNarration:best.b.narration,confidence:best.conf});
    if(best && best.sim>=0.9 && best.feeDiff>cfg.feeToleranceMinor && best.feeDiff<=cfg.feeToleranceMinor*5 && best.dateDiff<=cfg.dateWindowDays){
      exceptions.push(mk('FEE_DIFFERENCE','Compare the fee schedule for this payout; the bank amount is lower than the payout by more than the fee tolerance.')); continue;
    }
    if(best && best.sim>=0.9 && best.feeDiff===0 && best.dateDiff>cfg.dateWindowDays){
      exceptions.push(mk('TIMING','The bank amount matches but the posting date is outside the expected window; wait one more day or ask support to confirm the value date.')); continue;
    }
    if(best && best.sim>=0.9){
      exceptions.push(mk('AMOUNT_MISMATCH','The reference matches a bank entry but the amount differs beyond the fee tolerance; send both amounts to support.')); continue;
    }
    exceptions.push(mk('MISSING_IN_BANK','No matching bank entry was found; check whether the payout is still queued and raise it with support with this reference.'));
  }
  const matchedMinor=matches.reduce((s,m)=>{ const p=sortedP.find(x=>x.reference===m.payoutReference); return s+(p?p.amountMinor:0); },0);
  const unmatchedMinor=sortedP.filter(p=>!matches.some(m=>m.payoutReference===p.reference)).reduce((s,p)=>s+p.amountMinor,0);
  return { matches, possible, exceptions, totals:{payouts:payouts.length,banks:banks.length,matched:matches.length,unmatched:exceptions.length,matchedMinor,unmatchedMinor} };
}
