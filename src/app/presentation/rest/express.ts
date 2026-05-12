import express, { Express, Request, Response, NextFunction } from 'express';
import {
  sendTextHandler,
  sendImageHandler,
  sendVideoHandler,
  sendDocumentHandler,
  sendAudioHandler,
  sendStickerHandler,
  sendPollHandler,
  startTypingHandler,
  stopTypingHandler,
} from './handlers/MessageHandler';
import { Sender } from '../../domain/send/Sender';

export interface WhatsAppDeps {
  sender: Sender;
}

export function setupRest(deps: WhatsAppDeps): Express {
  const app = express();

  app.use(express.json({ limit: '1mb' }));

  app.use((_req: Request, res: Response, next: NextFunction) => {
    res.locals.deps = deps;
    next();
  });

  app.use((req: Request, _res: Response, next: NextFunction) => {
    console.log(`[${new Date().toISOString()}] INCOMING: ${req.method} ${req.url}`);
    console.log(`[${new Date().toISOString()}] Headers:`, req.headers);
    console.log(`[${new Date().toISOString()}] Body:`, req.body);
    next();
  });

  app.post('/api/send/text', sendTextHandler);
  app.post('/api/send/image', sendImageHandler);
  app.post('/api/send/video', sendVideoHandler);
  app.post('/api/send/document', sendDocumentHandler);
  app.post('/api/send/audio', sendAudioHandler);
  app.post('/api/send/sticker', sendStickerHandler);
  app.post('/api/send/poll', sendPollHandler);
  app.post('/api/presence/typing/start', startTypingHandler);
  app.post('/api/presence/typing/stop', stopTypingHandler);

  app.use((_req: Request, res: Response) => {
    console.log(`[${new Date().toISOString()}] 404 - Route not found`);
    res.status(404).json({ error: 'Not Found' });
  });

  app.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
    console.error(`[${new Date().toISOString()}] 500 - Error:`, err.message);
    const message = err.message === 'Body too large' ? 'Payload too large' : err.message;
    const status = err.message === 'Body too large' ? 413 : 500;
    res.status(status).json({ error: message });
  });

  return app;
}