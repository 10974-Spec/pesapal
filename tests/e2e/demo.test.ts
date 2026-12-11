import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { buildApp } from '../../src/app.js';
describe('demo script scenario', ()=>{
  it('uploads sample CSVs and reports five exceptions', async ()=>{
    const app=buildApp(); await app.ready();
    const payouts=readFileSync(path.join(process.cwd(),'simulators/payouts.csv'),'utf8');
    const bank=readFileSync(path.join(process.cwd(),'simulators/bank.csv'),'utf8');
    const res=await app.inject({method:'POST',url:'/v1/imports',payload:{payoutCsv:payouts,bankCsv:bank,referenceDate:'2026-12-11'}});
    expect(res.statusCode).toBe(202); const body=JSON.parse(res.body);
    expect(body.totals).toEqual(expect.objectContaining({payouts:8,banks:6,matched:3,unmatched:5}));
    await app.close();
  });
});
