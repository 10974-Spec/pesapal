// Deterministic synthetic seed (fixed seed, mulberry32). No real data.
export function mulberry32(seed: number){ return ()=>{ seed|=0; seed=(seed+0x6D2B79F5)|0; let t=Math.imul(seed^(seed>>>15),1|seed); t=(t+Math.imul(t^(t>>>7),61|t))^t; return ((t^(t>>>14))>>>0)/4294967296; }; }
export function generateSeedRows(seed=42){
  const rnd=mulberry32(seed); const payouts=[]; const banks=[];
  for(let i=0;i<10;i++){ const ref=`PSP-SEED-${1000+i}`; const amt=5000+Math.floor(rnd()*20000); const day=1+Math.floor(rnd()*9);
    payouts.push({reference:ref,amountMinor:amt*100,paidOn:`2026-12-${String(day).padStart(2,'0')}`});
    if(i%3!==0) banks.push({narration:ref,amountMinor:amt*100,postedOn:`2026-12-${String(day).padStart(2,'0')}`});
  } return {payouts,banks};
}
if (import.meta.url === `file://${process.argv[1]}`) { console.log(JSON.stringify(generateSeedRows(42),null,2)); }
