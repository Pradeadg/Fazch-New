import type { IncomingMessage, ServerResponse } from 'node:http';
import { createApp } from '../../server.js';
import { configureHostedAuth, hostedAdminPreview } from './hostedAuth.js';

let appPromise: ReturnType<typeof createApp> | null = null;

function getApp() {
  if (!appPromise) {
    appPromise = createApp({ attachFrontend: false, hostedAdminPreview: hostedAdminPreview(), hostedAuth: configureHostedAuth() }).catch((err) => {
      appPromise = null;
      throw err;
    });
  }
  return appPromise;
}

export default async function handler(req: IncomingMessage, res: ServerResponse): Promise<void> {
  try {
    const app = await getApp();
    await new Promise<void>((resolve, reject) => {
      let settled = false;
      const cleanup = () => {
        res.off('finish', onDone);
        res.off('close', onDone);
        res.off('error', onError);
      };
      const onDone = () => {
        if (settled) return;
        settled = true;
        cleanup();
        resolve();
      };
      const onError = (err: unknown) => {
        if (settled) return;
        settled = true;
        cleanup();
        reject(err);
      };
      res.once('finish', onDone);
      res.once('close', onDone);
      res.once('error', onError);
      try {
        app(req as Parameters<typeof app>[0], res as Parameters<typeof app>[1]);
      } catch (err) {
        onError(err);
      }
    });
  } catch (err) {
    console.error('[FAZCH][Vercel] Serverless invocation failed:', err);
    if (!res.headersSent && !res.writableEnded) {
      res.statusCode = 500;
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.end(
        JSON.stringify({
          code: 'SERVERLESS_ERROR',
          message: 'Terjadi kesalahan saat memproses permintaan API.',
        })
      );
    }
  }
}
