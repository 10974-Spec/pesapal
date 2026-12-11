import { buildApp } from './app.js';
import { config } from './config/index.js';
const app = buildApp();
app.listen({ port: config.PORT, host: config.HOST }).then(()=>{ app.log.info(`Payout Reconciler listening on ${config.HOST}:${config.PORT}`); }).catch((e)=>{ app.log.error(e); process.exit(1); });
