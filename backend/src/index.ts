import { createApp } from './app.js';
import { env } from './config/env.js';

const app = createApp();
app.listen(env.PORT, () => {
  console.log(`🍳 Bangsaen Krapao API + น้องกรอก running at http://localhost:${env.PORT}/api`);
});
