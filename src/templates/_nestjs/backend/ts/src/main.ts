import 'reflect-metadata';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { AppModule } from './app.module';

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule);
  const port = Number(process.env.PORT || 3000);
  const publicPath = path.resolve(process.cwd(), process.env.PUBLIC_DIR || 'public');
  const indexFile = path.join(publicPath, 'index.html');

  if (existsSync(publicPath)) {
    app.useStaticAssets(publicPath, { index: false });
  }

  // Runs before Nest routes: skip API requests, serve the built SPA for
  // client-side routes, and return JSON 404s for missing assets.
  const express = app.getHttpAdapter().getInstance();
  express.use((req: any, res: any, next: any) => {
    if (req.method !== 'GET' && req.method !== 'HEAD') return next();
    if (req.path === '/api' || req.path.startsWith('/api/')) return next();
    if (req.path.startsWith('/assets/')) {
      return res.status(404).json({ error: 'Asset not found' });
    }
    if (existsSync(indexFile)) {
      return res.sendFile(indexFile);
    }
    return res.status(404).json({ error: 'Frontend not built yet. Run `{{RUN}} build` first.' });
  });

  await app.init();
  await app.listen(port);
  console.log(`NestJS server running at http://localhost:${port}`);
  if (existsSync(publicPath)) {
    console.log(`Serving static frontend from: ${publicPath}`);
  }
}

bootstrap();
