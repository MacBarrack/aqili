declare module '../dist/server.js' {
  import type { Express } from 'express';
  const app: Express;
  export { app };
  export default app;
}
