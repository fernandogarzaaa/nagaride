import { DatabaseSync } from 'node:sqlite';
import path from 'node:path';
import fs from 'node:fs';
import {
  INITIAL_FLOOD_ALERTS,
  INITIAL_STOPLIGHTS,
  INITIAL_TRAFFIC,
  type FloodAlert,
  type Stoplight,
  type TrafficSegment,
} from './data/nagaData.js';

const dataDir = path.resolve(process.cwd(), 'data');
if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true });
}

const dbPath = path.join(dataDir, 'nagaride.db');
export const db = new DatabaseSync(dbPath);

db.exec(`
  PRAGMA journal_mode = WAL;

  CREATE TABLE IF NOT EXISTS threads (
    id TEXT PRIMARY KEY,
    channel TEXT NOT NULL,
    author TEXT NOT NULL,
    author_badge TEXT DEFAULT 'Commuter',
    vehicle_type TEXT NOT NULL,
    plate_or_toda TEXT,
    route_code TEXT,
    rating INTEGER,
    tags TEXT NOT NULL DEFAULT '[]',
    title TEXT NOT NULL,
    body TEXT NOT NULL,
    upvotes INTEGER NOT NULL DEFAULT 0,
    is_pinned INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS thread_replies (
    id TEXT PRIMARY KEY,
    thread_id TEXT NOT NULL,
    author TEXT NOT NULL,
    author_badge TEXT DEFAULT 'Commuter',
    body TEXT NOT NULL,
    created_at TEXT NOT NULL,
    FOREIGN KEY (thread_id) REFERENCES threads(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS stoplights (
    id TEXT PRIMARY KEY,
    intersection TEXT NOT NULL,
    lat REAL NOT NULL,
    lng REAL NOT NULL,
    status TEXT NOT NULL,
    cycle_seconds INTEGER NOT NULL DEFAULT 60,
    reported_by TEXT NOT NULL,
    upvotes INTEGER NOT NULL DEFAULT 1,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS traffic_segments (
    id TEXT PRIMARY KEY,
    corridor TEXT NOT NULL,
    level TEXT NOT NULL,
    avg_speed_kmh INTEGER NOT NULL,
    delay_mins INTEGER NOT NULL,
    note TEXT NOT NULL,
    path TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    display_name TEXT NOT NULL,
    is_pro INTEGER NOT NULL DEFAULT 0,
    pro_plan TEXT,
    pro_since TEXT,
    saved_places TEXT NOT NULL DEFAULT '[]'
  );

  CREATE TABLE IF NOT EXISTS trip_shares (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    route_code TEXT NOT NULL,
    plate_number TEXT,
    origin TEXT NOT NULL,
    destination TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'active',
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS flood_alerts (
    id TEXT PRIMARY KEY,
    zone TEXT NOT NULL,
    status TEXT NOT NULL,
    note TEXT NOT NULL,
    reported_by TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );
`);

