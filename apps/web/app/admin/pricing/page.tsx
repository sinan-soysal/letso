'use client';

import { useEffect, useState, useCallback } from 'react';
import { apiClient } from '@/lib/api-client';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { Modal } from '@/components/ui/modal';

interface PricingRule {
  id: string;
  unitId: string;
  name: string;
  startDate: string;
  endDate: string;
  pricePerNight: string;
  minStayNights: number | null;
  priority: number;
}

interface Unit {
  id: string;
  name: string;
}

const emptyForm = {
  unitId: '',
  name: '',
  startDate: '',
  endDate: '',
  pricePerNight: '',
  minStayNights: '',
  priority: '0',
};

export default function PricingPage() {
  const [rules, setRules] = useState<PricingRule[]>([]);
  const [units, setUnits] = useState<Unit[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    try {
      const [rulesData, unitsData] = await Promise.all([
        apiClient<PricingRule[]>('/admin/pricing'),
        apiClient<Unit[]>('/admin/units'),
      ]);
      setRules(rulesData);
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

  function openCreate() {
    setEditingId(null);
    setForm(emptyForm);
    setModalOpen(true);
  }

  function openEdit(rule: PricingRule) {
    setEditingId(rule.id);
    setForm({
      unitId: rule.unitId,
      name: rule.name,
      startDate: rule.startDate,
      endDate: rule.endDate,
      pricePerNight: rule.pricePerNight,
      minStayNights: rule.minStayNights !== null ? String(rule.minStayNights) : '',
      priority: String(rule.priority),
    });
    setModalOpen(true);
  }

  async function handleSave() {
    setSaving(true);
    try {
      const body = {
        unitId: form.unitId,
        name: form.name,
        startDate: form.startDate,
        endDate: form.endDate,
        pricePerNight: form.pricePerNight,
        minStayNights: form.minStayNights ? Number(form.minStayNights) : null,
        priority: Number(form.priority),
      };

      if (editingId) {
        await apiClient(`/admin/pricing/${editingId}`, { method: 'PUT', body });
      } else {
        await apiClient('/admin/pricing', { method: 'POST', body });
      }

      setModalOpen(false);
      await load();
    } catch {
      // ignore
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(id: string) {
    if (!confirm('Delete this pricing rule?')) return;
    try {
      await apiClient(`/admin/pricing/${id}`, { method: 'DELETE' });
      await load();
    } catch {
      // ignore
    }
  }

  if (loading) return <div className="text-gray-500">Loading...</div>;

  return (
    <div>
      <div className="mb-6 flex items-center justify-between">
        <h1 className="text-2xl font-bold">Pricing Rules</h1>
        <Button onClick={openCreate}>Add Rule</Button>
      </div>

      <Card padding={false}>
        <div className="overflow-x-auto">
          <table className="w-full whitespace-nowrap text-left text-sm">
            <thead>
              <tr className="border-b border-gray-200 text-gray-500">
                <th className="px-6 py-3 font-medium">Name</th>
                <th className="px-6 py-3 font-medium">Dates</th>
                <th className="px-6 py-3 font-medium">Price / Night</th>
                <th className="px-6 py-3 font-medium">Min Stay</th>
                <th className="px-6 py-3 font-medium">Priority</th>
                <th className="px-6 py-3 font-medium">Actions</th>
              </tr>
            </thead>
            <tbody>
              {rules.map((rule) => (
                <tr key={rule.id} className="border-b border-gray-100 hover:bg-gray-50">
                  <td className="px-6 py-4 font-medium text-gray-900">{rule.name}</td>
                  <td className="px-6 py-4 text-gray-700">
                    {rule.startDate} &mdash; {rule.endDate}
                  </td>
                  <td className="px-6 py-4 text-gray-700">${rule.pricePerNight}</td>
                  <td className="px-6 py-4 text-gray-700">{rule.minStayNights ?? '—'}</td>
                  <td className="px-6 py-4 text-gray-700">{rule.priority}</td>
                  <td className="px-6 py-4">
                    <div className="flex gap-2">
                      <Button variant="ghost" size="sm" onClick={() => openEdit(rule)}>
                        Edit
                      </Button>
                      <Button variant="danger" size="sm" onClick={() => handleDelete(rule.id)}>
                        Delete
                      </Button>
                    </div>
                  </td>
                </tr>
              ))}
              {rules.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-6 py-8 text-center text-gray-500">
                    No pricing rules yet. Click &ldquo;Add Rule&rdquo; to create one.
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
        title={editingId ? 'Edit Pricing Rule' : 'Add Pricing Rule'}
      >
        <div className="space-y-4">
          <Select
            label="Unit"
            value={form.unitId}
            onChange={(e) => setForm({ ...form, unitId: e.target.value })}
            options={units.map((u) => ({ value: u.id, label: u.name }))}
            placeholder="Select unit"
            required
          />
          <Input
            label="Rule Name"
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            placeholder="e.g. Summer Peak"
            required
          />
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Input
              label="Start Date"
              type="date"
              value={form.startDate}
              onChange={(e) => setForm({ ...form, startDate: e.target.value })}
              required
            />
            <Input
              label="End Date"
              type="date"
              value={form.endDate}
              onChange={(e) => setForm({ ...form, endDate: e.target.value })}
              required
            />
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <Input
              label="Price / Night"
              type="number"
              step="0.01"
              value={form.pricePerNight}
              onChange={(e) => setForm({ ...form, pricePerNight: e.target.value })}
              required
            />
            <Input
              label="Min Stay (nights)"
              type="number"
              value={form.minStayNights}
              onChange={(e) => setForm({ ...form, minStayNights: e.target.value })}
            />
            <Input
              label="Priority"
              type="number"
              value={form.priority}
              onChange={(e) => setForm({ ...form, priority: e.target.value })}
            />
          </div>
          <div className="flex justify-end gap-3 pt-2">
            <Button variant="secondary" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button onClick={handleSave} loading={saving}>
              {editingId ? 'Save Changes' : 'Create'}
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
