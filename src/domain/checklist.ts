export interface ChecklistItem { document: string; reason: string; status: 'outstanding'|'not_required'; }
export function documentChecklist(reasonCodes: string[]): ChecklistItem[] {
  const all: ChecklistItem[] = [
    {document:'Bank statement for the payout period', reason:'Needed to prove whether a payout reached the bank.', status: reasonCodes.includes('MISSING_IN_BANK')||reasonCodes.includes('TIMING')?'outstanding':'not_required'},
    {document:'Payout export from the dashboard', reason:'Needed to confirm the reference and amount sent.', status: reasonCodes.includes('DUPLICATE')||reasonCodes.includes('AMOUNT_MISMATCH')?'outstanding':'not_required'},
    {document:'Fee schedule / payout fee breakdown', reason:'Needed to explain a fee difference.', status: reasonCodes.includes('FEE_DIFFERENCE')?'outstanding':'not_required'},
    {document:'Merchant verification / KYC documents', reason:'Outstanding verification can block a payout.', status: reasonCodes.includes('MISSING_IN_BANK')?'outstanding':'not_required'},
    {document:'Support ticket reference', reason:'Needed to track a dispute with support.', status: reasonCodes.length>0?'outstanding':'not_required'},
  ]; return all;
}
