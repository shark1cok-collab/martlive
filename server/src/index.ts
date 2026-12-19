import { createApp } from './app';
import { env } from './config/env';
import { closePool, query } from './config/db';

async function bootstrap() {
  const app = createApp();

  // Verify database connectivity on boot (warn clearly instead of crashing silently)
  try {
    await query('SELECT 1');
    console.log('Connected to PostgreSQL database successfully.');
  } catch (err) {
    console.error('Database connection failed during startup:', err);
    process.exit(1);
  }

  const server = app.listen(env.PORT, () => {
    console.log(`Kess Market Live API running on http://localhost:${env.PORT} (${env.NODE_ENV})`);
  });

  const shutdown = async (signal: string) => {
    console.log(`\nReceived ${signal}. Closing server gracefully...`);
    server.close(async () => {
      await closePool();
      process.exit(0);
    });
  };

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

bootstrap();
