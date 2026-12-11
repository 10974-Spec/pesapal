import Fastify from 'fastify';
import cors from '@fastify/cors';
import helmet from '@fastify/helmet';
import rateLimit from '@fastify/rate-limit';
import multipart from '@fastify/multipart';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { config, corsOrigins } from './config/index.js';
import { registerImportRoutes } from './modules/imports/routes.js';
import { AppError, errorBody } from './lib/errors.js';
import { registry } from './plugins/metrics.js';
import { store } from './db/store.js';
export function buildApp(){
  const app = Fastify({ logger: { level: config.LOG_LEVEL }, genReqId: ()=>crypto.randomUUID(), disableRequestLogging: config.NODE_ENV==='test' });
  app.register(cors, { origin: corsOrigins(config) });
  app.register(helmet);
  app.register(rateLimit, { max: config.RATE_LIMIT_MAX, timeWindow: '1 minute' });
  app.register(multipart, { limits: { fileSize: 5_000_000 } });
  app.setErrorHandler((err, req, reply)=>{
    const requestId = req.id;
    if(err instanceof AppError) return reply.code(err.status).send(errorBody(err.code, err.message, requestId));
    if((err as {validation?: unknown}).validation) return reply.code(400).send(errorBody('VALIDATION_ERROR', (err as Error).message, requestId));
    req.log.error(err); return reply.code(500).send(errorBody('INTERNAL_ERROR','Internal error', requestId));
  });
  app.get('/health', async ()=>({ status:'ok' }));
  app.get('/ready', async ()=>({ status: store ? 'ok':'error', dependencies:{ store:'in-memory', postgres: config.DATABASE_URL ? 'configured (migrations available)' : 'not configured', redis: config.REDIS_URL ? 'configured' : 'in-memory queue' } }));
  app.get('/metrics', async (_req, reply)=>{ reply.header('Content-Type', registry.contentType); return registry.metrics(); });
  app.get('/docs', async ()=>{
    try{ const dir=path.dirname(fileURLToPath(import.meta.url)); const yaml=readFileSync(path.join(dir,'..','docs','openapi.yaml'),'utf8'); return { openapi:'3.0.3', source:'docs/openapi.yaml', yaml }; }catch{ return { openapi:'3.0.3', info:{title:'Payout Reconciler API', version:'1.0.0'} }; }
  });
  app.get('/', async (_req, reply)=>{ reply.header('Content-Type','text/html'); try{ const dir=path.dirname(fileURLToPath(import.meta.url)); return readFileSync(path.join(dir,'..','web','index.html'),'utf8'); }catch{ return '<h1>Payout Reconciler</h1><p>Upload via POST /v1/imports</p>'; } });
  app.register(registerImportRoutes);
  return app;
}
