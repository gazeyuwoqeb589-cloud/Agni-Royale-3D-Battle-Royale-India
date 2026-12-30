import express from 'express';
import http from 'http';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { WebSocketServer, WebSocket } from 'ws';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const IS_PROD = process.env.NODE_ENV === 'production';

interface PeerState {
  peerId: string;
  userId: string;
  shortUid: string;
  displayName: string;
  roomId: string;
  voiceJoined: boolean;
  speaking: boolean;
  lastState: Record<string, unknown> | null;
  ws: WebSocket;
  isAlive: boolean;
}

const rooms = new Map<string, Map<string, PeerState>>();

type ActivityStatus = 'viewing' | 'lobby' | 'playing' | 'left';
interface AnalyticsSession {
  sessionId: string;
  userId: string;
  shortUid: string;
  displayName: string;
  isGuest: boolean;
  status: ActivityStatus;
  matchesPlayed: number;
  totalPlaySeconds: number;
  totalKills: number;
  firstSeenMs: number;
  lastSeenMs: number;
}
const analyticsSessions = new Map<string, AnalyticsSession>();
const ANALYTICS_ACTIVE_WINDOW_MS = 90_000;
const ANALYTICS_MAX_SESSIONS = 500;
const ANALYTICS_RETENTION_MS = 24 * 60 * 60 * 1000;

function pruneAnalyticsSessions(now: number): void {
  if (analyticsSessions.size <= ANALYTICS_MAX_SESSIONS / 2) return;
  analyticsSessions.forEach((s, key) => {
    if (now - s.lastSeenMs > ANALYTICS_RETENTION_MS) {
      analyticsSessions.delete(key);
    }
  });
  if (analyticsSessions.size > ANALYTICS_MAX_SESSIONS) {
    const oldest = Array.from(analyticsSessions.entries()).sort((a, b) => a[1].lastSeenMs - b[1].lastSeenMs);
    const excess = analyticsSessions.size - ANALYTICS_MAX_SESSIONS;
    for (let i = 0; i < excess; i++) {
      analyticsSessions.delete(oldest[i][0]);
    }
  }
}

function sanitizeStatus(raw: unknown): ActivityStatus {
  if (raw === 'viewing' || raw === 'lobby' || raw === 'playing' || raw === 'left') return raw;
  return 'viewing';
}

function sanitizeId(raw: unknown, fallback = 'default'): string {
  if (typeof raw !== 'string') return fallback;
  const clean = raw.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64);
  return clean || fallback;
}

function sanitizeStr(raw: unknown, maxLen: number, fallback = ''): string {
  if (typeof raw !== 'string') return fallback;
  return raw.trim().slice(0, maxLen) || fallback;
}

function clampNum(raw: unknown, min: number, max: number, fallback: number): number {
  const n = Number(raw);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, n));
}

function sendJson(ws: WebSocket, payload: Record<string, unknown>): void {
  if (ws.readyState === WebSocket.OPEN) {
    try {
      ws.send(JSON.stringify(payload));
    } catch {
      // Ignore send errors on closing socket
    }
  }
}

function broadcastRoom(roomId: string, payload: Record<string, unknown>, excludePeerId?: string): void {
  const room = rooms.get(roomId);
  if (!room) return;
  const data = JSON.stringify(payload);
  room.forEach((peer, id) => {
    if (excludePeerId && id === excludePeerId) return;
    if (peer.ws.readyState === WebSocket.OPEN) {
      try {
        peer.ws.send(data);
      } catch {
        // Ignore broken peer
      }
    }
  });
}

function getRoomVoicePeers(roomId: string): Array<{ peerId: string; userId: string; displayName: string; speaking: boolean }> {
  const room = rooms.get(roomId);
  if (!room) return [];
  const list: Array<{ peerId: string; userId: string; displayName: string; speaking: boolean }> = [];
  room.forEach((peer) => {
    if (peer.voiceJoined) {
      list.push({
        peerId: peer.peerId,
        userId: peer.userId,
        displayName: peer.displayName,
        speaking: peer.speaking,
      });
    }
  });
  return list;
}

