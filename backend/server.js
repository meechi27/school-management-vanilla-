import 'dotenv/config';

import { createApp } from './app.js';
import { initDb, isDbConfigured } from './db.js';

const port = process.env.PORT || 3000;
const app = createApp(process.env.SESSION_SECRET);

if (isDbConfigured()) {
  initDb().catch((error) => {
    console.error('Failed to initialize database:', error);
  });
}

if (!process.env.VERCEL) {
  app.listen(port, () => {
    console.log(`School management API is running at http://localhost:${port}`);
  });
}

export default app;
