import { Queue, Worker } from 'bullmq';
import IORedis from 'ioredis';
import { createImportFromCsv } from '../modules/imports/service.js';
import type { AppConfig } from '../config/index.js';
// In-memory fallback when REDIS_URL is not set (default in this demo VM).
// BullMQ is used when REDIS_URL is configured.
export type JobFn = () => void | Promise<void>;
export function enqueueLocal(fn: JobFn){ setTimeout(()=>{ void fn(); }, 0); }
export function createReconcileQueue(cfg: AppConfig){
  if(!cfg.REDIS_URL) return null;
  const connection = new IORedis(cfg.REDIS_URL, { maxRetriesPerRequest: null });
  return new Queue('reconcile', { connection });
}
export async function enqueueReconcile(queue: Queue | null, payoutCsv: string, bankCsv: string, cfg: AppConfig){
  if(queue){ await queue.add('reconcile', { payoutCsv, bankCsv }); return; }
  enqueueLocal(()=>{ /* reconciliation is synchronous in createImportFromCsv for the in-memory path; kept for observability */ });
}
export function startWorker(cfg: AppConfig){
  if(!cfg.REDIS_URL) return null;
  const connection = new IORedis(cfg.REDIS_URL, { maxRetriesPerRequest: null });
  return new Worker('reconcile', async (job)=>{ const { payoutCsv, bankCsv } = job.data as {payoutCsv:string;bankCsv:string}; createImportFromCsv(payoutCsv, bankCsv, cfg); }, { connection });
}
