import React, { useState } from 'react';
import { AlertTriangle, CheckCircle2, Clock, CloudRain, ThumbsUp, TrafficCone, ZapOff } from 'lucide-react';
import type { FloodAlert, Stoplight, TrafficSegment } from '../types';

interface TrafficStoplightPanelProps {
  stoplights: Stoplight[];
  traffic: TrafficSegment[];
  floodAlerts: FloodAlert[];
  onReportStoplight: (id: string, status: Stoplight['status']) => Promise<void>;
  onUpvoteStoplight: (id: string) => Promise<void>;
  onUpdateTraffic: (id: string, level: TrafficSegment['level'], note: string) => Promise<void>;
  onUpdateFlood: (id: string, status: FloodAlert['status']) => Promise<void>;
}

const STATUS_META: Record<Stoplight['status'], { label: string; colorClass: string; icon: React.ReactNode }> = {
  working: { label: 'Working Normal', colorClass: 'status-ok', icon: <CheckCircle2 size={15} /> },
  long_queue: { label: 'Long Queue', colorClass: 'status-warn', icon: <Clock size={15} /> },
  blinking: { label: 'Blinking Amber', colorClass: 'status-orange', icon: <AlertTriangle size={15} /> },
  outage: { label: 'Outage / Dark', colorClass: 'status-danger', icon: <ZapOff size={15} /> },
};

export const TrafficStoplightPanel: React.FC<TrafficStoplightPanelProps> = ({
  stoplights,
  traffic,
  floodAlerts,
  onReportStoplight,
  onUpvoteStoplight,
  onUpdateTraffic,
  onUpdateFlood,
}) => {
  const [reportingId, setReportingId] = useState<string | null>(null);

  return (
    <div className="panel-scroll">
      <div className="panel-header-row">
        <div>
          <h2>Stoplights &amp; Live Traffic</h2>
          <p className="muted-text">Crowdsourced intersection signals, corridor speeds &amp; flood advisories</p>
        </div>
      </div>

      {/* Stoplight Reporting Section */}
      <section className="section-block">
        <h3 className="section-title">🚦 Naga City Stoplight Status</h3>
        <div className="stack-list">
          {stoplights.map((sl) => {
            const meta = STATUS_META[sl.status];
            return (
              <div key={sl.id} className="card stoplight-card">
                <div className="stoplight-top">
                  <div>
                    <strong>{sl.intersection}</strong>
                    <div className="muted-text" style={{ fontSize: 12 }}>
                      Reported by {sl.reportedBy} · Cycle {sl.cycleSeconds > 0 ? `${sl.cycleSeconds}s` : 'Off'}
                    </div>
                  </div>
                  <span className={`status-badge ${meta.colorClass}`}>
                    {meta.icon}
                    {meta.label}
                  </span>
                </div>

                <div className="stoplight-actions">
                  <div className="quick-status-btns">
                    {(['working', 'long_queue', 'blinking', 'outage'] as Stoplight['status'][]).map((st) => (
                      <button
                        key={st}
                        type="button"
                        disabled={reportingId === sl.id}
                        className={`mini-btn ${sl.status === st ? 'mini-btn-active' : ''}`}
                        onClick={async () => {
                          setReportingId(sl.id);
                          try {
                            await onReportStoplight(sl.id, st);
                          } finally {
                            setReportingId(null);
                          }
                        }}
                      >
                        {st === 'working' ? 'Green/OK' : st === 'long_queue' ? 'Queue' : st === 'blinking' ? 'Blink' : 'Outage'}
                      </button>
                    ))}
                  </div>
                  <button type="button" className="btn-ghost" onClick={() => onUpvoteStoplight(sl.id)}>
                    <ThumbsUp size={14} /> {sl.upvotes}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Traffic Corridors Section */}
      <section className="section-block">
        <h3 className="section-title">
          <TrafficCone size={16} /> Major Naga Corridors
        </h3>
        <div className="stack-list">
          {traffic.map((seg) => (
            <div key={seg.id} className="card traffic-card">
              <div className="stoplight-top">
                <div>
                  <strong>{seg.corridor}</strong>
                  <p className="muted-text" style={{ fontSize: 13, margin: '4px 0' }}>
                    {seg.note}
                  </p>
                </div>
                <span className={`status-badge traffic-${seg.level}`}>
                  {seg.level.toUpperCase()} · {seg.avgSpeedKmh} km/h
                </span>
              </div>
              <div className="stoplight-actions">
                <span className="muted-text" style={{ fontSize: 12 }}>
                  Est. delay: +{seg.delayMins} mins
                </span>
                <div className="quick-status-btns">
                  {(['smooth', 'moderate', 'heavy', 'gridlock'] as TrafficSegment['level'][]).map((lvl) => (
                    <button
                      key={lvl}
                      type="button"
                      className={`mini-btn ${seg.level === lvl ? 'mini-btn-active' : ''}`}
                      onClick={() => onUpdateTraffic(seg.id, lvl, `Commuter update: ${lvl} traffic`)}
                    >
                      {lvl}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Naga City Flood & Rain Advisories */}
      <section className="section-block">
        <h3 className="section-title">
          <CloudRain size={16} /> Naga Flood &amp; Passability Advisories
        </h3>
        <div className="stack-list">
          {floodAlerts.map((fl) => {
            const badgeClass =
              fl.status === 'passable' ? 'status-ok' : fl.status === 'ankle_deep' ? 'status-warn' : 'status-danger';
            const label =
              fl.status === 'passable' ? 'Passable' : fl.status === 'ankle_deep' ? 'Ankle-Deep' : 'Impassable';
            return (
              <div key={fl.id} className="card">
                <div className="stoplight-top">
                  <div>
                    <strong>{fl.zone}</strong>
                    <p className="muted-text" style={{ fontSize: 12, margin: '3px 0 0' }}>
                      {fl.note} · by {fl.reportedBy}
                    </p>
                  </div>
                  <span className={`status-badge ${badgeClass}`}>{label}</span>
                </div>
                <div className="stoplight-actions">
                  <div className="quick-status-btns">
                    {(['passable', 'ankle_deep', 'impassable'] as FloodAlert['status'][]).map((st) => (
                      <button
                        key={st}
                        type="button"
                        className={`mini-btn ${fl.status === st ? 'mini-btn-active' : ''}`}
                        onClick={() => onUpdateFlood(fl.id, st)}
                      >
                        {st === 'passable' ? 'Passable' : st === 'ankle_deep' ? 'Ankle-Deep' : 'Impassable'}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
};
