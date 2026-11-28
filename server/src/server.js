import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { env } from './config/env.js';
import { storageAdapter } from './config/firebase.js';
import { apiLimiter } from './middleware/rateLimiter.js';
import authRoutes from './routes/authRoutes.js';
import clientRoutes from './routes/clientRoutes.js';
import staffRoutes from './routes/staffRoutes.js';
import attendanceRoutes from './routes/attendanceRoutes.js';
import equipmentRoutes from './routes/equipmentRoutes.js';
import inventoryRoutes from './routes/inventoryRoutes.js';
import coachRoutes from './routes/coachRoutes.js';
import announcementRoutes from './routes/announcementRoutes.js';
import dashboardRoutes from './routes/dashboardRoutes.js';
import { AppError } from './utils/appError.js';

const app = express();
if (env.trustProxy) {
  app.set('trust proxy', 1);
}

app.use(
  helmet({
    crossOriginResourcePolicy: { policy: 'cross-origin' }
  })
);

const configuredOrigins = env.clientOrigin
  .split(',')
  .map((o) => o.trim())
  .filter(Boolean);
const allowedOrigins =
  env.nodeEnv === 'production'
    ? configuredOrigins
    : Array.from(new Set([...configuredOrigins, 'http://localhost:5173', 'http://127.0.0.1:5173']));

app.use(
  cors({
    origin: allowedOrigins,
    credentials: true
  })
);

app.use(express.json({ limit: '256kb' }));
app.use('/api', (_req, res, next) => {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('Pragma', 'no-cache');
  next();
});
app.use('/api', apiLimiter);

// Serve uploaded images safely when using local storage fallback
app.use('/uploads', express.static(storageAdapter.getLocalUploadsRoot()));

app.get('/api/health', (_req, res) => {
  res.json({
    status: 'ok',
    service: 'Bomba Fitness Gym API',
    location: 'Turo, Bocaue, Bulacan',
    timestamp: new Date().toISOString()
  });
});

app.use('/api/auth', authRoutes);
app.use('/api/clients', clientRoutes);
app.use('/api/staff', staffRoutes);
app.use('/api/attendance', attendanceRoutes);
app.use('/api/equipment', equipmentRoutes);
app.use('/api/inventory', inventoryRoutes);
app.use('/api/coaches', coachRoutes);
app.use('/api/announcements', announcementRoutes);
app.use('/api/dashboard', dashboardRoutes);

// Centralized /api/logs alias per Section 25
app.use('/api', dashboardRoutes);

app.use((_req, _res, next) => {
  next(new AppError(404, 'API endpoint not found.', 'ENDPOINT_NOT_FOUND'));
});

app.use((err, _req, res, _next) => {
  const statusCode = err.statusCode || 500;
  const payload = {
    error: statusCode >= 500 ? 'Internal server error.' : err.message,
    code: err.code || 'INTERNAL_ERROR'
  };
  if (err.details) {
    payload.details = err.details;
  }
  if (statusCode >= 500) {
    console.error('[API Error]', err);
  }
  res.status(statusCode).json(payload);
});

const server = app.listen(env.port, () => {
  console.log(`[Bomba Fitness API] Running on http://localhost:${env.port}`);
});
server.requestTimeout = 30_000;
server.headersTimeout = 15_000;
