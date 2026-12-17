import express from 'express';
import type { Request, Response, NextFunction } from 'express';
import http from 'http';
import crypto from 'crypto';
import { Server } from 'socket.io';
import type { Socket } from 'socket.io';
import client from 'prom-client';

// ELK=========================================================
type LogLevel = 'INFO' | 'WARN' | 'ERROR';

function logToElk(
  level: LogLevel,
  message: string,
  meta: Record<string, unknown> = {}
): void {
  const payload = {
    service: 'ws-server',
    level,
    message,
    ...meta,
    timestamp: new Date().toISOString(),
  };

  console.log(JSON.stringify(payload));

  fetch('http://logstash:8080', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  }).catch(() => {});
}
// ============================================================

interface JwtPayload {
  userId: number;
  username: string;
  email?: string;
  purpose?: string;
  exp?: number;
  iat?: number;
}

interface AuthenticatedSocket extends Socket {
  userId: number;
  username: string;
}

interface SendMessagePayload {
  receiverId: number;
  content: string;
}

interface MarkAsReadPayload {
  withUserId: number;
}

const app = express();

app.use((req: Request, _res: Response, next: NextFunction) => {
  logToElk('INFO', `HTTP ${req.method} ${req.url}`, {
    method: req.method,
    path: req.url,
  });
  next();
});

const register = new client.Registry();
client.collectDefaultMetrics({ register });

const activeWsConnections = new client.Gauge({
  name: 'ws_active_connections',
  help: 'Number of active websocket connexions',
  registers: [register],
});

app.get('/metrics', async (_req, res) => {
  res.set('Content-Type', register.contentType);
  res.end(await register.metrics());
});

app.get('/health', (_req: Request, res: Response) => {
  res.status(200).json({
    status: 'ok',
    service: 'ws-server',
    uptime: Math.floor(process.uptime()),
    timestamp: new Date().toISOString(),
  });
});

app.use(express.json());
const server = http.createServer(app);

const JWT_SECRET = process.env.JWT_SECRET;
if (!JWT_SECRET) {
  throw new Error('JWT_SECRET environment variable is required');
}
const INTERNAL_API_SECRET = process.env.INTERNAL_API_SECRET || '';
const INTERNAL_SECRET_HEADER = 'x-internal-secret';
const WEB_URL = process.env.WEB_URL || 'http://web:3000';
const PORT = process.env.PORT || 3001;

/**
 * @brief validates the shared internal secret header for server-to-server calls
 * @param req incoming express request
 * @return true if the secret matches INTERNAL_API_SECRET
 */
function hasValidInternalSecret(req: Request): boolean {
  const provided = req.header(INTERNAL_SECRET_HEADER);
  if (!INTERNAL_API_SECRET || !provided) {
    return false;
  }
  const expectedBuf = Buffer.from(INTERNAL_API_SECRET, 'utf8');
  const providedBuf = Buffer.from(provided, 'utf8');
  if (expectedBuf.length !== providedBuf.length) {
    return false;
  }
  return crypto.timingSafeEqual(expectedBuf, providedBuf);
}

const io = new Server(server, {
  cors: {
    origin: true,
    credentials: true,
    methods: ['GET', 'POST'],
  },
});

/**
 * @brief parses cookies from a header string
 * @param cookieHeader raw cookie header from request
 * @return map of cookie names to values
 */
function parseCookies(cookieHeader?: string): Record<string, string> {
  const cookies: Record<string, string> = {};
  if (!cookieHeader) return cookies;

  cookieHeader.split(';').forEach((pair) => {
    const parts = pair.split('=');
    const name = parts.shift()?.trim();
    if (name) {
      const rawValue = parts.join('=').trim();
      try {
        cookies[name] = decodeURIComponent(rawValue);
      } catch {
        cookies[name] = rawValue;
      }
    }
  });

  return cookies;
}

/**
 * @brief verifies and decodes a hs256 JWT using node crypto
 * @param token jwt string
 * @param secret shared secret string
 * @return decoded payload or null if invalid or expired
 */
