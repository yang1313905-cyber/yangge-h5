import path from 'node:path';
import { createCampaignServer } from './app.ts';

const PORT = Number(process.env.PORT ?? 3001);
const HOST = process.env.HOST ?? '0.0.0.0';
const DB_PATH = process.env.DB_PATH ?? path.resolve(process.cwd(), 'data', 'campaign.sqlite');
const H5_STATIC_DIR = path.resolve(process.cwd(), 'dist', 'h5');
const ADMIN_STATIC_DIR = path.resolve(process.cwd(), 'dist', 'admin');

const usingDefaultPassword = !process.env.ADMIN_PASSWORD;

const { server, db } = createCampaignServer({
  dbPath: DB_PATH,
  h5StaticDir: H5_STATIC_DIR,
  adminStaticDir: ADMIN_STATIC_DIR,
});

server.listen(PORT, HOST, () => {
  console.log(`[yangge-h5] Server running at http://127.0.0.1:${PORT}`);
  console.log(`[yangge-h5] C端 H5 入口:       http://127.0.0.1:${PORT}/`);
  console.log(`[yangge-h5] 管理员独立入口:    http://127.0.0.1:${PORT}/admin/`);
  console.log(`[yangge-h5] SQLite database:   ${DB_PATH}`);
  if (usingDefaultPassword) {
    console.warn(
      '[yangge-h5] WARN: 当前使用默认管理员口令，正式上线前请务必设置环境变量 ADMIN_PASSWORD 与 ADMIN_TOKEN_SECRET！',
    );
  }
});

function shutdown(): void {
  server.close(() => {
    db.close();
    process.exit(0);
  });
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
