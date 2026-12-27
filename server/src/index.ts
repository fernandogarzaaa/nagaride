import express from 'express';
import cors from 'cors';
import http from 'node:http';
import path from 'node:path';
import fs from 'node:fs';
import { WebSocketServer, WebSocket } from 'ws';
import { db, seedDatabase, getStoplightsFromDb, getTrafficFromDb, getFloodAlertsFromDb } from './db.js';
import {
  NAGA_ROUTES,
  NAGA_LANDMARKS,
  INITIAL_VEHICLES,
  type LiveVehicle,
} from './data/nagaData.js';
import { generateAiCommuteAdvice, generateTrafficPrediction } from './ai.js';

import {
  ALLOWED_CHANNELS,
  ALLOWED_FLOOD_STATUS,
  ALLOWED_STOPLIGHT_STATUS,
  ALLOWED_TRAFFIC_LEVEL,
  ALLOWED_VEHICLE_TYPES,
  cleanText,
  isValidNagaCoord,
  rateLimit,
  securityHeaders,
} from './security.js';

seedDatabase();

const app = express();
app.disable('x-powered-by');
app.set('trust proxy', 1);
app.use(securityHeaders);
app.use(cors());
app.use(express.json({ limit: '64kb' }));

const server = http.createServer(app);
const wss = new WebSocketServer({ server, path: '/ws' });

const SIMULATE_VEHICLES = process.env.SIMULATE_VEHICLES !== 'false';
const DRIVER_API_KEY = process.env.DRIVER_API_KEY || '';

let simulatedVehicles: LiveVehicle[] = SIMULATE_VEHICLES ? structuredClone(INITIAL_VEHICLES) : [];
const realVehicles = new Map<string, LiveVehicle & { lastSeenMs: number }>();

function getAllActiveVehicles(): LiveVehicle[] {
  const now = Date.now();
  for (const [id, v] of realVehicles.entries()) {
    if (now - v.lastSeenMs > 120_000) {
      realVehicles.delete(id);
    }
  }
  const liveReal = Array.from(realVehicles.values()).map(({ lastSeenMs: _ts, ...v }) => v);
  return [...liveReal, ...simulatedVehicles];
}

function upsertRealVehicleTelemetry(payload: any): LiveVehicle | null {
  const lat = Number(payload?.lat);
  const lng = Number(payload?.lng);
  if (!isValidNagaCoord(lat, lng)) return null;

  const route = NAGA_ROUTES.find((r) => r.id === payload.routeId || r.code === payload.routeCode) || NAGA_ROUTES[0];
  const plate = String(payload.plateNumber || 'LIVE-UNIT').toUpperCase().slice(0, 16);
  const id = String(payload.id || `real-${plate}`);

  const vehicle: LiveVehicle & { lastSeenMs: number } = {
    id,
    plateNumber: plate,
    routeId: route.id,
    routeCode: route.code,
    type: payload.type === 'tricycle' || payload.type === 'ejeep' ? payload.type : 'jeepney',
    lat: Number(lat.toFixed(6)),
    lng: Number(lng.toFixed(6)),
    heading: Number.isFinite(Number(payload.heading)) ? Math.round(Number(payload.heading)) : 0,
    speedKmh: Number.isFinite(Number(payload.speedKmh)) ? Math.max(0, Math.round(Number(payload.speedKmh))) : 20,
    occupancy:
      payload.occupancy === 'Standing' || payload.occupancy === 'Full' ? payload.occupancy : 'Seats Available',
    driverName: String(payload.driverName || 'Live Naga Driver').slice(0, 40),
    rating: 4.9,
    reviewCount: 1,
    pathIndex: 0,
    direction: 1,
    lastSeenMs: Date.now(),
  };

  realVehicles.set(id, vehicle);
  return vehicle;
}

function broadcast(type: string, payload: unknown) {
  const msg = JSON.stringify({ type, payload, ts: Date.now() });
  for (const client of wss.clients) {
    if (client.readyState === WebSocket.OPEN) {
      client.send(msg);
    }
  }
}