function verifyJwt(token?: string, secret?: string): JwtPayload | null {
  try {
    if (!token || !secret) return null;
    const parts = token.split('.');
    if (parts.length !== 3) return null;

    const [headerB64, payloadB64, signatureB64] = parts;
    const expectedSig = crypto
      .createHmac('sha256', secret)
      .update(`${headerB64}.${payloadB64}`)
      .digest('base64url');

    const sigBuf = Buffer.from(signatureB64);
    const expBuf = Buffer.from(expectedSig);
    if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
      return null;
    }

    const payload = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf8')) as JwtPayload;
    if (payload.purpose !== 'session' || typeof payload.userId !== 'number') {
      return null;
    }
    if (payload.exp && Date.now() >= payload.exp * 1000) {
      return null;
    }

    return payload;
  } catch {
    return null;
  }
}

// active user socket sets: userId -> Set of socket ids
const onlineUsers = new Map<number, Set<string>>();

// grace period timers for disconnects: userId -> NodeJS.Timeout
const disconnectTimers = new Map<number, NodeJS.Timeout>();

// broadcast real-time notification to a specific user room (internal web container only)
app.post('/notify', (req: Request, res: Response) => {
  if (!hasValidInternalSecret(req)) {
    res.status(401).json({ error: 'unauthorized' });
    return;
  }

  const { userId, notification } = req.body || {};
  const targetUserId = parseInt(String(userId), 10);
  if (isNaN(targetUserId) || !notification) {
    res.status(400).json({ error: 'userId and notification required' });
    return;
  }

  io.to(`user:${targetUserId}`).emit('new_notification', notification);
  res.status(200).json({ ok: true });
});

// authenticate handshake before accepting connection
io.use((socket: Socket, next: (err?: Error) => void) => {
  const authHeader = socket.handshake.headers.authorization;
  const bearerToken = authHeader && authHeader.startsWith('Bearer ')
    ? authHeader.slice(7).trim()
    : undefined;

  const cookies = parseCookies(socket.handshake.headers.cookie);
  const token = socket.handshake.auth?.token || bearerToken || cookies['auth_token'];

  if (!token) {
    return next(new Error('authentication required'));
  }

  const payload = verifyJwt(token, JWT_SECRET);
  if (!payload || !payload.userId) {
    return next(new Error('invalid or expired session token'));
  }

  const authSocket = socket as AuthenticatedSocket;
  authSocket.userId = payload.userId;
  authSocket.username = payload.username;
  return next();
});

