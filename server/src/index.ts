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

seedDatabase();

const app = express();
app.use(cors());
app.use(express.json());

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
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;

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

app.post('/api/vehicles/telemetry', (req, res) => {
  if (DRIVER_API_KEY && req.headers['x-driver-key'] !== DRIVER_API_KEY) {
    res.status(401).json({ error: 'Invalid driver telemetry key' });
    return;
  }
  const updated = upsertRealVehicleTelemetry(req.body);
  if (!updated) {
    res.status(400).json({ error: 'Valid lat and lng coordinates are required' });
    return;
  }
  broadcast('vehicles:update', getAllActiveVehicles());
  res.json({ ok: true, vehicle: updated });
});

app.delete('/api/vehicles/telemetry/:id', (req, res) => {
  realVehicles.delete(req.params.id);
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

app.post('/api/threads', (req, res) => {
  const { channel, author, vehicleType, plateOrToda, routeCode, rating, tags, title, body } = req.body;
  if (!title || !body) {
    res.status(400).json({ error: 'Title and body are required' });
    return;
  }
  const id = `th-${Date.now()}`;
  const createdAt = new Date().toISOString();
  db.prepare(`
    INSERT INTO threads (id, channel, author, author_badge, vehicle_type, plate_or_toda, route_code, rating, tags, title, body, upvotes, is_pinned, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    id,
    channel || 'jeepney-reviews',
    author || 'NagaCommuter',
    'Verified Commuter',
    vehicleType || 'jeepney',
    plateOrToda || null,
    routeCode || null,
    typeof rating === 'number' ? rating : null,
    JSON.stringify(Array.isArray(tags) ? tags : []),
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

app.post('/api/threads/:id/replies', (req, res) => {
  const { id } = req.params;
  const { author, body } = req.body;
  if (!body) {
    res.status(400).json({ error: 'Reply body is required' });
    return;
  }
  const replyId = `rep-${Date.now()}`;
  const createdAt = new Date().toISOString();
  db.prepare(`
    INSERT INTO thread_replies (id, thread_id, author, author_badge, body, created_at)
    VALUES (?, ?, ?, ?, ?, ?)
  `).run(replyId, id, author || 'NagaCommuter', 'Commuter', body, createdAt);

  const reply = { id: replyId, threadId: id, author: author || 'NagaCommuter', authorBadge: 'Commuter', body, createdAt };
  broadcast('threads:reply', reply);
  res.status(201).json(reply);
});

app.post('/api/threads/:id/upvote', (req, res) => {
  const { id } = req.params;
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

app.post('/api/stoplights/report', (req, res) => {
  const { id, intersection, lat, lng, status, reportedBy } = req.body;
  const now = new Date().toISOString();
  if (id) {
    db.prepare('UPDATE stoplights SET status = ?, reported_by = ?, updated_at = ?, upvotes = upvotes + 1 WHERE id = ?').run(
      status || 'working',
      reportedBy || 'NagaCommuter',
      now,
      id
    );
  } else if (intersection) {
    const newId = `sl-${Date.now()}`;
    db.prepare(`
      INSERT INTO stoplights (id, intersection, lat, lng, status, cycle_seconds, reported_by, upvotes, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(newId, intersection, lat || 13.6218, lng || 123.1948, status || 'working', 60, reportedBy || 'NagaCommuter', 1, now);
  }
  const updated = getStoplightsFromDb();
  broadcast('stoplights:update', updated);
  res.json(updated);
});

app.post('/api/stoplights/:id/upvote', (req, res) => {
  db.prepare('UPDATE stoplights SET upvotes = upvotes + 1 WHERE id = ?').run(req.params.id);
  const updated = getStoplightsFromDb();
  broadcast('stoplights:update', updated);
  res.json(updated);
});

app.post('/api/traffic/report', (req, res) => {
  const { id, level, note } = req.body;
  const speedMap: Record<string, { speed: number; delay: number }> = {
    smooth: { speed: 36, delay: 0 },
    moderate: { speed: 22, delay: 4 },
    heavy: { speed: 12, delay: 9 },
    gridlock: { speed: 6, delay: 16 },
  };
  const metrics = speedMap[level] || speedMap.moderate;
  db.prepare('UPDATE traffic_segments SET level = ?, avg_speed_kmh = ?, delay_mins = ?, note = ?, updated_at = ? WHERE id = ?').run(
    level || 'moderate',
    metrics.speed,
    metrics.delay,
    note || 'Updated by commuter',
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

app.post('/api/floods/report', (req, res) => {
  const { id, status, note, reportedBy } = req.body;
  if (!id || !status) {
    res.status(400).json({ error: 'Zone id and status are required' });
    return;
  }
  db.prepare('UPDATE flood_alerts SET status = ?, note = ?, reported_by = ?, updated_at = ? WHERE id = ?').run(
    status,
    note || `Updated by ${reportedBy || 'NagaCommuter'}`,
    reportedBy || 'NagaCommuter',
    new Date().toISOString(),
    id
  );
  const updated = getFloodAlertsFromDb();
  broadcast('floods:update', updated);
  res.json(updated);
});

app.post('/api/trips/share', (req, res) => {
  const { routeCode, plateNumber, origin, destination } = req.body;
  const shareId = `TRIP-${Math.random().toString(36).slice(2, 8).toUpperCase()}`;
  db.prepare(`
    INSERT INTO trip_shares (id, user_id, route_code, plate_number, origin, destination, status, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `).run(shareId, 'demo-user', routeCode || 'J1', plateNumber || 'NBC-412', origin || 'Centro', destination || 'Robinsons Naga', 'active', new Date().toISOString());

  res.status(201).json({
    shareId,
    shareUrl: `/?trip=${shareId}`,
    status: 'active',
  });
});

app.get('/api/trips/:shareId', (req, res) => {
  const row = db.prepare('SELECT * FROM trip_shares WHERE id = ?').get(req.params.shareId) as any;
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

const PORT = Number(process.env.PORT || 4000);
server.listen(PORT, '0.0.0.0', () => {
  console.log(`NagaRide API & WebSocket server running on http://localhost:${PORT}`);
});
