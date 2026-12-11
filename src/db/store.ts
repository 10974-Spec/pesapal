import { randomUUID } from 'node:crypto';
import type { ImportStatus } from '../domain/stateMachine.js';
export interface PayoutRow { id:string; importId:string; reference:string; amountMinor:number; paidOn:string; }
export interface BankRow { id:string; importId:string; narration:string; amountMinor:number; postedOn:string; }
export interface MatchRow { id:string; payoutId:string; bankId:string; confidence:number; method:string; }
export interface ExceptionRow { id:string; importId:string; payoutId:string; payoutReference:string; reasonCode:string; ageDays:number; ageBucket:string; suggestedAction:string; status:string; note?:string; }
export interface ImportRecord { id:string; status:ImportStatus; createdAt:string; updatedAt:string; payouts:PayoutRow[]; banks:BankRow[]; matches:MatchRow[]; exceptions:ExceptionRow[]; possible:{payoutReference:string;bankNarration:string;confidence:number}[]; totals?:{payouts:number;banks:number;matched:number;unmatched:number;matchedMinor:number;unmatchedMinor:number}; rowErrors?:{row:number;field:string;message:string}[]; }
export class InMemoryStore {
  imports = new Map<string, ImportRecord>();
  create(): ImportRecord { const now=new Date().toISOString(); const rec:ImportRecord={id:randomUUID(),status:'UPLOADED',createdAt:now,updatedAt:now,payouts:[],banks:[],matches:[],exceptions:[],possible:[]}; this.imports.set(rec.id,rec); return rec; }
  get(id:string){ return this.imports.get(id); }
  list(){ return [...this.imports.values()].sort((a,b)=>b.createdAt.localeCompare(a.createdAt)); }
}
export const store = new InMemoryStore();
