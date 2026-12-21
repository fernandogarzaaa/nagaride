import React, { useMemo, useState } from 'react';
import { Calculator, DownloadCloud, MapPin, Navigation, Share2, ShieldAlert, Sparkles } from 'lucide-react';
import type { Landmark, TransitRoute, UserProfile } from '../types';

interface CommuteAssistPanelProps {
  routes: TransitRoute[];
  landmarks: Landmark[];
  user: UserProfile;
  selectedRouteId: string | null;
  onSelectRoute: (routeId: string | null) => void;
  onOpenProModal: () => void;
  onShareTrip: (origin: string, destination: string, routeCode: string) => Promise<{ shareId: string; shareUrl: string }>;
}

export const CommuteAssistPanel: React.FC<CommuteAssistPanelProps> = ({
  routes,
  landmarks,
  user,
  selectedRouteId,
  onSelectRoute,
  onOpenProModal,
  onShareTrip,
}) => {
  const [origin, setOrigin] = useState(landmarks[0]?.name || 'Plaza Rizal (Centro)');
  const [destination, setDestination] = useState(landmarks[3]?.name || 'Robinsons Place Naga');
  const [isDiscounted, setIsDiscounted] = useState(false);
  const [offlineSaved, setOfflineSaved] = useState(false);
  const [shareResult, setShareResult] = useState<string | null>(null);

  const recommendedRoutes = useMemo(() => {
    const oKey = origin.split(' ')[0].toLowerCase();
    const dKey = destination.split(' ')[0].toLowerCase();
    const scored = routes.map((r) => {
      const stopText = r.stops.map((s) => s.name.toLowerCase()).join(' ') + ' ' + r.name.toLowerCase();
      let score = 0;
      if (stopText.includes(oKey)) score += 2;
      if (stopText.includes(dKey)) score += 2;
      return { route: r, score };
    });
    return scored.sort((a, b) => b.score - a.score);
  }, [routes, origin, destination]);

  const handleDownloadOfflinePack = () => {
    if (!user.isPro) {
      onOpenProModal();
      return;
    }
    setOfflineSaved(true);
  };

  const handleLiveShare = async () => {
    if (!user.isPro) {
      onOpenProModal();
      return;
    }
    const topCode = recommendedRoutes[0]?.route.code || 'J1';
    const res = await onShareTrip(origin, destination, topCode);
    setShareResult(`Live Trip Link Active: ${res.shareUrl}`);
  };

  return (
    <div className="panel-scroll">
      <div className="panel-header-row">
        <div>
          <h2>Commuter Assistant</h2>
          <p className="muted-text">Naga City route finder, fare matrix &amp; safety tools</p>
        </div>
      </div>

      {/* Smart Route & Fare Finder */}
      <div className="card">
        <div className="card-title-row">
          <Navigation size={16} />
          <h3>Route &amp; Fare Calculator</h3>
        </div>
        <div className="form-grid-2">
          <label>
            <span>Origin</span>
            <select value={origin} onChange={(e) => setOrigin(e.target.value)}>
              {landmarks.map((l) => (
                <option key={l.name} value={l.name}>
                  {l.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            <span>Destination</span>
            <select value={destination} onChange={(e) => setDestination(e.target.value)}>
              {landmarks.map((l) => (
                <option key={l.name} value={l.name}>
                  {l.name}
                </option>
              ))}
            </select>
          </label>
        </div>

        <label className="toggle-row">
          <input
            type="checkbox"
            checked={isDiscounted}
            onChange={(e) => setIsDiscounted(e.target.checked)}
          />
          <span>Apply 20% Student / Senior / PWD Discount</span>
        </label>
      </div>

      {/* Matching Routes */}
      <div className="stack-list">
        {recommendedRoutes.map(({ route, score }) => {
          const fare = isDiscounted ? route.fareDiscounted : route.fareRegular;
          const isSelected = selectedRouteId === route.id;
          return (
            <div
              key={route.id}
              className={`card route-card ${isSelected ? 'route-card-selected' : ''}`}
              onClick={() => onSelectRoute(isSelected ? null : route.id)}
            >
              <div className="route-card-top">
                <div className="route-code-pill" style={{ background: route.color }}>
                  {route.code}
                </div>
                <div style={{ flex: 1 }}>
                  <strong>{route.name}</strong>
                  <div className="muted-text" style={{ fontSize: 12 }}>
                    {route.type.toUpperCase()} · Every {route.frequencyMins}m · {route.operatingHours}
                  </div>
                </div>
                <div className="fare-pill">₱{fare.toFixed(2)}</div>
              </div>
              <div className="stops-chain">
                {route.stops.map((s) => (
                  <span key={s.name} className="stop-chip">
                    <MapPin size={10} /> {s.name}
                  </span>
                ))}
              </div>
              {score >= 3 && <span className="best-match-tag">Best Direct Match</span>}
            </div>
          );
        })}
      </div>

      {/* Extra Paid Features */}
      <section className="section-block">
        <h3 className="section-title">
          <Sparkles size={16} color="#F59E0B" /> NagaRide Pro Safety &amp; Offline Tools
        </h3>
        <div className="pro-tools-grid">
          <div className="card pro-tool-card">
            <DownloadCloud size={20} color="#0D5C63" />
            <h4>Offline Satellite Map Pack</h4>
            <p className="muted-text">Cache Naga City Centro, Pacol &amp; Diversion tiles for zero-signal rides.</p>
            <button type="button" className="btn-secondary" onClick={handleDownloadOfflinePack}>
              {offlineSaved ? '✓ Naga Pack Cached Offline' : user.isPro ? 'Download Pack (18 MB)' : 'Unlock with Pro'}
            </button>
          </div>

          <div className="card pro-tool-card">
            <Share2 size={20} color="#0D5C63" />
            <h4>Live Family Trip Share &amp; SOS</h4>
            <p className="muted-text">Share real-time jeepney/tricycle plate &amp; GPS link with family.</p>
            <button type="button" className="btn-secondary" onClick={handleLiveShare}>
              {user.isPro ? 'Generate Live Share Link' : 'Unlock with Pro'}
            </button>
            {shareResult && <p className="success-note">{shareResult}</p>}
          </div>
        </div>
      </section>

      {/* Tricycle TODA Reference */}
      <div className="card">
        <div className="card-title-row">
          <Calculator size={16} />
          <h3>Naga City Tricycle TODA Fare Matrix</h3>
        </div>
        <div className="fare-table">
          <div className="fare-row">
            <span>Regular Shared Ride (per passenger)</span>
            <strong>₱15.00</strong>
          </div>
          <div className="fare-row">
            <span>Student / Senior / PWD Shared</span>
            <strong>₱12.00</strong>
          </div>
          <div className="fare-row">
            <span>Special / Solo Charter (within Centro)</span>
            <strong>₱25.00 – ₱35.00</strong>
          </div>
          <div className="fare-row">
            <span>Night Differential (10 PM – 4 AM)</span>
            <strong>+₱5.00</strong>
          </div>
        </div>
        <div className="sos-tip">
          <ShieldAlert size={14} />
          <span>Overcharged? Note the TODA body number and post in Community Threads.</span>
        </div>
      </div>
    </div>
  );
};
