import { useEffect, useState } from "react";

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:5000/api/v1";

export default function App() {
  const [health, setHealth] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    let cancelled = false;

    async function checkHealth() {
      try {
        const res = await fetch(`${API_URL}/health`);
        if (!res.ok) {
          throw new Error(`HTTP ${res.status}`);
        }
        const json = await res.json();
        if (!cancelled) {
          setHealth(json.data);
        }
      } catch (err) {
        if (!cancelled) {
          setError(err.message);
        }
      }
    }

    checkHealth();
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <main className="min-h-screen flex items-center justify-center p-6">
      <div className="w-full max-w-md rounded-xl border border-slate-800 bg-slate-900 p-6 shadow-lg">
        <h1 className="text-2xl font-bold tracking-tight">CollabBoard</h1>
        <p className="mt-1 text-sm text-slate-400">
          Dockerized Full-Stack Health Check
        </p>

        <div className="mt-6 rounded-lg bg-slate-950 p-4 text-sm">
          {error && <p className="text-rose-400">API Error: {error}</p>}
          {!error && !health && (
            <p className="text-slate-400">Checking backend connection...</p>
          )}
          {health && (
            <ul className="space-y-2">
              <li className="flex justify-between">
                <span className="text-slate-400">API Status</span>
                <span className="font-medium text-emerald-400">{health.status}</span>
              </li>
              <li className="flex justify-between">
                <span className="text-slate-400">Database</span>
                <span className="font-medium text-emerald-400">{health.database}</span>
              </li>
              <li className="flex justify-between">
                <span className="text-slate-400">Environment</span>
                <span className="font-medium text-sky-400">{health.environment}</span>
              </li>
            </ul>
          )}
        </div>
      </div>
    </main>
  );
}