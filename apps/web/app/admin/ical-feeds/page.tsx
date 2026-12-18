'use client';

import { useEffect, useState, useCallback } from 'react';
import { apiClient } from '@/lib/api-client';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { Modal } from '@/components/ui/modal';

interface IcalFeed {
  id: string;
  unitId: string;
  sourceName: string;
  feedUrl: string;
  lastSyncedAt: string | null;
  syncStatus: string;
  lastError: string | null;
  createdAt: string;
  unitName: string;
}

interface Unit {
  id: string;
  name: string;
}

const emptyForm = {
  unitId: '',
  sourceName: '',
  feedUrl: '',
};

const API_BASE = process.env.NEXT_PUBLIC_API_URL!;

function icsUrl(unitId: string) {
  return `${API_BASE}/calendar/${unitId}/ics`;
}

export default function IcalFeedsPage() {
  const [feeds, setFeeds] = useState<IcalFeed[]>([]);
  const [units, setUnits] = useState<Unit[]>([]);
  const [selectedUnitId, setSelectedUnitId] = useState('');
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    try {
      const [feedsData, unitsData] = await Promise.all([
        apiClient<IcalFeed[]>('/admin/ical-feeds'),
        apiClient<Unit[]>('/admin/units'),
      ]);
      setFeeds(feedsData);
      setUnits(unitsData);
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const filteredFeeds = selectedUnitId ? feeds.filter((f) => f.unitId === selectedUnitId) : feeds;

  function openCreate() {
    setEditingId(null);
    setForm(emptyForm);
    setError('');
    setModalOpen(true);
  }

  function openEdit(feed: IcalFeed) {
    setEditingId(feed.id);
    setForm({ unitId: feed.unitId, sourceName: feed.sourceName, feedUrl: feed.feedUrl });
    setError('');
    setModalOpen(true);
  }

  async function handleSave() {
    setSaving(true);
    setError('');
    try {
      const body = {
        unitId: form.unitId,
        sourceName: form.sourceName,
        feedUrl: form.feedUrl,
      };

      if (editingId) {
        await apiClient(`/admin/ical-feeds/${editingId}`, { method: 'PUT', body });
      } else {
        await apiClient('/admin/ical-feeds', { method: 'POST', body });
      }

      setModalOpen(false);
      await load();
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Failed to save feed';
      setError(message);
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(id: string) {
    if (!confirm('Delete this iCal feed?')) return;
    try {
      await apiClient(`/admin/ical-feeds/${id}`, { method: 'DELETE' });
      await load();
    } catch {
      // ignore
    }
  }

  async function copyIcsUrl(unitId: string) {
    try {
      await navigator.clipboard.writeText(icsUrl(unitId));
      setCopiedId(unitId);
      setTimeout(() => setCopiedId(null), 2000);
    } catch {
      // ignore
    }
  }

  function syncBadge(status: string) {
    const variant = status === 'ok' ? 'success' : 'danger';
    return <Badge variant={variant}>{status}</Badge>;
  }

  if (loading) return <div className="text-gray-500">Loading...</div>;

  return (
    <div>
      <div className="mb-6 flex items-center justify-between">
        <h1 className="text-2xl font-bold">iCal Feeds</h1>
        <Button onClick={openCreate}>Add Feed</Button>
      </div>

      {/* Unit filter + export URLs */}
      <div className="mb-6 flex items-end gap-4">
        <div className="w-64">
          <Select
            label="Filter by unit"
            value={selectedUnitId}
            onChange={(e) => setSelectedUnitId(e.target.value)}
            options={[
              { value: '', label: 'All units' },
              ...units.map((u) => ({ value: u.id, label: u.name })),
            ]}
          />
        </div>
      </div>

      {/* Outbound ICS URLs per unit */}
      <Card className="mb-6">
        <h3 className="mb-3 text-sm font-semibold text-gray-500">Outbound ICS Feeds</h3>
        <p className="mb-3 text-sm text-gray-500">
          Import these URLs into external calendars (Google Calendar, Apple Calendar, etc.) to see
          your booking blocks.
        </p>
        <div className="space-y-2">
          {units.map((unit) => (
            <div
              key={unit.id}
              className="flex items-center justify-between gap-3 rounded border px-4 py-2"
            >
              <div className="min-w-0">
                <span className="text-sm font-medium text-gray-900">{unit.name}</span>
                <code className="block truncate text-xs text-gray-500 sm:ml-3 sm:inline">
                  {icsUrl(unit.id)}
                </code>
              </div>
              <Button variant="secondary" size="sm" onClick={() => copyIcsUrl(unit.id)}>
                {copiedId === unit.id ? 'Copied!' : 'Copy URL'}
              </Button>
            </div>
          ))}
        </div>
      </Card>

      {/* Feeds table */}
      <Card padding={false}>
        <div className="overflow-x-auto">
          <table className="w-full whitespace-nowrap text-left text-sm">
            <thead>
              <tr className="border-b border-gray-200 text-gray-500">
                <th className="px-6 py-3 font-medium">Source</th>
                <th className="px-6 py-3 font-medium">Unit</th>
                <th className="px-6 py-3 font-medium">URL</th>
                <th className="px-6 py-3 font-medium">Status</th>
                <th className="px-6 py-3 font-medium">Last Synced</th>
                <th className="px-6 py-3 font-medium">Error</th>
                <th className="px-6 py-3 font-medium">Actions</th>
              </tr>
            </thead>
            <tbody>
              {filteredFeeds.map((feed) => (
                <tr key={feed.id} className="border-b border-gray-100 hover:bg-gray-50">
                  <td className="px-6 py-4 font-medium text-gray-900">{feed.sourceName}</td>
                  <td className="px-6 py-4 text-gray-700">{feed.unitName}</td>
                  <td className="max-w-[200px] truncate px-6 py-4 text-gray-500">
                    <code className="text-xs">{feed.feedUrl}</code>
                  </td>
                  <td className="px-6 py-4">{syncBadge(feed.syncStatus)}</td>
                  <td className="px-6 py-4 text-gray-700">
                    {feed.lastSyncedAt ? new Date(feed.lastSyncedAt).toLocaleString() : 'Never'}
                  </td>
                  <td className="max-w-[200px] truncate px-6 py-4 text-red-600">
                    {feed.lastError ?? '-'}
                  </td>
                  <td className="px-6 py-4">
                    <div className="flex gap-2">
                      <Button variant="ghost" size="sm" onClick={() => openEdit(feed)}>
                        Edit
                      </Button>
                      <Button variant="danger" size="sm" onClick={() => handleDelete(feed.id)}>
                        Delete
                      </Button>
                    </div>
                  </td>
                </tr>
              ))}
              {filteredFeeds.length === 0 && (
                <tr>
                  <td colSpan={7} className="px-6 py-8 text-center text-gray-500">
                    No iCal feeds yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </Card>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingId ? 'Edit iCal Feed' : 'Add iCal Feed'}
      >
        <div className="space-y-4">
          {error && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
              {error}
            </div>
          )}
          <Select
            label="Unit"
            value={form.unitId}
            onChange={(e) => setForm({ ...form, unitId: e.target.value })}
            options={units.map((u) => ({ value: u.id, label: u.name }))}
            placeholder="Select unit"
          />
          <Input
            label="Source Name"
            value={form.sourceName}
            onChange={(e) => setForm({ ...form, sourceName: e.target.value })}
            placeholder="e.g. Airbnb Calendar"
            required
          />
          <Input
            label="Feed URL"
            type="url"
            value={form.feedUrl}
            onChange={(e) => setForm({ ...form, feedUrl: e.target.value })}
            placeholder="https://..."
            required
          />
          <div className="flex justify-end gap-3 pt-2">
            <Button variant="secondary" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button onClick={handleSave} loading={saving}>
              {editingId ? 'Save Changes' : 'Add Feed'}
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
