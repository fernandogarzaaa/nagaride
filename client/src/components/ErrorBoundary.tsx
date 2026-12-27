import React from 'react';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, ErrorBoundaryState> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, message: error?.message || 'Unexpected application error' };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div
          style={{
            minHeight: '100dvh',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 24,
            background: '#F4F7F8',
            fontFamily: 'Plus Jakarta Sans, sans-serif',
          }}
        >
          <div className="card" style={{ maxWidth: 400, textAlign: 'center' }}>
            <h2 style={{ marginTop: 0, color: '#0D5C63' }}>NagaRide Recovery</h2>
            <p className="muted-text" style={{ marginBottom: 16 }}>
              Something interrupted the view ({this.state.message}). Your offline data is safe.
            </p>
            <button
              type="button"
              className="btn-primary"
              onClick={() => window.location.reload()}
            >
              Reload NagaRide
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
