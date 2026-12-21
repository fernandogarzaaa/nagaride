import React, { useMemo, useState } from 'react';
import { MessageSquare, Plus, Search, Star, ThumbsUp, Send, ShieldCheck } from 'lucide-react';
import type { CommunityThread, TransitRoute } from '../types';

interface ThreadsPanelProps {
  threads: CommunityThread[];
  routes: TransitRoute[];
  prefillPlate?: string | null;
  onCreateThread: (payload: {
    channel: string;
    vehicleType: string;
    plateOrToda: string;
    routeCode: string;
    rating: number | null;
    tags: string[];
    title: string;
    body: string;
  }) => Promise<void>;
  onReplyThread: (threadId: string, body: string) => Promise<void>;
  onUpvoteThread: (threadId: string) => Promise<void>;
}

const CHANNELS = [
  { id: 'all', label: 'All Naga' },
  { id: 'jeepney-reviews', label: 'Jeepney Reviews' },
  { id: 'tricycle-toda', label: 'Tricycle TODA' },
  { id: 'traffic-stoplights', label: 'Traffic & Lights' },
  { id: 'lost-and-found', label: 'Lost & Found' },
];

const QUICK_TAGS = [
  'Clean & Safe',
  'Friendly Driver',
  'Exact Fare',
  'Aircon',
  'Overcharging',
  'Reckless',
  'Skipped Stop',
  'Lost & Found',
];

