const app = require('./src/app');
const env = require('./src/config/env');
const { connectDB, disconnectDB, isTransactionSupported } = require('./src/config/db');

let server;

async function startServer() {
  try {
    await connectDB(env.mongodbUri);
    if (env.isProduction && !isTransactionSupported()) {
      await disconnectDB();
      throw new Error('Hosted pilot requires replica-set transactions.');
    }

    server = app.listen(env.port, () => {
      console.log(
        `[NexSTOCK Server] Running in ${env.nodeEnv} mode at http://localhost:${env.port}`
      );
      console.log(`[NexSTOCK API] Base URL: http://localhost:${env.port}/api/v1`);
      console.log(`[NexSTOCK Docs] Swagger UI: http://localhost:${env.port}/api/v1/docs`);
    });
  } catch (err) {
    console.error('[NexSTOCK Startup Error]', err.message);
    process.exit(1);
  }
}

async function shutdown(signal) {
  console.log(`\n[NexSTOCK Server] Received ${signal}. Closing gracefully...`);
  if (server) {
    server.close(async () => {
      await disconnectDB();
      process.exit(0);
    });
  } else {
    await disconnectDB();
    process.exit(0);
  }
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));

startServer();
