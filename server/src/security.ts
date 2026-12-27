import type { Request, Response, NextFunction } from 'express';

// Security headers without extra dependencies
export function securityHeaders(_req: Request, res: Response, next: NextFunction) {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'geolocation=(self)');
  next();
}

// Sliding-window rate limiter per IP + bucket
const buckets = new Map<string, number[]>();

export function rateLimit(bucketName: string, maxRequests: number, windowMs: number) {
  return (req: Request, res: Response, next: NextFunction) => {
    const ip = req.ip || req.socket.remoteAddress || 'unknown';
    const key = `${bucketName}:${ip}`;
    const now = Date.now();
    const timestamps = (buckets.get(key) || []).filter((t) => now - t < windowMs);

    if (timestamps.length >= maxRequests) {
      res.status(429).json({ error: 'Too many requests. Please slow down.' });
      return;
    }

    timestamps.push(now);
    buckets.set(key, timestamps);
    next();
  };
}

// Clean up stale rate-limit buckets periodically
setInterval(() => {
  const now = Date.now();
  for (const [k, list] of buckets.entries()) {
    const fresh = list.filter((t) => now - t < 120_000);
    if (fresh.length === 0) buckets.delete(k);
    else buckets.set(k, fresh);
  }
}, 60_000).unref();

export function cleanText(input: unknown, maxLen: number): string {
  if (typeof input !== 'string') return '';
  return input.replace(/[\u0000-\u001F\u007F]/g, '').trim().slice(0, maxLen);
}

export function isValidNagaCoord(lat: number, lng: number): boolean {
  return Number.isFinite(lat) && Number.isFinite(lng) && lat >= 13.4 && lat <= 13.9 && lng >= 123.0 && lng <= 123.5;
}

export const ALLOWED_STOPLIGHT_STATUS = new Set(['working', 'blinking', 'outage', 'long_queue']);
export const ALLOWED_TRAFFIC_LEVEL = new Set(['smooth', 'moderate', 'heavy', 'gridlock']);
export const ALLOWED_FLOOD_STATUS = new Set(['passable', 'ankle_deep', 'impassable']);
export const ALLOWED_CHANNELS = new Set(['jeepney-reviews', 'tricycle-toda', 'traffic-stoplights', 'lost-and-found']);
export const ALLOWED_VEHICLE_TYPES = new Set(['jeepney', 'ejeep', 'tricycle', 'general']);