// Simulate realistic GPS movement for demo/fallback fleet when SIMULATE_VEHICLES !== 'false'
setInterval(() => {
  if (SIMULATE_VEHICLES) {
    simulatedVehicles = simulatedVehicles.map((v) => {
      const route = NAGA_ROUTES.find((r) => r.id === v.routeId);
      if (!route || route.path.length < 2) return v;

      let nextIdx = v.pathIndex + v.direction;
      let nextDir = v.direction;
      if (nextIdx >= route.path.length) {
        nextDir = -1;
        nextIdx = route.path.length - 2;
      } else if (nextIdx < 0) {
        nextDir = 1;
        nextIdx = 1;
      }

      const target = route.path[nextIdx];
      const dLat = target[0] - v.lat;
      const dLng = target[1] - v.lng;
      const dist = Math.hypot(dLat, dLng);

      if (dist < 0.0004) {
        return { ...v, lat: target[0], lng: target[1], pathIndex: nextIdx, direction: nextDir };
      }

      const step = 0.00035;
      const newLat = v.lat + (dLat / dist) * step;
      const newLng = v.lng + (dLng / dist) * step;
      const heading = Math.round((Math.atan2(dLng, dLat) * 180) / Math.PI + 360) % 360;
      const jitterSpeed = Math.max(10, Math.min(38, v.speedKmh + Math.round((Math.random() - 0.5) * 4)));

      return {
        ...v,
        lat: Number(newLat.toFixed(6)),
        lng: Number(newLng.toFixed(6)),
        heading,
        speedKmh: jitterSpeed,
      };
    });
  }

  broadcast('vehicles:update', getAllActiveVehicles());
}, 2500);

// WebSocket connection + bidirectional driver telemetry + keepalive ping
wss.on('connection', (ws: WebSocket & { isAlive?: boolean }) => {
  ws.isAlive = true;
  ws.on('pong', () => {
    ws.isAlive = true;
  });

  ws.send(JSON.stringify({ type: 'vehicles:update', payload: getAllActiveVehicles(), ts: Date.now() }));

  ws.on('message', (raw) => {
    try {
      const msg = JSON.parse(raw.toString());
      if (msg.type === 'driver:telemetry') {
        const updated = upsertRealVehicleTelemetry(msg.payload);
        if (updated) broadcast('vehicles:update', getAllActiveVehicles());
      } else if (msg.type === 'driver:offline' && msg.payload?.id) {
        realVehicles.delete(String(msg.payload.id));
        broadcast('vehicles:update', getAllActiveVehicles());
      }
    } catch {
      // ignore malformed client messages
    }
  });
});

const heartbeatInterval = setInterval(() => {
  for (const client of wss.clients) {
    const ws = client as WebSocket & { isAlive?: boolean };
    if (ws.isAlive === false) {
      ws.terminate();
      continue;
    }
    ws.isAlive = false;
    ws.ping();
  }
}, 25000);

wss.on('close', () => clearInterval(heartbeatInterval));

function getThreadsWithReplies(channel?: string) {
  const query = channel && channel !== 'all'
    ? db.prepare('SELECT * FROM threads WHERE channel = ? ORDER BY is_pinned DESC, created_at DESC').all(channel)
    : db.prepare('SELECT * FROM threads ORDER BY is_pinned DESC, created_at DESC').all();

  const replyStmt = db.prepare('SELECT * FROM thread_replies WHERE thread_id = ? ORDER BY created_at ASC');
  return (query as any[]).map((t) => ({
    id: t.id,
    channel: t.channel,
    author: t.author,
    authorBadge: t.author_badge,
    vehicleType: t.vehicle_type,
    plateOrToda: t.plate_or_toda,
    routeCode: t.route_code,
    rating: t.rating,
    tags: JSON.parse(t.tags || '[]'),
    title: t.title,
    body: t.body,
    upvotes: t.upvotes,
    isPinned: Boolean(t.is_pinned),
    createdAt: t.created_at,
    replies: (replyStmt.all(t.id) as any[]).map((r) => ({
      id: r.id,
      threadId: r.thread_id,
      author: r.author,
      authorBadge: r.author_badge,
      body: r.body,
      createdAt: r.created_at,
    })),
  }));
}

app.get('/api/health', (_req, res) => {
  const vehicles = getAllActiveVehicles();
  res.json({
    ok: true,
    city: 'Naga City, Camarines Sur',
    vehiclesActive: vehicles.length,
    liveDrivers: realVehicles.size,
    wsClients: wss.clients.size,
  });
});

app.post('/api/vehicles/telemetry', rateLimit('telemetry', 60, 60_000), (req, res) => {
  if (DRIVER_API_KEY && req.headers['x-driver-key'] !== DRIVER_API_KEY) {
    res.status(401).json({ error: 'Invalid driver telemetry key' });
    return;
  }
  const updated = upsertRealVehicleTelemetry(req.body);
  if (!updated) {
    res.status(400).json({ error: 'Valid Naga City lat/lng coordinates are required' });
    return;
  }
  broadcast('vehicles:update', getAllActiveVehicles());
  res.json({ ok: true, vehicle: updated });
});

