import { useCallback, useEffect, useRef, useState } from 'react';
import { Geolocation } from '@capacitor/geolocation';
import { Network } from '@capacitor/network';
import { Haptics, ImpactStyle } from '@capacitor/haptics';
import {
  Bot,
  Compass,
  Crown,
  Download,
  Map as MapIcon,
  MessageSquare,
  Radio,
  Star,
  TrafficCone,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';
import { NagaMap } from './components/NagaMap';
import { ThreadsPanel } from './components/ThreadsPanel';
import { TrafficStoplightPanel } from './components/TrafficStoplightPanel';
import { CommuteAssistPanel } from './components/CommuteAssistPanel';
import { AiProPanel } from './components/AiProPanel';
import {
  enqueueOfflineAction,
  flushOfflineQueue,
  getOfflineQueue,
  loadOfflineSnapshot,
  saveOfflineSnapshot,
} from './offline/offlineStore';
import type {
  CommunityThread,
  FloodAlert,
  Landmark,
  LiveVehicle,
  Stoplight,
  TrafficSegment,
  TransitRoute,
  UserProfile,
} from './types';

type TabId = 'map' | 'threads' | 'traffic' | 'assist' | 'ai';

export function App() {
  const [activeTab, setActiveTab] = useState<TabId>('map');
  const [routes, setRoutes] = useState<TransitRoute[]>([]);
  const [landmarks, setLandmarks] = useState<Landmark[]>([]);
  const [vehicles, setVehicles] = useState<LiveVehicle[]>([]);
  const [traffic, setTraffic] = useState<TrafficSegment[]>([]);
  const [stoplights, setStoplights] = useState<Stoplight[]>([]);
  const [floodAlerts, setFloodAlerts] = useState<FloodAlert[]>([]);
  const [threads, setThreads] = useState<CommunityThread[]>([]);
  const [sharedTrip, setSharedTrip] = useState<{
    id: string;
    routeCode: string;
    plateNumber: string;
    origin: string;
    destination: string;
  } | null>(null);
  const [user, setUser] = useState<UserProfile>({
    id: 'demo-user',
    displayName: 'Naga Commuter',
    isPro: false,
    savedPlaces: [],
  });

  const [selectedRouteId, setSelectedRouteId] = useState<string | null>(null);
  const [selectedVehicle, setSelectedVehicle] = useState<LiveVehicle | null>(null);
  const [selectedStoplight, setSelectedStoplight] = useState<Stoplight | null>(null);
  const [prefillPlate, setPrefillPlate] = useState<string | null>(null);
  const [userPosition, setUserPosition] = useState<{ lat: number; lng: number; accuracy?: number } | null>({
    lat: 13.6218,
    lng: 123.1948,
    accuracy: 40,
  });

  const [isOnline, setIsOnline] = useState<boolean>(navigator.onLine);
  const [queuedCount, setQueuedCount] = useState<number>(() => getOfflineQueue().length);
  const [showProModal, setShowProModal] = useState(false);
  const [installPrompt, setInstallPrompt] = useState<any>(null);
  const [toast, setToast] = useState<string | null>(null);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3200);
  }, []);

  // Load initial data from API or offline snapshot
  const loadBootstrap = useCallback(async () => {
    try {
      const res = await fetch('/api/bootstrap');
      if (!res.ok) throw new Error('API unavailable');
      const data = await res.json();
      setRoutes(data.routes || []);
      setLandmarks(data.landmarks || []);
      setVehicles(data.vehicles || []);
      setTraffic(data.traffic || []);
      setStoplights(data.stoplights || []);
      setFloodAlerts(data.floodAlerts || []);
      setThreads(data.threads || []);
      if (data.user) setUser(data.user);
      saveOfflineSnapshot(data);
    } catch {
      const cached = loadOfflineSnapshot<any>();
      if (cached?.data) {
        setRoutes(cached.data.routes || []);
        setLandmarks(cached.data.landmarks || []);
        setVehicles(cached.data.vehicles || []);
        setTraffic(cached.data.traffic || []);
        setStoplights(cached.data.stoplights || []);
        setFloodAlerts(cached.data.floodAlerts || []);
        setThreads(cached.data.threads || []);
        if (cached.data.user) setUser(cached.data.user);
        showToast('Offline mode: loaded cached Naga City routes & reports');
      }
    }
  }, [showToast]);

  useEffect(() => {
    loadBootstrap();
    const tripId = new URLSearchParams(window.location.search).get('trip');
    if (tripId) {
      fetch(`/api/trips/${encodeURIComponent(tripId)}`)
        .then((r) => (r.ok ? r.json() : null))
        .then((trip) => {
          if (trip) {
            setSharedTrip(trip);
            showToast(`Tracking shared ride ${trip.id} (${trip.routeCode})`);
          }
        })
        .catch(() => {});
    }
  }, [loadBootstrap, showToast]);

  const wsRef = useRef<WebSocket | null>(null);
  const [isBroadcasting, setIsBroadcasting] = useState(false);
  const [broadcastPlate, setBroadcastPlate] = useState('NGA-LIVE1');

  // WebSocket live telemetry & community stream with automatic reconnect
  useEffect(() => {
    if (!isOnline) return;
    let disposed = false;
    let retryMs = 1000;
    let timer: ReturnType<typeof setTimeout> | null = null;

    const connect = () => {
      if (disposed) return;
      const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const wsUrl = `${proto}//${window.location.host}/ws`;
      const ws = new WebSocket(wsUrl);
      wsRef.current = ws;

      ws.onopen = () => {
        retryMs = 1000;
      };

      ws.onmessage = (evt) => {
        try {
          const msg = JSON.parse(evt.data);
          if (msg.type === 'vehicles:update') setVehicles(msg.payload);
          if (msg.type === 'stoplights:update') setStoplights(msg.payload);
          if (msg.type === 'traffic:update') setTraffic(msg.payload);
          if (msg.type === 'floods:update') setFloodAlerts(msg.payload);
          if (msg.type === 'threads:new') {
            setThreads((prev) => (prev.some((t) => t.id === msg.payload.id) ? prev : [msg.payload, ...prev]));
          }
          if (msg.type === 'threads:reply') {
            setThreads((prev) =>
              prev.map((t) =>
                t.id === msg.payload.threadId && !t.replies.some((r) => r.id === msg.payload.id)
                  ? { ...t, replies: [...t.replies, msg.payload] }
                  : t
              )
            );
          }
          if (msg.type === 'threads:upvote') {
            setThreads((prev) =>
              prev.map((t) => (t.id === msg.payload.id ? { ...t, upvotes: msg.payload.upvotes } : t))
            );
          }
        } catch {
          // ignore parse error
        }
      };

      ws.onclose = () => {
        wsRef.current = null;
        if (!disposed) {
          timer = setTimeout(connect, retryMs);
          retryMs = Math.min(10000, retryMs * 2);
        }
      };
    };

    connect();

    return () => {
      disposed = true;
      if (timer) clearTimeout(timer);
      wsRef.current?.close();
      wsRef.current = null;
    };
  }, [isOnline]);

  // Live Driver / Rider GPS Broadcast using Capacitor Geolocation
  useEffect(() => {
    if (!isBroadcasting) return;
    let watchId: string | null = null;
    const unitId = `live-${broadcastPlate}`;

    const sendPosition = (lat: number, lng: number, speedMps?: number | null, heading?: number | null) => {
      const payload = {
        id: unitId,
        plateNumber: broadcastPlate,
        routeId: selectedRouteId || 'route-j1',
        type: 'jeepney',
        lat,
        lng,
        speedKmh: speedMps ? Math.round(speedMps * 3.6) : 22,
        heading: heading || 0,
        driverName: user.displayName,
        occupancy: 'Seats Available',
      };
      if (wsRef.current?.readyState === WebSocket.OPEN) {
        wsRef.current.send(JSON.stringify({ type: 'driver:telemetry', payload }));
      } else {
        fetch('/api/vehicles/telemetry', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        }).catch(() => {});
      }
    };

    Geolocation.watchPosition({ enableHighAccuracy: true }, (pos) => {
      if (pos) {
        setUserPosition({ lat: pos.coords.latitude, lng: pos.coords.longitude, accuracy: pos.coords.accuracy });
        sendPosition(pos.coords.latitude, pos.coords.longitude, pos.coords.speed, pos.coords.heading);
      }
    })
      .then((id) => {
        watchId = id;
      })
      .catch(() => {
        if (userPosition) sendPosition(userPosition.lat, userPosition.lng);
      });

    return () => {
      if (watchId) Geolocation.clearWatch({ id: watchId }).catch(() => {});
      if (wsRef.current?.readyState === WebSocket.OPEN) {
        wsRef.current.send(JSON.stringify({ type: 'driver:offline', payload: { id: unitId } }));
      } else {
        fetch(`/api/vehicles/telemetry/${encodeURIComponent(unitId)}`, { method: 'DELETE' }).catch(() => {});
      }
    };
  }, [isBroadcasting, broadcastPlate, selectedRouteId, user.displayName]);

  // Online/Offline listener + Capacitor Network + Auto-Sync
  useEffect(() => {
    const handleSync = async () => {
      setIsOnline(true);
      const { synced, remaining } = await flushOfflineQueue();
      setQueuedCount(remaining.length);
      if (synced > 0) {
        showToast(`Synced ${synced} offline report(s) to NagaRide!`);
        loadBootstrap();
      }
    };

    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', handleSync);
    window.addEventListener('offline', onOffline);

    Network.addListener('networkStatusChange', (status) => {
      if (status.connected) handleSync();
      else setIsOnline(false);
    }).catch(() => {});

    return () => {
      window.removeEventListener('online', handleSync);
      window.removeEventListener('offline', onOffline);
    };
  }, [loadBootstrap, showToast]);

  // PWA Install Prompt
  useEffect(() => {
    const handler = (e: any) => {
      e.preventDefault();
      setInstallPrompt(e);
    };
    window.addEventListener('beforeinstallprompt', handler);
    return () => window.removeEventListener('beforeinstallprompt', handler);
  }, []);

  const handleLocateMe = useCallback(async () => {
    try {
      const pos = await Geolocation.getCurrentPosition({ enableHighAccuracy: true, timeout: 6000 });
      setUserPosition({
        lat: pos.coords.latitude,
        lng: pos.coords.longitude,
        accuracy: pos.coords.accuracy,
      });
      Haptics.impact({ style: ImpactStyle.Light }).catch(() => {});
      showToast('Satellite GPS locked');
    } catch {
      // Fallback to Plaza Rizal Naga City
      setUserPosition({ lat: 13.6218, lng: 123.1948, accuracy: 35 });
      showToast('Centered on Plaza Rizal, Naga City');
    }
  }, [showToast]);

  const postOrQueue = async (endpoint: string, body: unknown, label: string) => {
    if (!navigator.onLine) {
      const q = enqueueOfflineAction({ endpoint, method: 'POST', body, label });
      setQueuedCount(q.length);
      showToast(`Saved offline (${q.length} queued). Will auto-sync when online.`);
      return null;
    }
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    return res.json();
  };

  const handleCreateThread = async (payload: any) => {
    const created = await postOrQueue('/api/threads', { ...payload, author: user.displayName }, 'New Thread');
    if (created) {
      setThreads((prev) => (prev.some((t) => t.id === created.id) ? prev : [created, ...prev]));
      showToast('Report published to Naga Community');
    }
  };

  const handleReplyThread = async (threadId: string, body: string) => {
    const reply = await postOrQueue(`/api/threads/${threadId}/replies`, { author: user.displayName, body }, 'Reply');
    if (reply) {
      setThreads((prev) =>
        prev.map((t) =>
          t.id === threadId && !t.replies.some((r) => r.id === reply.id)
            ? { ...t, replies: [...t.replies, reply] }
            : t
        )
      );
    }
  };

  const handleUpvoteThread = async (threadId: string) => {
    const updated = await postOrQueue(`/api/threads/${threadId}/upvote`, {}, 'Upvote');
    if (updated) {
      setThreads((prev) => prev.map((t) => (t.id === threadId ? { ...t, upvotes: updated.upvotes } : t)));
    }
  };

  const handleReportStoplight = async (id: string, status: Stoplight['status']) => {
    const updated = await postOrQueue(
      '/api/stoplights/report',
      { id, status, reportedBy: user.displayName },
      'Stoplight Report'
    );
    if (Array.isArray(updated)) {
      setStoplights(updated);
      setSelectedStoplight(null);
      showToast('Stoplight status updated for all commuters');
    }
  };

  const handleUpvoteStoplight = async (id: string) => {
    const updated = await postOrQueue(`/api/stoplights/${id}/upvote`, {}, 'Stoplight Upvote');
    if (Array.isArray(updated)) setStoplights(updated);
  };

  const handleUpdateTraffic = async (id: string, level: TrafficSegment['level'], note: string) => {
    const updated = await postOrQueue('/api/traffic/report', { id, level, note }, 'Traffic Update');
    if (Array.isArray(updated)) {
      setTraffic(updated);
      showToast('Corridor traffic updated');
    }
  };

  const handleSubscribePro = async (plan: string) => {
    try {
      const res = await fetch('/api/pro/subscribe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ plan }),
      });
      const data = await res.json();
      setUser((prev) => ({ ...prev, isPro: Boolean(data.isPro), proPlan: data.proPlan }));
      setShowProModal(false);
      showToast('Welcome to NagaRide Pro! All AI & offline features unlocked.');
    } catch {
      setUser((prev) => ({ ...prev, isPro: true, proPlan: plan }));
      setShowProModal(false);
    }
  };

  const handleShareTrip = async (origin: string, destination: string, routeCode: string) => {
    const res = await fetch('/api/trips/share', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ origin, destination, routeCode }),
    });
    return res.json();
  };

  return (
    <div className="app-shell">
      {/* Top App Header */}
      <header className="top-header">
        <div className="brand-block">
          <img src="/app-icon.jpg" alt="NagaRide" className="brand-logo" />
          <div>
            <h1>NagaRide</h1>
            <span className="brand-sub">Naga City Live Transit &amp; Commuter Hub</span>
          </div>
        </div>

        <div className="header-actions">
          <button
            type="button"
            className={`btn-xs ${isBroadcasting ? 'btn-primary' : 'btn-secondary'}`}
            onClick={() => {
              const next = !isBroadcasting;
              if (next) {
                const plate = window.prompt('Enter Plate # or TODA to broadcast live:', broadcastPlate);
                if (plate && plate.trim()) setBroadcastPlate(plate.trim().toUpperCase());
              }
              setIsBroadcasting(next);
              showToast(next ? 'Broadcasting live GPS to NagaRide map!' : 'Stopped GPS broadcast');
            }}
            title="Broadcast live driver/rider GPS"
          >
            <Radio size={13} /> {isBroadcasting ? 'GPS Live' : 'Go Live'}
          </button>

          <span className={`conn-pill ${isOnline ? 'conn-on' : 'conn-off'}`}>
            {isOnline ? <Wifi size={13} /> : <WifiOff size={13} />}
            {isOnline ? 'Live' : `Offline${queuedCount ? ` (${queuedCount} queued)` : ''}`}
          </span>

          {installPrompt && (
            <button
              type="button"
              className="btn-secondary btn-xs"
              onClick={async () => {
                installPrompt.prompt();
                await installPrompt.userChoice;
                setInstallPrompt(null);
              }}
            >
              <Download size={13} /> Install PWA
            </button>
          )}

          {!user.isPro ? (
            <button type="button" className="btn-pro btn-xs" onClick={() => setShowProModal(true)}>
              <Crown size={13} /> Pro
            </button>
          ) : (
            <span className="pro-active-badge">
              <Crown size={13} /> PRO
            </span>
          )}
        </div>
      </header>

      {/* Main Content Area */}
      <main className="main-workspace">
        {activeTab === 'map' && (
          <div className="map-tab-container">
            <NagaMap
              routes={routes}
              vehicles={vehicles}
              traffic={traffic}
              stoplights={stoplights}
              landmarks={landmarks}
              selectedRouteId={selectedRouteId}
              userPosition={userPosition}
              onLocateMe={handleLocateMe}
              onSelectVehicle={(v) => {
                setSelectedVehicle(v);
                setSelectedStoplight(null);
              }}
              onReportStoplight={(sl) => {
                setSelectedStoplight(sl);
                setSelectedVehicle(null);
              }}
            />

            {/* Quick Route Strip at bottom of map */}
            <div className="map-route-strip">
              <button
                type="button"
                className={`chip ${selectedRouteId === null ? 'chip-active' : ''}`}
                onClick={() => setSelectedRouteId(null)}
              >
                All ({vehicles.length})
              </button>
              {routes.map((r) => (
                <button
                  key={r.id}
                  type="button"
                  className={`chip ${selectedRouteId === r.id ? 'chip-active' : ''}`}
                  onClick={() => setSelectedRouteId(selectedRouteId === r.id ? null : r.id)}
                >
                  <span className="dot-swatch" style={{ background: r.color }} />
                  {r.code}
                </button>
              ))}
            </div>

            {/* Selected Vehicle Bottom Sheet */}
            {selectedVehicle && (
              <div className="map-bottom-sheet">
                <div className="sheet-header">
                  <div>
                    <span className="plate-badge">{selectedVehicle.plateNumber}</span>
                    <strong style={{ marginLeft: 8 }}>{selectedVehicle.driverName}</strong>
                  </div>
                  <button type="button" className="icon-close" onClick={() => setSelectedVehicle(null)}>
                    <X size={16} />
                  </button>
                </div>
                <p className="muted-text" style={{ margin: '6px 0' }}>
                  Route {selectedVehicle.routeCode} · {selectedVehicle.speedKmh} km/h · {selectedVehicle.occupancy} ·{' '}
                  <Star size={12} fill="#F59E0B" color="#F59E0B" style={{ verticalAlign: 'middle' }} />{' '}
                  {selectedVehicle.rating} ({selectedVehicle.reviewCount} reviews)
                </p>
                <div className="sheet-actions">
                  <button
                    type="button"
                    className="btn-primary btn-sm"
                    onClick={() => {
                      setPrefillPlate(selectedVehicle.plateNumber);
                      setActiveTab('threads');
                      setSelectedVehicle(null);
                    }}
                  >
                    Review / Report Plate
                  </button>
                  <button
                    type="button"
                    className="btn-secondary btn-sm"
                    onClick={() => {
                      setSelectedRouteId(selectedVehicle.routeId);
                    }}
                  >
                    Highlight Route
                  </button>
                </div>
              </div>
            )}

            {/* Selected Stoplight Bottom Sheet */}
            {selectedStoplight && (
              <div className="map-bottom-sheet">
                <div className="sheet-header">
                  <strong>🚦 {selectedStoplight.intersection}</strong>
                  <button type="button" className="icon-close" onClick={() => setSelectedStoplight(null)}>
                    <X size={16} />
                  </button>
                </div>
                <p className="muted-text" style={{ margin: '6px 0' }}>
                  Current: <strong>{selectedStoplight.status.replace('_', ' ').toUpperCase()}</strong> ·{' '}
                  {selectedStoplight.upvotes} commuter confirmations
                </p>
                <div className="quick-status-btns">
                  {(['working', 'long_queue', 'blinking', 'outage'] as Stoplight['status'][]).map((st) => (
                    <button
                      key={st}
                      type="button"
                      className={`mini-btn ${selectedStoplight.status === st ? 'mini-btn-active' : ''}`}
                      onClick={() => handleReportStoplight(selectedStoplight.id, st)}
                    >
                      {st === 'working' ? 'Working' : st === 'long_queue' ? 'Long Queue' : st === 'blinking' ? 'Blinking' : 'Outage'}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {activeTab === 'threads' && (
          <ThreadsPanel
            threads={threads}
            routes={routes}
            prefillPlate={prefillPlate}
            onCreateThread={handleCreateThread}
            onReplyThread={handleReplyThread}
            onUpvoteThread={handleUpvoteThread}
          />
        )}

        {activeTab === 'traffic' && (
          <TrafficStoplightPanel
            stoplights={stoplights}
            traffic={traffic}
            floodAlerts={floodAlerts}
            onReportStoplight={handleReportStoplight}
            onUpvoteStoplight={handleUpvoteStoplight}
            onUpdateTraffic={handleUpdateTraffic}
            onUpdateFlood={async (id, status) => {
              const updated = await postOrQueue(
                '/api/floods/report',
                { id, status, reportedBy: user.displayName },
                'Flood Report'
              );
              if (Array.isArray(updated)) {
                setFloodAlerts(updated);
                showToast('Flood advisory updated');
              }
            }}
          />
        )}

        {sharedTrip && activeTab === 'map' && (
          <div className="map-bottom-sheet" style={{ top: 62, bottom: 'auto', zIndex: 550 }}>
            <div className="sheet-header">
              <strong>📍 Shared Ride {sharedTrip.id}</strong>
              <button type="button" className="icon-close" onClick={() => setSharedTrip(null)}>
                <X size={16} />
              </button>
            </div>
            <p className="muted-text" style={{ margin: '4px 0 0' }}>
              Route {sharedTrip.routeCode} · {sharedTrip.plateNumber} · {sharedTrip.origin} → {sharedTrip.destination}
            </p>
          </div>
        )}

        {activeTab === 'assist' && (
          <CommuteAssistPanel
            routes={routes}
            landmarks={landmarks}
            user={user}
            selectedRouteId={selectedRouteId}
            onSelectRoute={(id) => {
              setSelectedRouteId(id);
              if (id) setActiveTab('map');
            }}
            onOpenProModal={() => setShowProModal(true)}
            onShareTrip={handleShareTrip}
          />
        )}

        {activeTab === 'ai' && <AiProPanel user={user} onOpenProModal={() => setShowProModal(true)} />}
      </main>

      {/* Bottom Tab Navigation (Mobile-Native + Desktop Responsive) */}
      <nav className="bottom-nav" aria-label="Primary Navigation">
        <button type="button" className={activeTab === 'map' ? 'nav-active' : ''} onClick={() => setActiveTab('map')}>
          <MapIcon size={20} />
          <span>Live Map</span>
        </button>
        <button type="button" className={activeTab === 'threads' ? 'nav-active' : ''} onClick={() => setActiveTab('threads')}>
          <MessageSquare size={20} />
          <span>Threads</span>
        </button>
        <button type="button" className={activeTab === 'traffic' ? 'nav-active' : ''} onClick={() => setActiveTab('traffic')}>
          <TrafficCone size={20} />
          <span>Stoplights</span>
        </button>
        <button type="button" className={activeTab === 'assist' ? 'nav-active' : ''} onClick={() => setActiveTab('assist')}>
          <Compass size={20} />
          <span>Commute</span>
        </button>
        <button type="button" className={activeTab === 'ai' ? 'nav-active' : ''} onClick={() => setActiveTab('ai')}>
          <Bot size={20} />
          <span>AI Pro</span>
        </button>
      </nav>

      {/* Pro Subscription Modal */}
      {showProModal && (
        <div className="modal-backdrop" role="dialog" aria-modal="true">
          <div className="modal-card">
            <div className="sheet-header">
              <div className="card-title-row">
                <Crown size={20} color="#F59E0B" />
                <h3>Upgrade to NagaRide Pro</h3>
              </div>
              <button type="button" className="icon-close" onClick={() => setShowProModal(false)}>
                <X size={18} />
              </button>
            </div>
            <p className="muted-text">Built for daily Naga City commuters, students, and riders.</p>
            <ul className="pro-feature-list">
              <li>🤖 AI Commute Copilot (Natural-language Naga route &amp; fare optimizer)</li>
              <li>📈 45-Min AI Traffic &amp; Stoplight Congestion Predictor</li>
              <li>🛡️ AI Driver &amp; Plate/TODA Safety Score Analyzer</li>
              <li>🛰️ Offline Satellite Map Packs (Centro, Pacol, Diversion)</li>
              <li>📍 Live Family Trip Sharing &amp; Auto-SOS Alerts</li>
            </ul>
            <div className="pro-plan-grid">
              <button type="button" className="btn-pro" onClick={() => handleSubscribePro('monthly-99')}>
                Activate Monthly (₱99/mo · GCash/Maya)
              </button>
              <button type="button" className="btn-secondary" onClick={() => handleSubscribePro('student-59')}>
                Student Plan (₱59/mo)
              </button>
            </div>
          </div>
        </div>
      )}

      {toast && <div className="toast-banner">{toast}</div>}
    </div>
  );
}

export default App;
