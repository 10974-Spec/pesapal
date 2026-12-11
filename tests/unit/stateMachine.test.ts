import { describe, it, expect } from 'vitest';
import { canTransition, transition, legalTransitions, type ImportStatus } from '../../src/domain/stateMachine.js';
const all: ImportStatus[]=['UPLOADED','VALIDATED','MATCHING','REPORTED','FAILED'];
describe('state machine', ()=>{
  it('allows UPLOADED>VALIDATED>MATCHING>REPORTED', ()=>{ expect(transition('UPLOADED','VALIDATED')).toBe('VALIDATED'); expect(transition('VALIDATED','MATCHING')).toBe('MATCHING'); expect(transition('MATCHING','REPORTED')).toBe('REPORTED'); });
  it('allows FAILED from any non-terminal step', ()=>{ for(const s of ['UPLOADED','VALIDATED','MATCHING'] as ImportStatus[]) expect(canTransition(s,'FAILED')).toBe(true); });
  it('rejects every illegal transition', ()=>{ for(const from of all) for(const to of all){ const legal=legalTransitions(from).includes(to); expect(canTransition(from,to)).toBe(legal); if(!legal) expect(()=>transition(from,to)).toThrow(); } });
  it('REPORTED and FAILED are terminal', ()=>{ expect(legalTransitions('REPORTED')).toEqual([]); expect(legalTransitions('FAILED')).toEqual([]); });
});