function removePeerFromRoom(peer: PeerState): void {
  const room = rooms.get(peer.roomId);
  if (!room) return;
  room.delete(peer.peerId);
  broadcastRoom(peer.roomId, {
    type: 'peer:leave',
    peerId: peer.peerId,
    userId: peer.userId,
    voicePeers: getRoomVoicePeers(peer.roomId),
  });
  if (room.size === 0) {
    rooms.delete(peer.roomId);
  }
}

function sanitizePlayerState(raw: unknown, peer: PeerState): Record<string, unknown> | null {
  if (!raw || typeof raw !== 'object') return null;
  const d = raw as Record<string, unknown>;
  return {
    userId: peer.userId,
    shortUid: peer.shortUid,
    displayName: peer.displayName,
    x: clampNum(d.x, -420, 420, 0),
    y: clampNum(d.y, -20, 180, 0),
    z: clampNum(d.z, -420, 420, 0),
    yaw: clampNum(d.yaw, -100, 100, 0),
    hp: clampNum(d.hp, 0, 200, 100),
    alive: Boolean(d.alive),
    phase: sanitizeStr(d.phase, 24, 'lobby'),
    skinId: sanitizeStr(d.skinId, 32, 'ranger'),
    gunSkinId: sanitizeStr(d.gunSkinId, 32, 'default'),
    weaponId: sanitizeStr(d.weaponId, 24, 'pistol'),
    parachuteOpen: Boolean(d.parachuteOpen),
    characterId: sanitizeStr(d.characterId, 32, 'recruit'),
    petId: sanitizeStr(d.petId, 32, 'none'),
    kills: Math.round(clampNum(d.kills, 0, 200, 0)),
    emoteId: sanitizeStr(d.emoteId, 24, 'none'),
    crouching: Boolean(d.crouching),
    downed: Boolean(d.downed),
    reviveTarget: typeof d.reviveTarget === 'string' ? sanitizeId(d.reviveTarget, '') : '',
    mapVariant: d.mapVariant === 'india' ? 'india' : 'normal',
    updatedAt: Date.now(),
  };
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '64kb' }));

  app.get('/api/health', (_req, res) => {
    let totalPeers = 0;
    rooms.forEach((r) => {
      totalPeers += r.size;
    });
    res.json({ ok: true, rooms: rooms.size, peers: totalPeers });
  });

  app.use(express.text({ type: 'text/plain', limit: '16kb' }));

  app.post('/api/analytics/beat', (req, res) => {
    try {
      const body = typeof req.body === 'string' ? JSON.parse(req.body) : req.body;
      if (!body || typeof body !== 'object') {
        res.status(400).json({ ok: false });
        return;
      }
      const d = body as Record<string, unknown>;
      const sessionId = sanitizeId(d.sessionId, '');
      if (!sessionId) {
        res.status(400).json({ ok: false });
        return;
      }
      const now = Date.now();
      const prev = analyticsSessions.get(sessionId);
      const next: AnalyticsSession = {
        sessionId,
        userId: sanitizeId(d.userId, prev?.userId || ''),
        shortUid: sanitizeStr(d.shortUid, 16, prev?.shortUid || ''),
        displayName: sanitizeStr(d.displayName, 32, prev?.displayName || 'Guest'),
        isGuest: Boolean(d.isGuest),
        status: sanitizeStatus(d.status),
        matchesPlayed: Math.max(prev?.matchesPlayed ?? 0, Math.round(clampNum(d.matchesPlayed, 0, 100000, 0))),
        totalPlaySeconds: Math.max(prev?.totalPlaySeconds ?? 0, Math.round(clampNum(d.totalPlaySeconds, 0, 100000000, 0))),
        totalKills: Math.max(prev?.totalKills ?? 0, Math.round(clampNum(d.totalKills, 0, 1000000, 0))),
        firstSeenMs: prev?.firstSeenMs ?? now,
        lastSeenMs: now,
      };
      analyticsSessions.set(sessionId, next);
      pruneAnalyticsSessions(now);
      res.json({ ok: true });
    } catch {
      res.status(400).json({ ok: false });
    }
  });

  app.post('/api/analytics/leave', (req, res) => {
    try {
      const body = typeof req.body === 'string' ? JSON.parse(req.body) : req.body;
      if (body && typeof body === 'object') {
        const d = body as Record<string, unknown>;
        const sessionId = sanitizeId(d.sessionId, '');
        const existing = sessionId ? analyticsSessions.get(sessionId) : undefined;
        if (existing) {
          existing.status = 'left';
          existing.lastSeenMs = Date.now();
          existing.totalPlaySeconds = Math.max(
            existing.totalPlaySeconds,
            Math.round(clampNum(d.totalPlaySeconds, 0, 100000000, existing.totalPlaySeconds))
          );
          existing.matchesPlayed = Math.max(
            existing.matchesPlayed,
            Math.round(clampNum(d.matchesPlayed, 0, 100000, existing.matchesPlayed))
          );
        }
      }
    } catch {
      // Ignore malformed beacon
    }
    res.json({ ok: true });
  });

  app.get('/api/analytics/summary', (_req, res) => {
    const now = Date.now();
    let liveActive = 0;
    let livePlaying = 0;
    let liveLobby = 0;
    let bouncedCount = 0;
    let guestCount = 0;
    const list: AnalyticsSession[] = [];

    analyticsSessions.forEach((s) => {
      const isLive = s.status !== 'left' && now - s.lastSeenMs <= ANALYTICS_ACTIVE_WINDOW_MS;
      if (s.isGuest) guestCount++;
      if (isLive) {
        liveActive++;
        if (s.status === 'playing') livePlaying++;
        else liveLobby++;
      } else if (s.matchesPlayed === 0 && s.totalPlaySeconds < 45) {
        bouncedCount++;
      }
      list.push(s);
    });

    list.sort((a, b) => b.totalPlaySeconds - a.totalPlaySeconds || b.lastSeenMs - a.lastSeenMs);

    res.json({
      liveActive,
      livePlaying,
      liveLobby,
      bouncedCount,
      guestCount,
      totalSessions: analyticsSessions.size,
      sessions: list.slice(0, 50),
      serverTimeMs: now,
    });
  });

  const server = http.createServer(app);
  const wss = new WebSocketServer({ server, path: '/ws', maxPayload: 32 * 1024 });

  wss.on('connection', (ws) => {
    let activePeer: PeerState | null = null;
    let stateCountWindow = 0;
    let windowStart = Date.now();

    ws.on('pong', () => {
      if (activePeer) activePeer.isAlive = true;
    });

    ws.on('message', (rawBuf) => {
      let msg: Record<string, unknown>;
      try {
        msg = JSON.parse(rawBuf.toString());
      } catch {
        return;
      }
      if (!msg || typeof msg !== 'object') return;
      const type = msg.type;

      if (type === 'join') {
        if (activePeer) {
          removePeerFromRoom(activePeer);
        }
        const roomId = sanitizeId(msg.roomId, 'main_arena');
        const userId = sanitizeId(msg.userId, `u_${Math.random().toString(36).slice(2, 10)}`);
        const peerId = sanitizeId(msg.peerId || userId, userId);
        const shortUid = sanitizeStr(msg.shortUid, 16, '');
        const displayName = sanitizeStr(msg.displayName, 24, 'Player');

        const peer: PeerState = {
          peerId,
          userId,
          shortUid,
          displayName,
          roomId,
          voiceJoined: false,
          speaking: false,
          lastState: null,
          ws,
          isAlive: true,
        };
        activePeer = peer;

        let room = rooms.get(roomId);
        if (!room) {
          room = new Map();
          rooms.set(roomId, room);
        }
        // Replace stale connection from same peerId
        const existing = room.get(peerId);
        if (existing && existing.ws !== ws) {
          try {
            existing.ws.close();
          } catch {
            // Ignore close failure
          }
        }
        room.set(peerId, peer);

        const existingStates: Record<string, unknown>[] = [];
        room.forEach((other) => {
          if (other.peerId !== peerId && other.lastState) {
            existingStates.push(other.lastState);
          }
        });

        sendJson(ws, {
          type: 'joined',
          roomId,
          peerId,
          peerCount: room.size,
          players: existingStates,
          voicePeers: getRoomVoicePeers(roomId),
        });

        broadcastRoom(
          roomId,
          {
            type: 'peer:join',
            peerId,
            userId,
            shortUid,
            displayName,
            peerCount: room.size,
          },
          peerId
        );
        return;
      }

      if (!activePeer) return;

      if (type === 'state') {
        const now = Date.now();
        if (now - windowStart > 1000) {
          windowStart = now;
          stateCountWindow = 0;
        }
        if (++stateCountWindow > 25) return; // Soft rate cap

        const cleanState = sanitizePlayerState(msg.state, activePeer);
        if (!cleanState) return;
        activePeer.lastState = cleanState;
        broadcastRoom(
          activePeer.roomId,
          {
            type: 'state',
            peerId: activePeer.peerId,
            state: cleanState,
          },
          activePeer.peerId
        );
        return;
      }

      if (type === 'hit') {
        const targetUserId = sanitizeId(msg.targetUserId, '');
        if (!targetUserId) return;
        const room = rooms.get(activePeer.roomId);
        if (!room) return;
        const dmg = clampNum(msg.damage, 1, 200, 15);
        const weapon = sanitizeStr(msg.weapon, 28, 'GUN');
        const headshot = Boolean(msg.headshot);
        room.forEach((target) => {
          if (target.userId === targetUserId) {
            sendJson(target.ws, {
              type: 'hit',
              fromUserId: activePeer!.userId,
              fromName: activePeer!.displayName,
              targetUserId,
              damage: dmg,
              weapon,
              headshot,
            });
          }
        });
        return;
      }

      if (type === 'gloo') {
        broadcastRoom(
          activePeer.roomId,
          {
            type: 'gloo',
            fromUserId: activePeer.userId,
            x: clampNum(msg.x, -420, 420, 0),
            y: clampNum(msg.y, -20, 180, 0),
            z: clampNum(msg.z, -420, 420, 0),
            rotY: clampNum(msg.rotY, -100, 100, 0),
            skinId: sanitizeStr(msg.skinId, 24, 'ice'),
          },
          activePeer.peerId
        );
        return;
      }

      if (type === 'voice:join') {
        activePeer.voiceJoined = true;
        const voicePeers = getRoomVoicePeers(activePeer.roomId);
        broadcastRoom(activePeer.roomId, {
          type: 'voice:peers',
          voicePeers,
          joinedPeerId: activePeer.peerId,
          joinedName: activePeer.displayName,
        });
        return;
      }

      if (type === 'voice:leave') {
        activePeer.voiceJoined = false;
        activePeer.speaking = false;
        broadcastRoom(activePeer.roomId, {
          type: 'voice:peers',
          voicePeers: getRoomVoicePeers(activePeer.roomId),
          leftPeerId: activePeer.peerId,
        });
        return;
      }

      if (type === 'voice:speaking') {
        const speaking = Boolean(msg.speaking);
        if (activePeer.speaking !== speaking) {
          activePeer.speaking = speaking;
          broadcastRoom(
            activePeer.roomId,
            {
              type: 'voice:speaking',
              peerId: activePeer.peerId,
              userId: activePeer.userId,
              speaking,
            },
            activePeer.peerId
          );
        }
        return;
      }

      if (type === 'rtc:offer' || type === 'rtc:answer' || type === 'rtc:ice') {
        const toPeerId = sanitizeId(msg.toPeerId, '');
        if (!toPeerId) return;
        const room = rooms.get(activePeer.roomId);
        const target = room?.get(toPeerId);
        if (!target) return;
        sendJson(target.ws, {
          type,
          fromPeerId: activePeer.peerId,
          fromUserId: activePeer.userId,
          fromName: activePeer.displayName,
          sdp: msg.sdp,
          candidate: msg.candidate,
        });
      }
    });

    ws.on('close', () => {
      if (activePeer) {
        removePeerFromRoom(activePeer);
        activePeer = null;
      }
    });

    ws.on('error', () => {
      if (activePeer) {
        removePeerFromRoom(activePeer);
        activePeer = null;
      }
    });
  });

  // Periodic heartbeat to clear dead connections
  const heartbeat = setInterval(() => {
    rooms.forEach((room) => {
      room.forEach((peer) => {
        if (!peer.isAlive) {
          try {
            peer.ws.terminate();
          } catch {
            // Ignore
          }
          removePeerFromRoom(peer);
          return;
        }
        peer.isAlive = false;
        try {
          peer.ws.ping();
        } catch {
          // Ignore
        }
      });
    });
  }, 30000);

  wss.on('close', () => clearInterval(heartbeat));

  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.use((req, res) => {
        if (req.path.startsWith('/api/')) {
          res.status(404).json({ error: 'Not found' });
          return;
        }
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`Agni Royale server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Server boot error:', err);
  process.exit(1);
});
