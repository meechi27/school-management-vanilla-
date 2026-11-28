import 'dotenv/config';

import { createApp } from './app.js';

const port = process.env.PORT || 3000;
const app = createApp(process.env.SESSION_SECRET);

if (!process.env.VERCEL) {
  app.listen(port, () => {
    console.log(`School management API is running at http://localhost:${port}`);
  });
}

export default app;
