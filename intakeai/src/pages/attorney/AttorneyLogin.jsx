import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Scale, Eye, EyeOff, ChevronDown, ChevronUp } from 'lucide-react';

export default function AttorneyLogin() {
  const nav = useNavigate();
  const [email, setEmail]           = useState('');
  const [password, setPassword]     = useState('');
  const [showPw, setShowPw]         = useState(false);
  const [loading, setLoading]       = useState(false);
  const [error, setError]           = useState('');
  const [showReset, setShowReset]   = useState(false);
  const [resetEmail, setResetEmail] = useState('');
  const [resetLoading, setResetLoading] = useState(false);
  const [resetResult, setResetResult]   = useState(null);

  const requestReset = async (e) => {
    e.preventDefault();
    setResetLoading(true);
    setResetResult(null);
    try {
      const res  = await fetch('/api/attorney/request-reset', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: resetEmail }),
      });
      const data = await res.json();
      setResetResult(data);
    } catch {
      setResetResult({ error: 'Network error â€” please try again.' });
    } finally {
      setResetLoading(false);
    }
  };

  const submit = async (e) => {
    e.preventDefault();
    setError(''); setLoading(true);
    try {
      const res  = await fetch('/api/attorney/login', {
        method: 'POST', credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json();
      if (!res.ok) { setError(data.error || 'Login failed'); return; }
      // Only divert to the 2FA screen when the server actually issued a
      // challenge. It currently never does â€” login sets the session cookie and
      // returns { ok, attorney } â€” and branching on a `skip2fa` field the server
      // has never sent meant every successful login landed on /attorney/verify
      // waiting for a code that is never generated or emailed. tempToken is what
      // that page consumes, so its presence is the real signal.
      if (data.tempToken) {
        nav('/attorney/verify', { state: { tempToken: data.tempToken, via: data.via, phone: data.phone } });
      } else {
        nav('/attorney/dashboard');
      }
    } catch {
      setError('Network error â€” please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gray-50 flex items-center justify-center px-4">
      <div className="w-full max-w-md">
        <div className="flex items-center justify-center gap-2.5 mb-8">
          <div className="w-9 h-9 rounded-xl bg-violet-600 flex items-center justify-center">
            <Scale size={18} className="text-white" />
          </div>
          <span className="text-xl font-bold text-gray-900">Brantvale</span>
          <span className="text-sm text-gray-400 ml-1">Attorney Portal</span>
        </div>

        <div className="bg-white rounded-2xl border border-gray-200 shadow-sm p-8">
          <h1 className="text-xl font-bold text-gray-900 mb-1">Sign in</h1>
          <p className="text-sm text-gray-500 mb-6">Access your leads dashboard securely.</p>

          {error && (
            <div className="mb-4 px-4 py-3 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700">
              {error}
            </div>
          )}

          <form onSubmit={submit} className="space-y-4">
            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-1">Email</label>
              <input type="email" value={email} onChange={e => setEmail(e.target.value)} required autoFocus
                placeholder="jane@smithlaw.com"
                className="w-full px-4 py-2.5 border border-gray-200 rounded-lg text-sm focus:outline-none focus:border-violet-400 focus:ring-2 focus:ring-violet-100" />
            </div>
            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-1">Password</label>
              <div className="relative">
                <input type={showPw ? 'text' : 'password'} value={password} onChange={e => setPassword(e.target.value)} required
                  placeholder="â€¢â€¢â€¢â€¢â€¢â€¢â€¢â€¢"
                  className="w-full px-4 py-2.5 border border-gray-200 rounded-lg text-sm focus:outline-none focus:border-violet-400 focus:ring-2 focus:ring-violet-100 pr-10" />
                <button type="button" onClick={() => setShowPw(s => !s)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600">
                  {showPw ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>
            <button type="submit" disabled={loading}
              className="w-full py-2.5 bg-violet-600 hover:bg-violet-700 text-white font-semibold rounded-lg text-sm transition-colors disabled:opacity-50">
              {loading ? 'Signing inâ€¦' : 'Sign in'}
            </button>
          </form>
        </div>

        {/* Forgot password */}
        <div className="mt-4 bg-white rounded-2xl border border-gray-200 shadow-sm overflow-hidden">
          <button onClick={() => setShowReset(s => !s)}
            className="w-full flex items-center justify-between px-6 py-4 text-sm text-gray-500 hover:bg-gray-50 transition-colors">
            <span>Forgot your password?</span>
            {showReset ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
          </button>
          {showReset && (
            <div className="px-6 pb-5 border-t border-gray-100">
              <p className="text-xs text-gray-500 mt-3 mb-3">Enter your email and we'll generate a reset link.</p>
              {resetResult?.resetUrl ? (
                <div>
                  <div className="bg-green-50 border border-green-200 rounded-lg p-3 mb-3">
                    <p className="text-xs text-green-700 font-semibold mb-1">Reset link ready!</p>
                    <a href={resetResult.resetUrl}
                      className="text-xs text-violet-600 break-all underline">{resetResult.resetUrl}</a>
                  </div>
                  <p className="text-xs text-gray-400">Click the link above to set your password, then come back here to log in.</p>
                </div>
              ) : resetResult?.error ? (
                <p className="text-xs text-red-600 bg-red-50 border border-red-200 rounded-lg px-3 py-2">{resetResult.error}</p>
              ) : null}
              {!resetResult?.resetUrl && (
                <form onSubmit={requestReset} className="flex gap-2 mt-1">
                  <input type="email" value={resetEmail} onChange={e => setResetEmail(e.target.value)} required
                    placeholder="your@email.com"
                    className="flex-1 px-3 py-2 border border-gray-200 rounded-lg text-sm focus:outline-none focus:border-violet-400 focus:ring-2 focus:ring-violet-100" />
                  <button type="submit" disabled={resetLoading}
                    className="px-4 py-2 bg-violet-600 hover:bg-violet-700 text-white text-sm font-semibold rounded-lg transition-colors disabled:opacity-50">
                    {resetLoading ? 'â€¦' : 'Send'}
                  </button>
                </form>
              )}
            </div>
          )}
        </div>

        <p className="text-center text-xs text-gray-400 mt-4">
          Need help? <a href="mailto:support@brantvale.com" className="text-violet-500">support@brantvale.com</a>
        </p>
      </div>
    </div>
  );
}
