import cors from 'cors';
import express from 'express';
import { env, isSupabaseConfigured } from './config/env.js';
import adminRoutes from './routes/adminRoutes.js';
import authRoutes from './routes/authRoutes.js';
import dashboardRoutes from './routes/dashboardRoutes.js';
import projectRoutes from './routes/projectRoutes.js';
import submissionRoutes from './routes/submissionRoutes.js';
import taskRoutes from './routes/taskRoutes.js';
import teamRoutes from './routes/teamRoutes.js';
import { errorHandler, notFoundHandler } from './utils/errors.js';

export function createApiRouter() {
  const apiRouter = express.Router();

  apiRouter.get('/health', (_req, res) => {
    res.json({
      success: true,
      data: {
        status: 'ok',
        database: isSupabaseConfigured ? 'supabase' : 'sqlite-local',
      },
    });
  });

  apiRouter.use('/auth', authRoutes);
  apiRouter.use('/dashboard', dashboardRoutes);
  apiRouter.use('/projects', projectRoutes);
  apiRouter.use('/teams', teamRoutes);
  apiRouter.use('/tasks', taskRoutes);
  apiRouter.use('/', submissionRoutes);
  apiRouter.use('/admin', adminRoutes);

  apiRouter.use(notFoundHandler);
  apiRouter.use(errorHandler);

  return apiRouter;
}

export function createBackendApp() {
  const app = express();
  app.set('trust proxy', 1);

  const allowedOrigins = new Set(
    [env.frontendUrl, 'http://localhost:3000', 'http://localhost:5173'].filter(Boolean)
  );

  app.use(
    cors({
      origin(origin, callback) {
        if (!origin || allowedOrigins.has(origin)) {
          return callback(null, true);
        }
        return callback(new Error('Origin not allowed by CORS'));
      },
      credentials: true,
    })
  );

  app.use(express.json({ limit: '2mb' }));
  app.use(express.urlencoded({ extended: true }));

  app.use('/api', createApiRouter());
  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