app.delete('/api/vehicles/telemetry/:id', (req, res) => {
  realVehicles.delete(cleanText(req.params.id, 64));
  broadcast('vehicles:update', getAllActiveVehicles());
  res.json({ ok: true });
});

app.get('/api/bootstrap', (_req, res) => {
  const user = db.prepare('SELECT * FROM users WHERE id = ?').get('demo-user') as any;
  res.json({
    routes: NAGA_ROUTES,
    landmarks: NAGA_LANDMARKS,
    vehicles: getAllActiveVehicles(),
    traffic: getTrafficFromDb(),
    stoplights: getStoplightsFromDb(),
    floodAlerts: getFloodAlertsFromDb(),
    threads: getThreadsWithReplies(),
    user: user
      ? {
          id: user.id,
          displayName: user.display_name,
          isPro: Boolean(user.is_pro),
          proPlan: user.pro_plan,
          savedPlaces: JSON.parse(user.saved_places || '[]'),
        }
      : { id: 'demo-user', displayName: 'Naga Commuter', isPro: false, savedPlaces: [] },
  });
});

app.get('/api/threads', (req, res) => {
  const channel = typeof req.query.channel === 'string' ? req.query.channel : undefined;
  res.json(getThreadsWithReplies(channel));
});

app.post('/api/threads', rateLimit('threads', 20, 60_000), (req, res) => {
  const title = cleanText(req.body?.title, 140);
  const body = cleanText(req.body?.body, 1200);
  if (!title || !body) {
    res.status(400).json({ error: 'Title and body are required' });
    return;
  }
  const channel = ALLOWED_CHANNELS.has(req.body?.channel) ? req.body.channel : 'jeepney-reviews';
  const vehicleType = ALLOWED_VEHICLE_TYPES.has(req.body?.vehicleType) ? req.body.vehicleType : 'jeepney';
  const author = cleanText(req.body?.author, 40) || 'NagaCommuter';
  const plateOrToda = cleanText(req.body?.plateOrToda, 24) || null;
  const routeCode = cleanText(req.body?.routeCode, 16) || null;
  const rawRating = Number(req.body?.rating);
  const rating = Number.isInteger(rawRating) && rawRating >= 1 && rawRating <= 5 ? rawRating : null;
  const tags = Array.isArray(req.body?.tags)
    ? req.body.tags.slice(0, 6).map((t: unknown) => cleanText(t, 28)).filter(Boolean)
    : [];

  const id = `th-${Date.now()}`;
  const createdAt = new Date().toISOString();
  db.prepare(`
    INSERT INTO threads (id, channel, author, author_badge, vehicle_type, plate_or_toda, route_code, rating, tags, title, body, upvotes, is_pinned, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    id,
    channel,
    author,
    'Verified Commuter',
    vehicleType,
    plateOrToda,
    routeCode,
    rating,
    JSON.stringify(tags),
    title,
    body,
    1,
    0,
    createdAt
  );

  const threads = getThreadsWithReplies();
  const created = threads.find((t) => t.id === id);
  broadcast('threads:new', created);
  res.status(201).json(created);
});

app.post('/api/threads/:id/replies', rateLimit('replies', 30, 60_000), (req, res) => {
  const id = cleanText(req.params.id, 64);
  const body = cleanText(req.body?.body, 600);
  const author = cleanText(req.body?.author, 40) || 'NagaCommuter';
  if (!body) {
    res.status(400).json({ error: 'Reply body is required' });
    return;
  }
  const exists = db.prepare('SELECT id FROM threads WHERE id = ?').get(id);
  if (!exists) {
    res.status(404).json({ error: 'Thread not found' });
    return;
  }
  const replyId = `rep-${Date.now()}`;
  const createdAt = new Date().toISOString();
  db.prepare(`
    INSERT INTO thread_replies (id, thread_id, author, author_badge, body, created_at)
    VALUES (?, ?, ?, ?, ?, ?)
  `).run(replyId, id, author, 'Commuter', body, createdAt);

  const reply = { id: replyId, threadId: id, author, authorBadge: 'Commuter', body, createdAt };
  broadcast('threads:reply', reply);
  res.status(201).json(reply);
});

app.post('/api/threads/:id/upvote', rateLimit('upvotes', 40, 60_000), (req, res) => {
  const id = cleanText(req.params.id, 64);
  db.prepare('UPDATE threads SET upvotes = upvotes + 1 WHERE id = ?').run(id);
  const row = db.prepare('SELECT id, upvotes FROM threads WHERE id = ?').get(id) as any;
  if (!row) {
    res.status(404).json({ error: 'Thread not found' });
    return;
  }
  broadcast('threads:upvote', row);
  res.json(row);
});

app.get('/api/stoplights', (_req, res) => {
  res.json(getStoplightsFromDb());
});

app.post('/api/stoplights/report', rateLimit('stoplights', 30, 60_000), (req, res) => {
  const id = cleanText(req.body?.id, 64);
  const intersection = cleanText(req.body?.intersection, 100);
  const status = ALLOWED_STOPLIGHT_STATUS.has(req.body?.status) ? req.body.status : 'working';
  const reportedBy = cleanText(req.body?.reportedBy, 40) || 'NagaCommuter';
  const lat = Number(req.body?.lat);
  const lng = Number(req.body?.lng);
  const now = new Date().toISOString();

  if (id) {
    db.prepare('UPDATE stoplights SET status = ?, reported_by = ?, updated_at = ?, upvotes = upvotes + 1 WHERE id = ?').run(
      status,
      reportedBy,
      now,
      id
    );
  } else if (intersection) {
    const safeLat = isValidNagaCoord(lat, lng) ? lat : 13.6218;
    const safeLng = isValidNagaCoord(lat, lng) ? lng : 123.1948;
    const newId = `sl-${Date.now()}`;
    db.prepare(`
      INSERT INTO stoplights (id, intersection, lat, lng, status, cycle_seconds, reported_by, upvotes, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(newId, intersection, safeLat, safeLng, status, 60, reportedBy, 1, now);
  } else {
    res.status(400).json({ error: 'Stoplight id or intersection is required' });
    return;
  }
  const updated = getStoplightsFromDb();
  broadcast('stoplights:update', updated);
  res.json(updated);
});

app.post('/api/stoplights/:id/upvote', rateLimit('upvotes', 40, 60_000), (req, res) => {
  db.prepare('UPDATE stoplights SET upvotes = upvotes + 1 WHERE id = ?').run(cleanText(req.params.id, 64));
  const updated = getStoplightsFromDb();
  broadcast('stoplights:update', updated);
  res.json(updated);
});

app.post('/api/traffic/report', rateLimit('traffic', 30, 60_000), (req, res) => {
  const id = cleanText(req.body?.id, 64);
  const level = ALLOWED_TRAFFIC_LEVEL.has(req.body?.level) ? req.body.level : 'moderate';
  const note = cleanText(req.body?.note, 180) || 'Updated by commuter';
  const speedMap: Record<string, { speed: number; delay: number }> = {
    smooth: { speed: 36, delay: 0 },
    moderate: { speed: 22, delay: 4 },
    heavy: { speed: 12, delay: 9 },
    gridlock: { speed: 6, delay: 16 },
  };
  const metrics = speedMap[level] || speedMap.moderate;
  db.prepare('UPDATE traffic_segments SET level = ?, avg_speed_kmh = ?, delay_mins = ?, note = ?, updated_at = ? WHERE id = ?').run(
    level,
    metrics.speed,
    metrics.delay,
    note,
    new Date().toISOString(),
    id
  );
  const updated = getTrafficFromDb();
  broadcast('traffic:update', updated);
  res.json(updated);
});

app.post('/api/ai/copilot', async (req, res) => {
  const { query, isStudentOrSenior } = req.body;
  if (!query) {
    res.status(400).json({ error: 'Query is required' });
    return;
  }
  const result = await generateAiCommuteAdvice({
    query,
    isStudentOrSenior: Boolean(isStudentOrSenior),
    stoplights: getStoplightsFromDb(),
    traffic: getTrafficFromDb(),
    vehicles: getAllActiveVehicles(),
  });
  res.json(result);
});

app.get('/api/ai/predict', (_req, res) => {
  res.json(generateTrafficPrediction(getTrafficFromDb(), getStoplightsFromDb()));
});

app.get('/api/ai/plate-score/:plate', (req, res) => {
  const plate = req.params.plate.toUpperCase();
  const threads = getThreadsWithReplies().filter(
    (t) => t.plateOrToda && t.plateOrToda.toUpperCase().includes(plate)
  );
  const vehicle = getAllActiveVehicles().find((v) => v.plateNumber.toUpperCase() === plate);
  const ratings = threads.map((t) => t.rating).filter((r): r is number => typeof r === 'number');
  const avg = ratings.length > 0 ? ratings.reduce((a, b) => a + b, 0) / ratings.length : vehicle?.rating || 4.5;

  res.json({
    plate,
    safetyScore: Math.round((avg / 5) * 100),
    avgRating: Number(avg.toFixed(1)),
    reportCount: threads.length,
    sentiment: avg >= 4.2 ? 'Highly Trusted' : avg >= 3.2 ? 'Generally Safe' : 'Caution Advised',
    highlights: threads.slice(0, 3).map((t) => t.title),
  });
});

app.post('/api/pro/subscribe', (req, res) => {
  const { plan } = req.body;
  const now = new Date().toISOString();
  db.prepare('UPDATE users SET is_pro = 1, pro_plan = ?, pro_since = ? WHERE id = ?').run(
    plan || 'monthly-99',
    now,
    'demo-user'
  );
  res.json({ isPro: true, proPlan: plan || 'monthly-99', proSince: now });
});

app.get('/api/floods', (_req, res) => {
  res.json(getFloodAlertsFromDb());
});

app.post('/api/floods/report', rateLimit('floods', 25, 60_000), (req, res) => {
  const id = cleanText(req.body?.id, 64);
  const status = cleanText(req.body?.status, 24);
  const reportedBy = cleanText(req.body?.reportedBy, 40) || 'NagaCommuter';
  const note = cleanText(req.body?.note, 180) || `Updated by ${reportedBy}`;
  if (!id || !ALLOWED_FLOOD_STATUS.has(status)) {
    res.status(400).json({ error: 'Valid zone id and flood status are required' });
    return;
  }
  db.prepare('UPDATE flood_alerts SET status = ?, note = ?, reported_by = ?, updated_at = ? WHERE id = ?').run(
    status,
    note,
    reportedBy,
    new Date().toISOString(),
    id
  );
  const updated = getFloodAlertsFromDb();
  broadcast('floods:update', updated);
  res.json(updated);
});

app.post('/api/trips/share', rateLimit('trips', 20, 60_000), (req, res) => {
  const routeCode = cleanText(req.body?.routeCode, 16) || 'J1';
  const plateNumber = cleanText(req.body?.plateNumber, 24) || 'NBC-412';
  const origin = cleanText(req.body?.origin, 80) || 'Centro';
  const destination = cleanText(req.body?.destination, 80) || 'Robinsons Naga';
  const shareId = `TRIP-${Math.random().toString(36).slice(2, 8).toUpperCase()}`;
  db.prepare(`
    INSERT INTO trip_shares (id, user_id, route_code, plate_number, origin, destination, status, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `).run(shareId, 'demo-user', routeCode, plateNumber, origin, destination, 'active', new Date().toISOString());

  res.status(201).json({
    shareId,
    shareUrl: `/?trip=${shareId}`,
    status: 'active',
  });
});

app.get('/api/trips/:shareId', (req, res) => {
  const shareId = cleanText(req.params.shareId, 32);
  const row = db.prepare('SELECT * FROM trip_shares WHERE id = ?').get(shareId) as any;
  if (!row) {
    res.status(404).json({ error: 'Shared trip not found' });
    return;
  }
  const matchingVehicles = getAllActiveVehicles().filter(
    (v) => v.routeCode === row.route_code || v.plateNumber === row.plate_number
  );
  res.json({
    id: row.id,
    routeCode: row.route_code,
    plateNumber: row.plate_number,
    origin: row.origin,
    destination: row.destination,
    status: row.status,
    createdAt: row.created_at,
    vehicles: matchingVehicles,
  });
});

// Serve built client in production
const clientDist = path.resolve(import.meta.dirname, '../../client/dist');
if (fs.existsSync(clientDist)) {
  app.use(express.static(clientDist));
  app.get('/{*splat}', (_req, res) => {
    res.sendFile(path.join(clientDist, 'index.html'));
  });
}

// Global error handler (prevents leaking stack traces)
app.use((err: unknown, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  console.error('Unhandled server error:', err);
  res.status(500).json({ error: 'Internal server error' });
});

const PORT = Number(process.env.PORT || 4000);
server.listen(PORT, '0.0.0.0', () => {
  console.log(`NagaRide API & WebSocket server running on http://localhost:${PORT}`);
});

function shutdown(signal: string) {
  console.log(`Received ${signal}, shutting down NagaRide cleanly...`);
  clearInterval(heartbeatInterval);
  wss.close();
  server.close(() => {
    try {
      db.close();
    } catch {
      // ignore
    }
    process.exit(0);
  });
}

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));
