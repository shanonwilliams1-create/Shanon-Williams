import React from 'react';

/**
 * Catches render-time errors so one bad component doesn't blank the whole app.
 *
 * React unmounts the entire tree on an uncaught render error, which shows up as
 * a white page with nothing on screen to explain it — the failure mode that made
 * the attorney dashboard look dead when it dereferenced a null session.
 */
export default class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { error: null };
  }

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidCatch(error, info) {
    // Keep the stack in the console so this is still diagnosable in production,
    // where the on-screen message is deliberately vague.
    console.error('[ui] render error:', error, info?.componentStack);
  }

  render() {
    if (!this.state.error) return this.props.children;

    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-white rounded-2xl shadow-sm border border-gray-200 p-8 text-center">
          <div className="text-3xl mb-3">⚠️</div>
          <h1 className="text-lg font-bold text-gray-900 mb-2">Something went wrong</h1>
          <p className="text-sm text-gray-500 mb-6">
            This page hit an unexpected error. Reloading usually clears it.
          </p>
          <div className="flex gap-2 justify-center">
            <button
              onClick={() => window.location.reload()}
              className="bg-violet-600 hover:bg-violet-700 text-white px-5 py-2.5 rounded-lg text-sm font-bold"
            >
              Reload
            </button>
            <a
              href="/"
              className="bg-gray-100 hover:bg-gray-200 text-gray-700 px-5 py-2.5 rounded-lg text-sm font-bold"
            >
              Go home
            </a>
          </div>
        </div>
      </div>
    );
  }
}
