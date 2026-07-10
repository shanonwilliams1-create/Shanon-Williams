import { Component } from 'react';
import { BrowserRouter, Routes, Route } from 'react-router-dom';
import LoginPage from './pages/LoginPage.jsx';
import MaxDashboard from './pages/MaxDashboard.jsx';

class ErrorBoundary extends Component {
  constructor(props) { super(props); this.state = { err: null }; }
  static getDerivedStateFromError(err) { return { err }; }
  render() {
    if (!this.state.err) return this.props.children;
    return (
      <div style={{
        minHeight: '100vh', background: '#1e1b4b', display: 'flex',
        alignItems: 'center', justifyContent: 'center', padding: 24,
      }}>
        <div style={{ background: '#fff', borderRadius: 16, padding: 28, maxWidth: 500, width: '100%' }}>
          <div style={{ fontSize: 32, marginBottom: 12 }}>⚠️</div>
          <div style={{ fontWeight: 700, fontSize: 18, marginBottom: 8, color: '#111' }}>Something went wrong</div>
          <div style={{ fontSize: 13, color: '#b91c1c', background: '#fef2f2', padding: '10px 14px', borderRadius: 8, marginBottom: 16, wordBreak: 'break-all', fontFamily: 'monospace' }}>
            {this.state.err.message}
          </div>
          <button onClick={() => window.location.reload()} style={{
            background: '#7c3aed', color: '#fff', border: 'none', borderRadius: 10,
            padding: '10px 20px', fontSize: 14, fontWeight: 700, cursor: 'pointer',
          }}>Reload</button>
        </div>
      </div>
    );
  }
}

export default function App() {
  return (
    <BrowserRouter basename="/m">
      <ErrorBoundary>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route path="*"      element={<MaxDashboard />} />
        </Routes>
      </ErrorBoundary>
    </BrowserRouter>
  );
}