export function seedDatabase() {
  const threadCount = db.prepare('SELECT COUNT(*) as c FROM threads').get() as { c: number };
  if (threadCount.c === 0) {
    const insertThread = db.prepare(`
      INSERT INTO threads (id, channel, author, author_badge, vehicle_type, plate_or_toda, route_code, rating, tags, title, body, upvotes, is_pinned, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    const insertReply = db.prepare(`
      INSERT INTO thread_replies (id, thread_id, author, author_badge, body, created_at)
      VALUES (?, ?, ?, ?, ?, ?)
    `);

    const now = Date.now();
    const minsAgo = (m: number) => new Date(now - m * 60_000).toISOString();

    insertThread.run(
      'th-1',
      'jeepney-reviews',
      'Bea_AdNU',
      'Verified Commuter',
      'ejeep',
      'EJP-889',
      'J4',
      5,
      JSON.stringify(['Clean & Safe', 'Aircon', 'Exact Fare']),
      'Super smooth ride on EJP-889 (Bicol Central – SM – Diversion)',
      'Cold AC, accepts GCash QR for fare, and Ate Grace waited nicely at the UNC gate for students. Highly recommended for afternoon commute!',
      18,
      1,
      minsAgo(18)
    );
    insertReply.run('rep-1', 'th-1', 'Marco_UNC', 'Student', 'Can confirm! Rode EJP-889 earlier around 11 AM, super clean.', minsAgo(11));
    insertReply.run('rep-2', 'th-1', 'NagaCommuterPH', 'Pro Member', 'Love that they accept GCash when you have no coins.', minsAgo(6));

    insertThread.run(
      'th-2',
      'tricycle-toda',
      'Carlo_Sabang',
      'Commuter',
      'tricycle',
      'TODA-084',
      'TODA-C',
      2,
      JSON.stringify(['Overcharging', 'Needs Review']),
      'Heads up: TODA-084 asked ₱40 for SM Naga to UNC solo trip',
      'Standard solo special is ₱25–₱30 per city ordinance unless full charter. Driver was polite when I showed the NagaRide fare matrix and agreed to ₱25.',
      27,
      0,
      minsAgo(42)
    );
    insertReply.run('rep-3', 'th-2', 'LTO_Watch_CamSur', 'Moderator', 'Thanks for reporting! Always check the Fare Matrix tab before boarding.', minsAgo(30));

    insertThread.run(
      'th-3',
      'traffic-stoplights',
      'KuyaMark_Naga',
      'Pro Member',
      'general',
      'J. Hernandez × Igualdad',
      'J4',
      null,
      JSON.stringify(['Stoplight Outage', 'Traffic Alert']),
      'Stoplight out at J. Hernandez × Igualdad — PSO enforcer directing traffic',
      'Traffic is backing up slightly toward Peoples Mall. Use Almeda Hwy / Diversion if heading to Concepcion Pequeña.',
      34,
      1,
      minsAgo(9)
    );

    insertThread.run(
      'th-4',
      'jeepney-reviews',
      'NurseJoy_BMC',
      'Verified Commuter',
      'jeepney',
      'NBC-412',
      'J1',
      5,
      JSON.stringify(['Friendly Driver', 'Safe Driving']),
      'Manong Ramon (NBC-412) returned a dropped wallet at BMC gate',
      'Big shoutout to Manong Ramon on the Centro–BMC–Robinsons J1 route! A student dropped her coin purse and he waited at the stop to hand it back.',
      51,
      0,
      minsAgo(95)
    );

    insertThread.run(
      'th-5',
      'lost-and-found',
      'Paolo_Pacol',
      'Commuter',
      'ejeep',
      'EJP-514',
      'EJ5',
      null,
      JSON.stringify(['Lost & Found', 'Pacol']),
      'Left a blue umbrella on EJ5 Pacol E-Jeep around 1:30 PM',
      'Seat behind the driver. If anyone rides EJP-514 this afternoon, please let the driver know or reply here. Salamat!',
      8,
      0,
      minsAgo(64)
    );
  }

  const slCount = db.prepare('SELECT COUNT(*) as c FROM stoplights').get() as { c: number };
  if (slCount.c === 0) {
    const insertSl = db.prepare(`
      INSERT INTO stoplights (id, intersection, lat, lng, status, cycle_seconds, reported_by, upvotes, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    for (const sl of INITIAL_STOPLIGHTS) {
      insertSl.run(sl.id, sl.intersection, sl.lat, sl.lng, sl.status, sl.cycleSeconds, sl.reportedBy, sl.upvotes, sl.updatedAt);
    }
  }

  const trafCount = db.prepare('SELECT COUNT(*) as c FROM traffic_segments').get() as { c: number };
  if (trafCount.c === 0) {
    const insertTraf = db.prepare(`
      INSERT INTO traffic_segments (id, corridor, level, avg_speed_kmh, delay_mins, note, path, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `);
    for (const t of INITIAL_TRAFFIC) {
      insertTraf.run(t.id, t.corridor, t.level, t.avgSpeedKmh, t.delayMins, t.note, JSON.stringify(t.path), t.updatedAt);
    }
  }

  const userCount = db.prepare('SELECT COUNT(*) as c FROM users').get() as { c: number };
  if (userCount.c === 0) {
    db.prepare(`
      INSERT INTO users (id, display_name, is_pro, pro_plan, saved_places)
      VALUES (?, ?, ?, ?, ?)
    `).run(
      'demo-user',
      'Naga Commuter',
      0,
      null,
      JSON.stringify(['SM City Naga', 'Ateneo de Naga University', 'Plaza Rizal (Centro)'])
    );
  }
  const floodCount = db.prepare('SELECT COUNT(*) as c FROM flood_alerts').get() as { c: number };
  if (floodCount.c === 0) {
    const insertFlood = db.prepare(`
      INSERT INTO flood_alerts (id, zone, status, note, reported_by, updated_at)
      VALUES (?, ?, ?, ?, ?, ?)
    `);
    for (const f of INITIAL_FLOOD_ALERTS) {
      insertFlood.run(f.id, f.zone, f.status, f.note, f.reportedBy, f.updatedAt);
    }
  }
}

export function getStoplightsFromDb(): Stoplight[] {
  const rows = db.prepare('SELECT * FROM stoplights ORDER BY upvotes DESC').all() as any[];
  return rows.map((r) => ({
    id: r.id,
    intersection: r.intersection,
    lat: r.lat,
    lng: r.lng,
    status: r.status,
    cycleSeconds: r.cycle_seconds,
    reportedBy: r.reported_by,
    upvotes: r.upvotes,
    updatedAt: r.updated_at,
  }));
}

export function getTrafficFromDb(): TrafficSegment[] {
  const rows = db.prepare('SELECT * FROM traffic_segments').all() as any[];
  return rows.map((r) => ({
    id: r.id,
    corridor: r.corridor,
    level: r.level,
    avgSpeedKmh: r.avg_speed_kmh,
    delayMins: r.delay_mins,
    note: r.note,
    path: JSON.parse(r.path),
    updatedAt: r.updated_at,
  }));
}

export function getFloodAlertsFromDb(): FloodAlert[] {
  const rows = db.prepare('SELECT * FROM flood_alerts').all() as any[];
  return rows.map((r) => ({
    id: r.id,
    zone: r.zone,
    status: r.status,
    note: r.note,
    reportedBy: r.reported_by,
    updatedAt: r.updated_at,
  }));
}
