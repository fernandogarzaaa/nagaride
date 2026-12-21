import React, { useEffect, useState } from 'react';
import { Bot, Crown, Lock, Search, ShieldCheck, Sparkles, TrendingUp } from 'lucide-react';
import type { UserProfile } from '../types';

interface AiProPanelProps {
  user: UserProfile;
  onOpenProModal: () => void;
}

interface PredictionData {
  window: string;
  rushHourActive: boolean;
  cityCongestionIndex: number;
  summary: string;
  hotspots: { corridor: string; currentLevel: string; predictedLevel: string; predictedDelayMins: number }[];
  stoplightRiskCount: number;
}

interface PlateScore {
  plate: string;
  safetyScore: number;
  avgRating: number;
  reportCount: number;
  sentiment: string;
  highlights: string[];
}

export const AiProPanel: React.FC<AiProPanelProps> = ({ user, onOpenProModal }) => {
  const [query, setQuery] = useState('Fastest way from SM Naga to Ateneo avoiding traffic?');
  const [aiAnswer, setAiAnswer] = useState<string | null>(null);
  const [loadingAi, setLoadingAi] = useState(false);
  const [prediction, setPrediction] = useState<PredictionData | null>(null);
  const [plateQuery, setPlateQuery] = useState('NBC-412');
  const [plateScore, setPlateScore] = useState<PlateScore | null>(null);

  useEffect(() => {
    if (user.isPro) {
      fetch('/api/ai/predict')
        .then((r) => r.json())
        .then(setPrediction)
        .catch(() => {});
    }
  }, [user.isPro]);

  const askCopilot = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user.isPro) {
      onOpenProModal();
      return;
    }
    setLoadingAi(true);
    try {
      const res = await fetch('/api/ai/copilot', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query }),
      });
      const data = await res.json();
      setAiAnswer(data.answer);
    } catch {
      setAiAnswer('Offline mode: Try Route J3 from Peoples Mall to Ateneo (₱13 reg / ₱10.50 disc).');
    } finally {
      setLoadingAi(false);
    }
  };

  const checkPlateScore = async () => {
    if (!user.isPro) {
      onOpenProModal();
      return;
    }
    try {
      const res = await fetch(`/api/ai/plate-score/${encodeURIComponent(plateQuery.trim())}`);
      const data = await res.json();
      setPlateScore(data);
    } catch {
      // ignore
    }
  };

  return (
    <div className="panel-scroll">
      <div className="panel-header-row">
        <div>
          <h2>NagaRide AI &amp; Pro</h2>
          <p className="muted-text">AI Commute Copilot, Traffic Predictor &amp; Driver Safety Scores</p>
        </div>
        {user.isPro ? (
          <span className="pro-active-badge">
            <Crown size={14} /> PRO ACTIVE
          </span>
        ) : (
          <button type="button" className="btn-pro" onClick={onOpenProModal}>
            <Crown size={14} /> Upgrade ₱99/mo
          </button>
        )}
      </div>

      {!user.isPro && (
        <div className="card pro-upsell-banner">
          <div className="pro-upsell-content">
            <Sparkles size={22} color="#F59E0B" />
            <div>
              <h3>Unlock NagaRide Pro AI</h3>
              <p>
                Get AI Commute Copilot, 45-min stoplight &amp; traffic predictions, driver plate safety scores, offline
                satellite map packs, and live family SOS trip sharing.
              </p>
            </div>
          </div>
          <button type="button" className="btn-pro" onClick={onOpenProModal}>
            Try Pro Instant Demo
          </button>
        </div>
      )}

      {/* AI Commute Copilot */}
      <div className="card">
        <div className="card-title-row">
          <Bot size={18} color="#0D5C63" />
          <h3>AI Commute Copilot</h3>
          {!user.isPro && <Lock size={14} color="#64748B" />}
        </div>
        <form onSubmit={askCopilot} className="copilot-form">
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Ask about Naga routes, traffic, stoplights, or late-night jeeps..."
          />
          <button type="submit" className="btn-primary" disabled={loadingAi}>
            {loadingAi ? 'Thinking...' : 'Ask AI'}
          </button>
        </form>
        <div className="chip-row" style={{ marginTop: 8 }}>
          {[
            'Avoid Panganiban traffic right now',
            'Pacol jeepney after 9 PM?',
            'Student fare to Robinsons',
          ].map((preset) => (
            <button
              key={preset}
              type="button"
              className="chip chip-sm"
              onClick={() => setQuery(preset)}
            >
              {preset}
            </button>
          ))}
        </div>
        {aiAnswer && (
          <div className="ai-response-box">
            <strong>NagaRide AI:</strong>
            <p>{aiAnswer}</p>
          </div>
        )}
      </div>

      {/* AI Traffic & Stoplight Predictor */}
      <div className="card">
        <div className="card-title-row">
          <TrendingUp size={18} color="#0D5C63" />
          <h3>AI 45-Min Traffic &amp; Stoplight Predictor</h3>
          {!user.isPro && <Lock size={14} color="#64748B" />}
        </div>
        {user.isPro && prediction ? (
          <div>
            <div className="predictor-summary">
              <div className="congestion-meter">
                <span>City Index</span>
                <strong>{prediction.cityCongestionIndex}/100</strong>
              </div>
              <p>{prediction.summary}</p>
            </div>
            <div className="stack-list" style={{ marginTop: 10 }}>
              {prediction.hotspots.map((h) => (
                <div key={h.corridor} className="fare-row">
                  <span>{h.corridor}</span>
                  <strong>
                    {h.predictedLevel.toUpperCase()} (+{h.predictedDelayMins}m)
                  </strong>
                </div>
              ))}
            </div>
          </div>
        ) : (
          <p className="muted-text">Upgrade to NagaRide Pro to view live 45-minute congestion forecasts across Naga.</p>
        )}
      </div>

      {/* AI Driver & Plate Safety Score */}
      <div className="card">
        <div className="card-title-row">
          <ShieldCheck size={18} color="#0D5C63" />
          <h3>AI Plate / TODA Safety Analyzer</h3>
          {!user.isPro && <Lock size={14} color="#64748B" />}
        </div>
        <div className="reply-input-row">
          <input
            type="text"
            value={plateQuery}
            onChange={(e) => setPlateQuery(e.target.value)}
            placeholder="Enter plate or TODA (e.g. NBC-412, TODA-084)"
          />
          <button type="button" className="btn-primary btn-sm" onClick={checkPlateScore}>
            <Search size={14} /> Analyze
          </button>
        </div>
        {plateScore && (
          <div className="ai-response-box" style={{ marginTop: 10 }}>
            <div className="stoplight-top">
              <strong>
                {plateScore.plate} · {plateScore.sentiment}
              </strong>
              <span className="pro-active-badge">Score: {plateScore.safetyScore}/100</span>
            </div>
            <p className="muted-text" style={{ marginTop: 4 }}>
              Avg Rating: {plateScore.avgRating}★ across {plateScore.reportCount} community reports
            </p>
          </div>
        )}
      </div>
    </div>
  );
};
