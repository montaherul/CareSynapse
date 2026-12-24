import express from 'express';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import swaggerUi from 'swagger-ui-express';
import { parse } from 'yaml';
import authRoutes from './routes/authRoutes.js';
import demoResetRoutes from './routes/demoResetRoutes.js';
import healthRoutes from './routes/healthRoutes.js';
import patientsRoutes from './routes/patientsRoutes.js';
import aiRoutes from './routes/aiRoutes.js';
import capacityRoutes from './routes/capacityRoutes.js';
import referralRoutes from './routes/referralRoutes.js';
import ambulanceRoutes from './routes/ambulanceRoutes.js';
import vitalsRoutes from './routes/vitalsRoutes.js';
import adminRoutes from './routes/adminRoutes.js';

const app = express();
const serverDir = path.dirname(fileURLToPath(import.meta.url));
const clientBuildDir = path.resolve(serverDir, '../../dist');
const openApiPath = path.resolve(serverDir, '../openapi.yaml');
const openApiDocument = parse(readFileSync(openApiPath, 'utf8'));

app.disable('x-powered-by');
app.use(express.json({ limit: '32kb' }));
app.use('/api', (_request, response, next) => {
  response.set('Cache-Control', 'no-store');
  next();
});

app.use('/api', healthRoutes);
app.use('/api', authRoutes);
app.use('/api/patients', patientsRoutes);
app.use('/api/ai', aiRoutes);
app.use('/api', capacityRoutes);
app.use('/api', referralRoutes);
app.use('/api', ambulanceRoutes);
app.use('/api', vitalsRoutes);
app.use('/api', adminRoutes);
app.use('/api', demoResetRoutes);

app.get('/api/openapi.yaml', (_request, response) => {
  response.type('application/yaml').sendFile(openApiPath);
});
app.get('/api/openapi.json', (_request, response) => {
  response.json(openApiDocument);
});
app.use('/api/docs', swaggerUi.serve, swaggerUi.setup(openApiDocument, {
  customSiteTitle: 'CareSynapse API'
}));

app.use('/api', (_request, response) => {
  response.status(404).json({ error: 'API route not found.' });
});

if (process.env.NODE_ENV === 'production') {
  app.use(express.static(clientBuildDir));
  app.get(/.*/, (request, response, next) => {
    if (request.method !== 'GET' || !request.accepts('html')) return next();
    response.sendFile(path.join(clientBuildDir, 'index.html'));
  });
}

app.use((error, _request, response, _next) => {
  console.error(error);
  response.status(500).json({ error: 'Internal server error.' });
});

export default app;
