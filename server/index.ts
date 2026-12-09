import path from 'node:path';
import { createCampaignServer } from './app.ts';

const PORT = Number(process.env.PORT ?? 3001);
const HOST = process.env.HOST ?? '0.0.0.0';
const DB_PATH = process.env.DB_PATH ?? path.resolve(process.cwd(), 'data', 'campaign.sqlite');
const STATIC_DIR = path.resolve(process.cwd(), 'dist', 'client');

const { server, db } = createCampaignServer({
  dbPath: DB_PATH,
  staticDir: STATIC_DIR,
});

server.listen(PORT, HOST, () => {
  console.log(`[yangge-h5] Server running at http://127.0.0.1:${PORT}`);
  console.log(`[yangge-h5] SQLite database: ${DB_PATH}`);
});

function shutdown(): void {
  server.close(() => {
    db.close();
    process.exit(0);
  });
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
