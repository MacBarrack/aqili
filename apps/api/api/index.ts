import type { Request, Response } from 'express';
import app from '../dist/server.js';

export default function handler(req: Request, res: Response) {
  return app(req, res);
}
