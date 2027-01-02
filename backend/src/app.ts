/**
 * Express application configuration
 *
 * This file sets up the Express application with all middleware,
 * routes, and error handling. It exports the configured app instance
 * which can be used by the server entry point.
 *
 * @module app
 */

import express, { Application, Request } from 'express';
import helmet from 'helmet';
import cors from 'cors';
import morgan from 'morgan';

import { env, isDevelopment, isProduction } from './config/env.js';
import { notFound } from './middleware/notFound.js';
import { errorHandler } from './middleware/errorHandler.js';
import { apiRouter } from './routes/index.js';

const DEFAULT_ALLOWED_ORIGINS = [
  'https://propaar.netlify.app',
  'chrome-extension://fjooklahcpljejjjcojldnfhhbjgabpd',
  ...(!isProduction || env.FRONTEND_URL.startsWith('https:') ? [new URL(env.FRONTEND_URL).origin] : []),
];

function getAllowedOrigins(): string[] {
  const configuredOrigins = process.env['ALLOWED_ORIGINS']
    ?.split(',')
    .map((origin) => origin.trim())
    .filter((origin) => !isProduction ? Boolean(origin) : /^(https:\/\/[^/]+|chrome-extension:\/\/[a-p]{32})$/.test(origin)) ?? [];

  return Array.from(new Set([...DEFAULT_ALLOWED_ORIGINS, ...configuredOrigins]));
}

/**
 * Create and configure Express application
 *
 * @returns {Application} Configured Express application
 */
export const createApp = (): Application => {
  const app = express();
  if (env.TRUST_PROXY_HOPS) app.set('trust proxy', env.TRUST_PROXY_HOPS);

  // ============================================
  // Security Middleware
  // ============================================

  // Helmet: Sets various HTTP headers to secure the app
  // Reference: https://helmetjs.github.io/
  app.use(helmet());

  // Reject untrusted browser origins before a cookie-authenticated request can change state.
  const allowedOrigins = new Set(getAllowedOrigins());
  const publicPing = cors({ origin: '*', methods: ['GET'], credentials: false });
  const appCors = cors({ origin: true, credentials: true });
  app.use((req, res, next) => {
    // The extension warms the public status endpoint from the editor without cookies.
    if (req.method === 'GET' && req.path === '/') {
      publicPing(req, res, next);
      return;
    }
    const origin = req.get('Origin');
    const local = isDevelopment && origin && /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin);
    const write = !['GET', 'HEAD', 'OPTIONS'].includes(req.method);
    if ((origin && !allowedOrigins.has(origin) && !local) || (isProduction && write && !origin)) {
      res.status(403).json({ error: 'Origin not allowed.' });
      return;
    }
    appCors(req, res, next);
  });

  // ============================================
  // Logging Middleware
  // ============================================

  // Do not log query parameters, referrers or authentication links.
  morgan.token('route-path', (req: Request) => req.route?.path ? req.baseUrl + req.route.path : '[unmatched]');
  app.use(
    morgan(':method :route-path :status :response-time ms', {
      skip: (req: Request) => req.url === '/health', // Skip health check logs in production
    })
  );

  // ============================================
  // Body Parsing Middleware
  // ============================================

  app.use((req, res, next) => {
    if (req.is('application/x-www-form-urlencoded') || req.is('multipart/form-data') || req.is('text/plain')) {
      res.sendStatus(415);
      return;
    }
    next();
  });
  app.use('/api/v1/auth', express.json({ limit: '20kb' }));
  app.use(express.json({ limit: '512kb' }));

  // ============================================
  // API Routes
  // ============================================

  // Mount API routes
  app.use(apiRouter);

  // Future routes will be imported and mounted here
  // Example: app.use('/api/v1/users', userRoutes);

  // ============================================
  // 404 Handler
  // ============================================

  // This must be placed after all other routes
  app.use(notFound);

  // ============================================
  // Error Handler
  // ============================================

  // This must be the last middleware
  app.use(errorHandler);

  return app;
};
