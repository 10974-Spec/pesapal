import { parse } from 'csv-parse/sync';
import { parseAmountMinor, parseDateStrict } from './matching.js';
export interface RowError { row: number; field: string; message: string; }
export interface ParsedCsv<T> { rows: T[]; errors: RowError[]; }
export function parsePayoutCsv(text: string, maxRows: number): ParsedCsv<{reference:string;amountMinor:number;paidOn:string}> {
  const rows: {reference:string;amountMinor:number;paidOn:string}[]=[]; const errors: RowError[]=[];
  let records: Record<string,string>[]; try{ records=parse(text,{columns:true,skip_empty_lines:true,trim:true}); }catch(e){ return {rows,errors:[{row:0,field:'csv',message:`Unparseable CSV: ${(e as Error).message}`}]}; }
  if(records.length>maxRows) errors.push({row:0,field:'csv',message:`Row count ${records.length} exceeds maximum ${maxRows}`});
  records.slice(0,maxRows).forEach((r,i)=>{ const row=i+2; const ref=r.reference??r.Reference??''; const amtRaw=r.amount??r.amount_minor??r.Amount??''; const date=r.paid_on??r.paidOn??r.date??'';
    if(!ref) errors.push({row,field:'reference',message:'Missing reference'});
    let amountMinor: number|null=null;
    if(r.amount_minor) { const n=Number(r.amount_minor); amountMinor=Number.isInteger(n)?n:null; } else amountMinor=parseAmountMinor(amtRaw);
    if(amountMinor===null||amountMinor<=0) errors.push({row,field:'amount',message:`Invalid amount: ${amtRaw}`});
    if(!parseDateStrict(date)) errors.push({row,field:'paid_on',message:`Invalid date format (expected YYYY-MM-DD): ${date}`});
    if(ref && amountMinor!==null && amountMinor>0 && parseDateStrict(date)) rows.push({reference:ref,amountMinor,paidOn:date});
  });
  return {rows,errors};
}
export function parseBankCsv(text: string, maxRows: number): ParsedCsv<{narration:string;amountMinor:number;postedOn:string}> {
  const rows: {narration:string;amountMinor:number;postedOn:string}[]=[]; const errors: RowError[]=[];
  let records: Record<string,string>[]; try{ records=parse(text,{columns:true,skip_empty_lines:true,trim:true}); }catch(e){ return {rows,errors:[{row:0,field:'csv',message:`Unparseable CSV: ${(e as Error).message}`}]}; }
  if(records.length>maxRows) errors.push({row:0,field:'csv',message:`Row count ${records.length} exceeds maximum ${maxRows}`});
  records.slice(0,maxRows).forEach((r,i)=>{ const row=i+2; const nar=r.narration??r.reference??r.Narration??''; const amtRaw=r.amount??r.amount_minor??r.Amount??''; const date=r.posted_on??r.postedOn??r.date??'';
    if(!nar) errors.push({row,field:'narration',message:'Missing narration'});
    let amountMinor: number|null=null;
    if(r.amount_minor) { const n=Number(r.amount_minor); amountMinor=Number.isInteger(n)?n:null; } else amountMinor=parseAmountMinor(amtRaw);
    if(amountMinor===null||amountMinor<=0) errors.push({row,field:'amount',message:`Invalid amount: ${amtRaw}`});
    if(!parseDateStrict(date)) errors.push({row,field:'posted_on',message:`Invalid date format (expected YYYY-MM-DD): ${date}`});
    if(nar && amountMinor!==null && amountMinor>0 && parseDateStrict(date)) rows.push({narration:nar,amountMinor,postedOn:date});
  });
  return {rows,errors};
}
