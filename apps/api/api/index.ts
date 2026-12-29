import type { Request, Response } from 'express';
// @ts-ignore Bundled at build time into ../dist/server.js by `npm run build`
import app from '../dist/server.js';

export default function handler(req: Request, res: Response) {
  return app(req, res);
}
