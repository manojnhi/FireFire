import express from 'express';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import JSZip from 'jszip';
import { createServer as createViteServer } from 'vite';
import { WebSocketServer, WebSocket } from 'ws';
import { AuthoritativeMatchServer } from './server/authoritativeMatch.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PORT = 3000;

async function startServer(): Promise<void> {
  const app = express();
  app.use(express.json());

  const authMatch = new AuthoritativeMatchServer();

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, port: PORT, game: 'Emberfall (Fire Fire)' });
  });

  app.post('/api/matchmaking/session', (req, res) => {
    const body = (req.body ?? {}) as { displayName?: string; mmr?: number };
    const result = authMatch.createGuestSession(
      String(body.displayName ?? 'CalderaScout'),
      typeof body.mmr === 'number' ? body.mmr : 1000,
    );
    if (!result.ok) {
      res.status(400).json(result);
      return;
    }
    res.status(201).json(result);
  });

  app.get('/api/matchmaking/snapshot', (_req, res) => {
    res.json(authMatch.getSnapshot());
  });

  app.post('/api/reports', (req, res) => {
    const body = (req.body ?? {}) as {
      reporterId?: string;
      targetId?: string;
      reason?: string;
      details?: string;
    };
    const report = authMatch.submitReport(
      String(body.reporterId ?? 'guest'),
      String(body.targetId ?? 'unknown'),
      String(body.reason ?? 'unspecified'),
      String(body.details ?? ''),
    );
    res.status(201).json({ ok: true, report });
  });

  app.get('/api/download/emberfall-fire-fire-repo.zip', async (_req, res) => {
    const zip = new JSZip();
    const rootFiles = [
      'README.md',
      'LICENSE',
      'CONTRIBUTING.md',
      'SECURITY.md',
      'PRIVACY_POLICY_TEMPLATE.md',
      'CHANGELOG.md',
      '.gitignore',
      'package.json',
      'tsconfig.json',
      'vite.config.ts',
      'index.html',
      'server.ts',
      'metadata.json',
    ];
    for (const file of rootFiles) {
      const full = path.resolve(__dirname, file);
      if (fs.existsSync(full)) {
        zip.file(file, fs.readFileSync(full), { createFolders: false });
      }
    }

    const dirs = ['src', 'server', 'android', 'scripts', 'docs', '.github'];
    const skipNames = new Set(['node_modules', 'dist', 'build', '.gradle']);
    for (const dir of dirs) {
      const base = path.resolve(__dirname, dir);
      if (!fs.existsSync(base)) continue;
      const walk = (cur: string) => {
        for (const entry of fs.readdirSync(cur, { withFileTypes: true })) {
          if (skipNames.has(entry.name)) continue;
          const fp = path.join(cur, entry.name);
          const rel = path.relative(__dirname, fp).replace(/\\/g, '/');
          if (entry.isDirectory()) {
            walk(fp);
          } else {
            zip.file(rel, fs.readFileSync(fp), { createFolders: false });
          }
        }
      };
      walk(base);
    }

    const buffer = await zip.generateAsync({
      type: 'nodebuffer',
      compression: 'DEFLATE',
      compressionOptions: { level: 6 },
      platform: 'DOS',
    });
    res.setHeader('Content-Type', 'application/zip');
    res.setHeader('Content-Length', String(buffer.length));
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader(
      'Content-Disposition',
      'attachment; filename="emberfall-fire-fire-repo.zip"',
    );
    res.end(buffer);
  });

  const server = http.createServer(app);
  const wss = new WebSocketServer({ server, path: '/ws/match' });

  wss.on('connection', (ws: WebSocket, req) => {
    const reqUrl = new URL(req.url ?? '/ws/match', `http://127.0.0.1:${PORT}`);
    const token = reqUrl.searchParams.get('token') ?? '';
    const session = authMatch.verifyToken(token);
    if (!session) {
      ws.close(4401, 'Unauthorized session token');
      return;
    }

    const actor = authMatch.joinOrReconnectActor(session);
    ws.send(JSON.stringify({ type: 'welcome', actorId: actor.id, snapshot: authMatch.getSnapshot() }));

    ws.on('message', (raw) => {
      if (!authMatch.checkRateLimit(session.playerId, 30)) {
        ws.send(JSON.stringify({ type: 'rate_limited' }));
        return;
      }
      try {
        const msg = JSON.parse(String(raw)) as {
          type?: string;
          sentAt?: number;
          x?: number;
          y?: number;
          z?: number;
          yaw?: number;
          targetId?: string;
          isHeadshot?: boolean;
        };
        if (msg.type === 'ping') {
          ws.send(JSON.stringify({ type: 'pong', sentAt: msg.sentAt ?? Date.now() }));
        } else if (msg.type === 'move') {
          const check = authMatch.validateAndApplyMove(
            session.playerId,
            Number(msg.x ?? 0),
            Number(msg.y ?? 0),
            Number(msg.z ?? 0),
            Number(msg.yaw ?? 0),
          );
          if (!check.accepted) {
            ws.send(JSON.stringify({ type: 'correction', reason: check.reason, actor: check.actor }));
          }
        } else if (msg.type === 'shot' && msg.targetId) {
          const hit = authMatch.validateAndApplyShot(
            session.playerId,
            msg.targetId,
            Boolean(msg.isHeadshot),
          );
          ws.send(JSON.stringify({ type: 'shot_ack', ...hit }));
        }
      } catch {
        // Ignore malformed message safely
      }
    });

    ws.on('close', () => {
      authMatch.markDisconnected(session.playerId);
    });
  });

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`Emberfall (Fire Fire) dev server running at http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
