export type ImportStatus = 'UPLOADED'|'VALIDATED'|'MATCHING'|'REPORTED'|'FAILED';
const TRANSITIONS: Record<ImportStatus, ImportStatus[]> = {
  UPLOADED: ['VALIDATED','FAILED'],
  VALIDATED: ['MATCHING','FAILED'],
  MATCHING: ['REPORTED','FAILED'],
  REPORTED: [],
  FAILED: [],
};
export function canTransition(from: ImportStatus, to: ImportStatus): boolean { return TRANSITIONS[from].includes(to); }
export function transition(from: ImportStatus, to: ImportStatus): ImportStatus {
  if (!canTransition(from,to)) throw new Error(`Illegal transition ${from} -> ${to}`);
  return to;
}
export function legalTransitions(from: ImportStatus): ImportStatus[] { return [...TRANSITIONS[from]]; }
