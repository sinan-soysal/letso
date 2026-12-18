'use client';

import { useEffect, useState, useCallback } from 'react';
import { apiClient } from '@/lib/api-client';
import { Card, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';

interface MonitoringData {
  timestamp: string;
  uptime: Record<string, string>;
  database: {
    ok: boolean;
    activeConnections: number | null;
    sizeMb: number | null;
    cacheHitRatio: number | null;
  };
  redis: {
    ok: boolean;
    memory: string | null;
    totalCommands: string | null;
    connectedClients: string | null;
    estimatedKeys: number | null;
    hitRate: number | null;
  };
}

function statusBadge(ok: string) {
  if (ok === 'ok') return <Badge variant="success">Healthy</Badge>;
  if (ok === 'degraded') return <Badge variant="warning">Degraded</Badge>;
  return <Badge variant="danger">Unavailable</Badge>;
}

export default function MonitoringPage() {
  const [data, setData] = useState<MonitoringData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await apiClient<MonitoringData>('/admin/monitoring');
      setData(result);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
    const interval = setInterval(load, 30000);
    return () => clearInterval(interval);
  }, [load]);

  if (loading && !data) {
    return <div className="text-gray-500">Loading...</div>;
  }

  if (error && !data) {
    return (
      <div>
        <div className="mb-4 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          {error}
        </div>
        <button
          onClick={load}
          className="rounded-lg bg-blue-600 px-4 py-2 text-sm text-white hover:bg-blue-700"
        >
          Retry
        </button>
      </div>
    );
  }

  return (
    <div>
      <div className="mb-6 flex items-center justify-between">
        <h1 className="text-2xl font-bold">Monitoring</h1>
        <div className="flex items-center gap-3">
          <span className="text-xs text-gray-500">
            Last updated: {data?.timestamp ? new Date(data.timestamp).toLocaleTimeString() : '—'}
          </span>
          <button
            onClick={load}
            className="rounded-lg bg-gray-100 px-3 py-1.5 text-sm text-gray-700 hover:bg-gray-200"
          >
            Refresh
          </button>
        </div>
      </div>

      {/* System health */}
      <div className="mb-8 grid gap-6 sm:grid-cols-3">
        <Card>
          <CardTitle className="text-sm font-medium text-gray-500">API Status</CardTitle>
          <div className="mt-2">{statusBadge('ok')}</div>
          <p className="mt-1 text-xs text-gray-400">Edge Functions</p>
        </Card>
        <Card>
          <CardTitle className="text-sm font-medium text-gray-500">Database</CardTitle>
          <div className="mt-2">
            {data?.database.ok ? (
              <Badge variant="success">Healthy</Badge>
            ) : (
              <Badge variant="danger">Error</Badge>
            )}
          </div>
          <p className="mt-1 text-xs text-gray-400">PostgreSQL</p>
        </Card>
        <Card>
          <CardTitle className="text-sm font-medium text-gray-500">Redis</CardTitle>
          <div className="mt-2">
            {data?.redis.ok ? (
              <Badge variant="success">Connected</Badge>
            ) : (
              <Badge variant="warning">Unavailable</Badge>
            )}
          </div>
          <p className="mt-1 text-xs text-gray-400">Upstash</p>
        </Card>
      </div>

      {/* Database metrics */}
      <Card>
        <div className="mb-4">
          <CardTitle>Database</CardTitle>
        </div>
        <div className="grid gap-6 sm:grid-cols-3">
          <div>
            <p className="text-sm text-gray-500">Active Connections</p>
            <p className="text-2xl font-bold text-gray-900">
              {data?.database.activeConnections ?? '—'}
            </p>
          </div>
          <div>
            <p className="text-sm text-gray-500">Size</p>
            <p className="text-2xl font-bold text-gray-900">
              {data?.database.sizeMb != null ? `${data.database.sizeMb} MB` : '—'}
            </p>
          </div>
          <div>
            <p className="text-sm text-gray-500">Cache Hit Ratio</p>
            <p className="text-2xl font-bold text-gray-900">
              {data?.database.cacheHitRatio != null ? `${data.database.cacheHitRatio}%` : '—'}
            </p>
          </div>
        </div>
      </Card>

      {/* Redis metrics */}
      {data?.redis.ok && (
        <div className="mt-8">
          <Card>
            <div className="mb-4">
              <CardTitle>Redis</CardTitle>
            </div>
            <div className="grid gap-6 sm:grid-cols-3">
              <div>
                <p className="text-sm text-gray-500">Memory</p>
                <p className="text-2xl font-bold text-gray-900">{data.redis.memory ?? '—'}</p>
              </div>
              <div>
                <p className="text-sm text-gray-500">Total Commands</p>
                <p className="text-2xl font-bold text-gray-900">
                  {data.redis.totalCommands ?? '—'}
                </p>
              </div>
              <div>
                <p className="text-sm text-gray-500">Connected Clients</p>
                <p className="text-2xl font-bold text-gray-900">
                  {data.redis.connectedClients ?? '—'}
                </p>
              </div>
              <div>
                <p className="text-sm text-gray-500">Estimated Keys</p>
                <p className="text-2xl font-bold text-gray-900">
                  {data.redis.estimatedKeys ?? '—'}
                </p>
              </div>
              <div>
                <p className="text-sm text-gray-500">Hit Rate</p>
                <p className="text-2xl font-bold text-gray-900">
                  {data.redis.hitRate != null ? `${data.redis.hitRate}%` : '—'}
                </p>
              </div>
            </div>
          </Card>
        </div>
      )}

      {!data?.redis.ok && (
        <div className="mt-8">
          <Card>
            <div className="mb-4">
              <CardTitle>Redis</CardTitle>
            </div>
            <p className="text-sm text-gray-400">
              Redis is not configured or unavailable. Rate limiting and booking locks are disabled.
              Set{' '}
              <code className="rounded bg-gray-100 px-1 font-mono text-xs">UPSTASH_REDIS_URL</code>{' '}
              and{' '}
              <code className="rounded bg-gray-100 px-1 font-mono text-xs">
                UPSTASH_REDIS_TOKEN
              </code>{' '}
              to enable.
            </p>
          </Card>
        </div>
      )}
    </div>
  );
}
