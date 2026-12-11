import client from 'prom-client';
export const registry = new client.Registry();
client.collectDefaultMetrics({ register: registry });
export const httpDuration = new client.Histogram({ name:'http_request_duration_seconds', help:'HTTP request duration', labelNames:['method','route','status'], registers:[registry], buckets:[0.01,0.05,0.1,0.3,1,3] });
export const jobOutcomes = new client.Counter({ name:'reconcile_job_outcomes_total', help:'Reconcile job outcomes', labelNames:['outcome'], registers:[registry] });
export const matchedCounter = new client.Counter({ name:'payouts_matched_total', help:'Payouts matched', registers:[registry] });
export const exceptionCounter = new client.Counter({ name:'payout_exceptions_total', help:'Payout exceptions', labelNames:['reason'], registers:[registry] });
