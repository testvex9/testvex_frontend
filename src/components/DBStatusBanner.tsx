/**
 * DBStatusBanner — shows a warning banner when the backend API is unreachable.
 * Polls every 30 seconds; disappears automatically when connection is restored.
 */
import { useEffect, useState } from 'react';
import { AlertTriangle, RefreshCw, CheckCircle2 } from 'lucide-react';

export default function DBStatusBanner() {
  const [status, setStatus] = useState<'ok' | 'error' | 'checking'>('checking');
  const [errorMsg, setErrorMsg] = useState('');

  const check = async () => {
    try {
      const res = await fetch(
        `${import.meta.env.VITE_API_URL?.replace('/api', '') || 'http://localhost:5000'}/api/health`,
        { signal: AbortSignal.timeout(5000) }
      );
      if (res.ok) {
        setStatus('ok');
        setErrorMsg('');
      } else {
        setStatus('error');
        setErrorMsg(`Server responded with ${res.status}`);
      }
    } catch (err: any) {
      setStatus('error');
      if (err.name === 'TimeoutError' || err.name === 'AbortError') {
        setErrorMsg('Backend server is not responding (timeout)');
      } else if (err.message?.includes('fetch')) {
        setErrorMsg('Cannot reach backend — is the server running on port 5000?');
      } else {
        setErrorMsg(err.message || 'Backend unreachable');
      }
    }
  };

  useEffect(() => {
    check();
    const interval = setInterval(check, 30_000);
    return () => clearInterval(interval);
  }, []);

  if (status === 'ok' || status === 'checking') return null;

  return (
    <div className="fixed top-0 left-0 right-0 z-[9999] bg-red-600 text-white px-4 py-2.5 flex items-center gap-3 shadow-lg">
      <AlertTriangle className="w-4 h-4 shrink-0" />
      <div className="flex-1 min-w-0">
        <span className="font-semibold text-sm">Backend Unreachable — </span>
        <span className="text-sm text-red-100">{errorMsg}</span>
        <span className="text-xs text-red-200 block mt-0.5">
          Fix: Open <code className="bg-red-700 px-1 rounded">backend/.env</code> and set{' '}
          <code className="bg-red-700 px-1 rounded">MONGODB_URI</code> to your MongoDB Atlas connection string,
          then restart the backend with <code className="bg-red-700 px-1 rounded">npm run dev</code>.
        </span>
      </div>
      <button
        onClick={check}
        className="flex items-center gap-1.5 text-xs bg-red-700 hover:bg-red-800 px-3 py-1.5 rounded-lg transition-colors shrink-0"
      >
        <RefreshCw className="w-3.5 h-3.5" />Retry
      </button>
    </div>
  );
}