export const ThreadsPanel: React.FC<ThreadsPanelProps> = ({
  threads,
  routes,
  prefillPlate,
  onCreateThread,
  onReplyThread,
  onUpvoteThread,
}) => {
  const [activeChannel, setActiveChannel] = useState('all');
  const [search, setSearch] = useState(prefillPlate || '');
  const [showComposer, setShowComposer] = useState(Boolean(prefillPlate));
  const [expandedId, setExpandedId] = useState<string | null>(threads[0]?.id || null);
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});

  // Composer state
  const [channel, setChannel] = useState('jeepney-reviews');
  const [vehicleType, setVehicleType] = useState('jeepney');
  const [plateOrToda, setPlateOrToda] = useState(prefillPlate || '');
  const [routeCode, setRouteCode] = useState('J1');
  const [rating, setRating] = useState<number>(5);
  const [selectedTags, setSelectedTags] = useState<string[]>(['Clean & Safe']);
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const filtered = useMemo(() => {
    return threads.filter((t) => {
      if (activeChannel !== 'all' && t.channel !== activeChannel) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        const hay = `${t.title} ${t.body} ${t.plateOrToda || ''} ${t.routeCode || ''} ${t.tags.join(' ')}`.toLowerCase();
        return hay.includes(q);
      }
      return true;
    });
  }, [threads, activeChannel, search]);

  const toggleTag = (tag: string) => {
    setSelectedTags((prev) => (prev.includes(tag) ? prev.filter((x) => x !== tag) : [...prev, tag]));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !body.trim()) return;
    setSubmitting(true);
    try {
      await onCreateThread({
        channel,
        vehicleType,
        plateOrToda: plateOrToda.trim(),
        routeCode,
        rating: channel === 'lost-and-found' ? null : rating,
        tags: selectedTags,
        title: title.trim(),
        body: body.trim(),
      });
      setTitle('');
      setBody('');
      setPlateOrToda('');
      setShowComposer(false);
    } finally {
      setSubmitting(false);
    }
  };

  const handleReplySubmit = async (threadId: string) => {
    const text = (replyDrafts[threadId] || '').trim();
    if (!text) return;
    await onReplyThread(threadId, text);
    setReplyDrafts((prev) => ({ ...prev, [threadId]: '' }));
  };

  return (
    <div className="panel-scroll">
      <div className="panel-header-row">
        <div>
          <h2>Naga Commuter Threads</h2>
          <p className="muted-text">Report or review jeepneys, e-jeeps, &amp; tricycle TODAs in real time</p>
        </div>
        <button type="button" className="btn-primary" onClick={() => setShowComposer((s) => !s)}>
          <Plus size={16} />
          {showComposer ? 'Close' : 'Post Report'}
        </button>
      </div>

      {/* Search & Channels */}
      <div className="search-input-wrap">
        <Search size={16} />
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search plate (e.g. NBC-412, TODA-084), route, or keyword..."
        />
      </div>

      <div className="chip-row">
        {CHANNELS.map((c) => (
          <button
            key={c.id}
            type="button"
            className={`chip ${activeChannel === c.id ? 'chip-active' : ''}`}
            onClick={() => setActiveChannel(c.id)}
          >
            {c.label}
          </button>
        ))}
      </div>

      {/* Composer */}
      {showComposer && (
        <form className="card composer-card" onSubmit={handleSubmit}>
          <h3>New Jeepney / Tricycle Report or Review</h3>
          <div className="form-grid-2">
            <label>
              <span>Channel</span>
              <select value={channel} onChange={(e) => setChannel(e.target.value)}>
                <option value="jeepney-reviews">Jeepney Reviews</option>
                <option value="tricycle-toda">Tricycle TODA</option>
                <option value="traffic-stoplights">Traffic &amp; Stoplights</option>
                <option value="lost-and-found">Lost &amp; Found</option>
              </select>
            </label>
            <label>
              <span>Vehicle Type</span>
              <select value={vehicleType} onChange={(e) => setVehicleType(e.target.value)}>
                <option value="jeepney">Traditional Jeepney</option>
                <option value="ejeep">Modern E-Jeep</option>
                <option value="tricycle">Tricycle (TODA)</option>
                <option value="general">Road / Intersection</option>
              </select>
            </label>
            <label>
              <span>Plate # or TODA Body #</span>
              <input
                type="text"
                placeholder="e.g. NBC-412 or TODA-084"
                value={plateOrToda}
                onChange={(e) => setPlateOrToda(e.target.value)}
              />
            </label>
            <label>
              <span>Route</span>
              <select value={routeCode} onChange={(e) => setRouteCode(e.target.value)}>
                {routes.map((r) => (
                  <option key={r.id} value={r.code}>
                    {r.code} — {r.name}
                  </option>
                ))}
              </select>
            </label>
          </div>

          {channel !== 'lost-and-found' && (
            <div className="rating-row">
              <span>Rating:</span>
              <div className="stars-picker">
                {[1, 2, 3, 4, 5].map((n) => (
                  <button
                    key={n}
                    type="button"
                    className={`star-btn ${n <= rating ? 'star-filled' : ''}`}
                    onClick={() => setRating(n)}
                  >
                    <Star size={18} fill={n <= rating ? '#F59E0B' : 'none'} />
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="chip-row">
            {QUICK_TAGS.map((tag) => (
              <button
                key={tag}
                type="button"
                className={`chip chip-sm ${selectedTags.includes(tag) ? 'chip-active' : ''}`}
                onClick={() => toggleTag(tag)}
              >
                {tag}
              </button>
            ))}
          </div>

          <input
            type="text"
            placeholder="Headline (e.g. Honest driver on J1 or Overcharging at SM TODA)"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            required
          />
          <textarea
            rows={3}
            placeholder="Share details, time, landmarks, or advice for fellow Naga commuters..."
            value={body}
            onChange={(e) => setBody(e.target.value)}
            required
          />
          <button type="submit" className="btn-primary" disabled={submitting}>
            {submitting ? 'Posting...' : 'Publish to Naga Community'}
          </button>
        </form>
      )}

      {/* Thread Feed */}
      <div className="stack-list">
        {filtered.map((thread) => {
          const isExpanded = expandedId === thread.id;
          return (
            <article key={thread.id} className="card thread-card">
              <div className="thread-meta-top">
                <span className="author-pill">
                  <ShieldCheck size={13} />
                  {thread.author} · <small>{thread.authorBadge}</small>
                </span>
                {thread.plateOrToda && <span className="plate-badge">{thread.plateOrToda}</span>}
                {thread.routeCode && <span className="route-badge">{thread.routeCode}</span>}
              </div>

              <h3 className="thread-title">{thread.title}</h3>
              <p className="thread-body">{thread.body}</p>

              <div className="thread-tags-row">
                {thread.rating !== null && (
                  <span className="rating-pill">
                    <Star size={12} fill="#F59E0B" color="#F59E0B" /> {thread.rating}.0
                  </span>
                )}
                {thread.tags.map((tag) => (
                  <span key={tag} className={`tag-pill ${tag === 'Overcharging' || tag === 'Reckless' || tag === 'Stoplight Outage' ? 'tag-warn' : ''}`}>
                    {tag}
                  </span>
                ))}
              </div>

              <div className="thread-actions">
                <button type="button" className="btn-ghost" onClick={() => onUpvoteThread(thread.id)}>
                  <ThumbsUp size={14} /> {thread.upvotes}
                </button>
                <button
                  type="button"
                  className="btn-ghost"
                  onClick={() => setExpandedId(isExpanded ? null : thread.id)}
                >
                  <MessageSquare size={14} /> {thread.replies.length} Replies
                </button>
                <span className="timestamp-text">
                  {new Date(thread.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                </span>
              </div>

              {isExpanded && (
                <div className="replies-box">
                  {thread.replies.map((r) => (
                    <div key={r.id} className="reply-item">
                      <strong>{r.author}</strong> <span className="muted-text">({r.authorBadge})</span>
                      <p>{r.body}</p>
                    </div>
                  ))}
                  <div className="reply-input-row">
                    <input
                      type="text"
                      placeholder="Write a reply..."
                      value={replyDrafts[thread.id] || ''}
                      onChange={(e) => setReplyDrafts((prev) => ({ ...prev, [thread.id]: e.target.value }))}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') handleReplySubmit(thread.id);
                      }}
                    />
                    <button type="button" className="btn-primary btn-sm" onClick={() => handleReplySubmit(thread.id)}>
                      <Send size={14} />
                    </button>
                  </div>
                </div>
              )}
            </article>
          );
        })}
      </div>
    </div>
  );
};
