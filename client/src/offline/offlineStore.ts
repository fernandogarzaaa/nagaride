export interface QueuedAction {
  id: string;
  endpoint: string;
  method: 'POST';
  body: unknown;
  label: string;
  createdAt: string;
}

const SNAPSHOT_KEY = 'nagaride_offline_snapshot_v1';
const QUEUE_KEY = 'nagaride_offline_queue_v1';

export function saveOfflineSnapshot(data: unknown) {
  try {
    localStorage.setItem(SNAPSHOT_KEY, JSON.stringify({ savedAt: new Date().toISOString(), data }));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadOfflineSnapshot<T>(): { savedAt: string; data: T } | null {
  try {
    const raw = localStorage.getItem(SNAPSHOT_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function getOfflineQueue(): QueuedAction[] {
  try {
    const raw = localStorage.getItem(QUEUE_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

export function enqueueOfflineAction(action: Omit<QueuedAction, 'id' | 'createdAt'>): QueuedAction[] {
  const queue = getOfflineQueue();
  const next = [
    ...queue,
    {
      ...action,
      id: `q-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      createdAt: new Date().toISOString(),
    },
  ].slice(-50);
  localStorage.setItem(QUEUE_KEY, JSON.stringify(next));
  return next;
}

export async function flushOfflineQueue(): Promise<{ synced: number; remaining: QueuedAction[] }> {
  const queue = getOfflineQueue();
  if (queue.length === 0) return { synced: 0, remaining: [] };

  const remaining: QueuedAction[] = [];
  let synced = 0;

  for (const item of queue) {
    try {
      const res = await fetch(item.endpoint, {
        method: item.method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(item.body),
      });
      if (res.ok) {
        synced++;
      } else {
        remaining.push(item);
      }
    } catch {
      remaining.push(item);
    }
  }

  localStorage.setItem(QUEUE_KEY, JSON.stringify(remaining));
  return { synced, remaining };
}
