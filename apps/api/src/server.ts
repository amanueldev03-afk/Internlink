// Bootstraps environment validation, starts the HTTP server, and handles graceful shutdown.
import { createApp } from './app.js';
import { env } from './config/env.js';

const app = createApp();

const server = app.listen(env.PORT, () => {
  console.log(
    `[internlink-api] Listening on http://localhost:${env.PORT} (${env.NODE_ENV})`,
  );
  console.log(`[internlink-api] Health check: http://localhost:${env.PORT}/api/health`);
  console.log(`[internlink-api] Better-Auth:  http://localhost:${env.PORT}/api/auth`);
});

function shutdown(signal: string) {
  console.log(`[internlink-api] Received ${signal}, shutting down gracefully...`);
  server.close(() => {
    console.log('[internlink-api] HTTP server closed.');
    process.exit(0);
  });
}

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));