io.on('connection', async (rawSocket: Socket) => {
  activeWsConnections.inc();
  const socket = rawSocket as AuthenticatedSocket;
  const userId = socket.userId;
  console.log(`[ws-server] user ${socket.username} (${userId}) connected on socket ${socket.id}`);

  logToElk('INFO', 'New WebSocket connexion', { socketId: socket.id });

  // join private user room for targeted dm delivery
  socket.join(`user:${userId}`);

  // cancel pending offline timer if user reconnected quickly
  if (disconnectTimers.has(userId)) {
    clearTimeout(disconnectTimers.get(userId));
    disconnectTimers.delete(userId);
  }

  // track connected socket
  if (!onlineUsers.has(userId)) {
    onlineUsers.set(userId, new Set<string>());
  }
  const userSockets = onlineUsers.get(userId)!;
  userSockets.add(socket.id);
  const isFirstSocket = userSockets.size === 1;

  // register all socket listeners synchronously before awaiting any network calls
  socket.on('get_online_users', (callback: (userIds: number[]) => void) => {
    if (typeof callback === 'function') {
      callback(Array.from(onlineUsers.keys()));
    }
  });

  // handle direct message sending
  socket.on('send_message', async (data: SendMessagePayload, callback?: (res: any) => void) => {
    try {
      if (!data || typeof data !== 'object') {
        if (typeof callback === 'function') callback({ code: 'INVALID_BODY', error: 'invalid payload' });
        return;
      }

      const content = String(data.content || '').trim();
      const receiverId = parseInt(String(data.receiverId), 10);

      if (!content) {
        if (typeof callback === 'function') callback({ code: 'MESSAGE_EMPTY', error: 'message cannot be empty' });
        return;
      }

      if (isNaN(receiverId)) {
        if (typeof callback === 'function') callback({ code: 'INVALID_BODY', error: 'valid receiverId required' });
        return;
      }

      // save message to db via next.js api
      const response = await fetch(`${WEB_URL}/api/messages`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          [INTERNAL_SECRET_HEADER]: INTERNAL_API_SECRET,
        },
        body: JSON.stringify({
          content,
          receiverId,
          senderId: userId,
        }),
      });

      if (!response.ok) {
        const errorText = await response.text();
        console.error('[ws-server] db save failed:', response.status, errorText);
        // forward the api error code (e.g. NOT_FRIENDS) so the page can show a translated message
        let code = 'SERVER_ERROR';
        try {
          code = JSON.parse(errorText).code || code;
        } catch {
          // not json: keep the generic code
        }
        if (typeof callback === 'function') callback({ code, error: 'failed to save message' });
        return;
      }

      const savedMessage = await response.json();

      // deliver message exclusively to sender and receiver rooms
      io.to(`user:${receiverId}`).to(`user:${userId}`).emit('receive_message', savedMessage);

      if (typeof callback === 'function') {
        callback({ success: true, message: savedMessage });
      }
    } catch (error: any) {
      console.error('[ws-server] send_message error:', error.message);
      if (typeof callback === 'function') callback({ code: 'SERVER_ERROR', error: 'internal server error' });
    }
  });

  // mark conversation messages as read
  socket.on('mark_as_read', async (data: MarkAsReadPayload) => {
    try {
      const withUserId = parseInt(String(data?.withUserId), 10);
      if (isNaN(withUserId)) return;

      const patchRes = await fetch(`${WEB_URL}/api/messages`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          [INTERNAL_SECRET_HEADER]: INTERNAL_API_SECRET,
        },
        body: JSON.stringify({
          readerId: userId,
          withUserId,
        }),
      });

      if (!patchRes.ok) return;

      // notify sender that their messages were read
      io.to(`user:${withUserId}`).emit('messages_read', {
        readerId: userId,
        withUserId,
      });
    } catch (err: any) {
      console.error('[ws-server] mark_as_read error:', err.message);
    }
  });

  // handle client disconnect
  socket.on('disconnect', () => {
    activeWsConnections.dec();
    logToElk('INFO', 'WebSocket disconection', { socketId: socket.id });
    const currentSockets = onlineUsers.get(userId);
    if (currentSockets) {
      currentSockets.delete(socket.id);

      // if user has no remaining open connections, start grace period
      if (currentSockets.size === 0) {
        const timer = setTimeout(async () => {
          onlineUsers.delete(userId);
          disconnectTimers.delete(userId);

          const now = new Date().toISOString();
          try {
            await fetch(`${WEB_URL}/api/users/status`, {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                [INTERNAL_SECRET_HEADER]: INTERNAL_API_SECRET,
              },
              body: JSON.stringify({ userId, isOnline: false }),
            });
          } catch (err: any) {
            console.error('[ws-server] failed to update offline status:', err.message);
          }

          io.emit('user_status', { userId, isOnline: false, lastSeenAt: now });
        }, 5000);

        disconnectTimers.set(userId, timer);
      }
    }

    console.log(`[ws-server] socket ${socket.id} closed for user ${userId}`);
  });

  // mark user online if this is their first active connection
  if (isFirstSocket) {
    try {
      const statusRes = await fetch(`${WEB_URL}/api/users/status`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          [INTERNAL_SECRET_HEADER]: INTERNAL_API_SECRET,
        },
        body: JSON.stringify({ userId, isOnline: true }),
      });

      if (statusRes.status === 404) {
        console.warn(`[ws-server] user ${userId} not found in db, disconnecting`);
        userSockets.delete(socket.id);
        if (userSockets.size === 0) {
          onlineUsers.delete(userId);
        }
        socket.disconnect(true);
        return;
      }
    } catch (err: any) {
      console.error('[ws-server] failed to update online status:', err.message);
    }

    // broadcast presence only if user is still connected after the async call
    if (socket.connected) {
      io.emit('user_status', { userId, isOnline: true });
    }
  }
});

server.listen(PORT, () => {
  console.log(`[ws-server] listening on port ${PORT}`);
});

