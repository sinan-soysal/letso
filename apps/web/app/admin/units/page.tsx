'use client';

import { useEffect, useState, useCallback } from 'react';
import { apiClient } from '@/lib/api-client';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Select } from '@/components/ui/select';
import { Modal } from '@/components/ui/modal';
import { PhotoUpload } from '@/components/ui/photo-upload';
import { ArrivalGuideEditor } from '@/components/admin/arrival-guide-editor';
import { GuestPaymentPreview } from '@/components/admin/guest-payment-preview';
import { PROPERTY_TYPES } from '@repo/shared-types';
import { formatPrice } from '@/lib/format';
import { type ValidationErrors } from '@/lib/form-validation';

interface Unit {
  id: string;
  propertyId: string;
  name: string;
  description: string | null;
  capacity: number;
  bedrooms: number;
  bathrooms: string;
  photos: { path: string; url: string }[];
  basePricePerNight: string;
  cleaningFee: string;
  minStayNights: number;
  maxStayNights: number | null;
  extraGuestThreshold: number | null;
  extraGuestFee: string | null;
  petFee: string | null;
  maxPets: number | null;
  status: string;
  checkInTime: string | null;
  checkOutTime: string | null;
  arrivalGuide: Record<string, unknown> | null;
}

interface Property {
  id: string;
  name: string;
  propertyType: string;
}

const emptyForm = {
  propertyId: '',
  name: '',
  description: '',
  capacity: '2',
  bedrooms: '1',
  bathrooms: '1',
  basePricePerNight: '',
  cleaningFee: '0',
  minStayNights: '1',
  maxStayNights: '',
  extraGuestThreshold: '',
  extraGuestFee: '',
  petFee: '',
  maxPets: '',
  status: 'active',
  checkInTime: '15:00',
  checkOutTime: '11:00',
};

export default function UnitsPage() {
  const [units, setUnits] = useState<Unit[]>([]);
  const [properties, setProperties] = useState<Property[]>([]);
  const [currency, setCurrency] = useState('USD');
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [photos, setPhotos] = useState<{ path: string; url: string }[]>([]);
  const [arrivalGuide, setArrivalGuide] = useState<Record<string, unknown> | null>(null);
  const [saving, setSaving] = useState(false);
  const [formErrors, setFormErrors] = useState<ValidationErrors>({});
  const [platformFeePct, setPlatformFeePct] = useState(0);

  const load = useCallback(async () => {
    try {
      const [unitsData, propsData, settingsData] = await Promise.all([
        apiClient<Unit[]>('/admin/units'),
        apiClient<Property[]>('/admin/properties'),
        apiClient<{ settings: Record<string, unknown>; platformFeePct: string }>(
          '/admin/tenant/settings',
        ),
      ]);
      setUnits(unitsData);
      setProperties(propsData);
      setCurrency((settingsData.settings?.currency as string) ?? 'USD');
      setPlatformFeePct(Number(settingsData.platformFeePct ?? '0'));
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
    setPhotos([]);
    setArrivalGuide(null);
    setFormErrors({});
    setModalOpen(true);
  }

  function openEdit(unit: Unit) {
    setEditingId(unit.id);
    setForm({
      propertyId: unit.propertyId,
      name: unit.name,
      description: unit.description ?? '',
      capacity: String(unit.capacity),
      bedrooms: String(unit.bedrooms),
      bathrooms: unit.bathrooms,
      basePricePerNight: unit.basePricePerNight,
      cleaningFee: unit.cleaningFee,
      minStayNights: String(unit.minStayNights),
      maxStayNights: unit.maxStayNights !== null ? String(unit.maxStayNights) : '',
      extraGuestThreshold:
        unit.extraGuestThreshold !== null ? String(unit.extraGuestThreshold) : '',
      extraGuestFee: unit.extraGuestFee ?? '',
      petFee: unit.petFee ?? '',
      maxPets: unit.maxPets !== null ? String(unit.maxPets) : '',
      status: unit.status,
      checkInTime: unit.checkInTime ?? '15:00',
      checkOutTime: unit.checkOutTime ?? '11:00',
    });
    setPhotos(unit.photos ?? []);
    setArrivalGuide(unit.arrivalGuide ?? null);
    setFormErrors({});
    setModalOpen(true);
  }

  function clearError(key: string) {
    setFormErrors((prev) => {
      const next = { ...prev };
      delete next[key];
      return next;
    });
  }

  async function handleSave() {
    const errors: ValidationErrors = {};
    if (!form.propertyId) errors.propertyId = 'Property is required';
    if (!form.name.trim()) errors.name = 'Name is required';
    if (!form.basePricePerNight.trim() || Number(form.basePricePerNight) <= 0)
      errors.basePricePerNight = 'Base price is required';
    if (Number(form.capacity) < 1) errors.capacity = 'Capacity must be at least 1';
    if (Number(form.bedrooms) < 0) errors.bedrooms = 'Bedrooms is invalid';
    if (!form.checkInTime) errors.checkInTime = 'Check-in time is required';
    if (!form.checkOutTime) errors.checkOutTime = 'Check-out time is required';

    if (Object.keys(errors).length > 0) {
      setFormErrors(errors);
      return;
    }

    setSaving(true);
    try {
      const body = {
        propertyId: form.propertyId,
        name: form.name,
        description: form.description || null,
        capacity: Number(form.capacity),
        bedrooms: Number(form.bedrooms),
        bathrooms: form.bathrooms,
        photos,
        basePricePerNight: form.basePricePerNight,
        cleaningFee: form.cleaningFee || '0',
        minStayNights: Number(form.minStayNights),
        maxStayNights: form.maxStayNights ? Number(form.maxStayNights) : null,
        extraGuestThreshold: form.extraGuestThreshold ? Number(form.extraGuestThreshold) : null,
        extraGuestFee: form.extraGuestFee || null,
        petFee: form.petFee || null,
        maxPets: form.maxPets ? Number(form.maxPets) : null,
        status: form.status,
        checkInTime: form.checkInTime,
        checkOutTime: form.checkOutTime,
        arrivalGuide,
      };

      if (editingId) {
        await apiClient(`/admin/units/${editingId}`, {
          method: 'PUT',
          body,
        });
      } else {
        await apiClient('/admin/units', {
          method: 'POST',
          body,
        });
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
    if (!confirm('Delete this unit?')) return;
    try {
      await apiClient(`/admin/units/${id}`, { method: 'DELETE' });
      await load();
    } catch {
      // ignore
    }
  }

  if (loading) return <div className="text-gray-500">Loading...</div>;

  return (
    <div>
      <div className="mb-6 flex items-center justify-between">
        <h1 className="text-2xl font-bold">Units</h1>
        <Button onClick={openCreate}>Add Unit</Button>
      </div>

      <Card padding={false}>
        <div className="overflow-x-auto">
          <table className="w-full whitespace-nowrap text-left text-sm">
            <thead>
              <tr className="border-b border-gray-200 text-gray-500">
                <th className="px-6 py-3 font-medium">Name</th>
                <th className="px-6 py-3 font-medium">Bedrooms</th>
                <th className="px-6 py-3 font-medium">Capacity</th>
                <th className="px-6 py-3 font-medium">Price / Night</th>
                <th className="px-6 py-3 font-medium">Status</th>
                <th className="px-6 py-3 font-medium">Actions</th>
              </tr>
            </thead>
            <tbody>
              {units.map((unit) => (
                <tr key={unit.id} className="border-b border-gray-100 hover:bg-gray-50">
                  <td className="px-6 py-4 font-medium text-gray-900">{unit.name}</td>
                  <td className="px-6 py-4 text-gray-700">{unit.bedrooms}</td>
                  <td className="px-6 py-4 text-gray-700">{unit.capacity}</td>
                  <td className="px-6 py-4 text-gray-700">
                    {formatPrice(unit.basePricePerNight, currency)}
                  </td>
                  <td className="px-6 py-4">
                    <Badge variant={unit.status === 'active' ? 'success' : 'default'}>
                      {unit.status}
                    </Badge>
                  </td>
                  <td className="px-6 py-4">
                    <div className="flex gap-2">
                      <Button variant="ghost" size="sm" onClick={() => openEdit(unit)}>
                        Edit
                      </Button>
                      <Button variant="danger" size="sm" onClick={() => handleDelete(unit.id)}>
                        Delete
                      </Button>
                    </div>
                  </td>
                </tr>
              ))}
              {units.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-6 py-8 text-center text-gray-500">
                    No units yet.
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
        title={editingId ? 'Edit Unit' : 'Add Unit'}
        size="xl"
      >
        <div className="space-y-4">
          <Select
            label="Property"
            value={form.propertyId}
            onChange={(e) => {
              setForm({ ...form, propertyId: e.target.value });
              clearError('propertyId');
            }}
            options={properties.map((p) => ({
              value: p.id,
              label: `${p.name} (${PROPERTY_TYPES.find((t) => t.value === p.propertyType)?.label ?? p.propertyType})`,
            }))}
            placeholder="Select property"
            error={formErrors.propertyId}
          />
          <Input
            label="Name"
            value={form.name}
            onChange={(e) => {
              setForm({ ...form, name: e.target.value });
              clearError('name');
            }}
            error={formErrors.name}
            required
          />
          <Textarea
            label="Description"
            rows={3}
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
          />
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <Input
              label="Capacity"
              type="number"
              value={form.capacity}
              onChange={(e) => {
                setForm({ ...form, capacity: e.target.value });
                clearError('capacity');
              }}
              error={formErrors.capacity}
            />
            <Input
              label="Bedrooms"
              type="number"
              value={form.bedrooms}
              onChange={(e) => {
                setForm({ ...form, bedrooms: e.target.value });
                clearError('bedrooms');
              }}
              error={formErrors.bedrooms}
            />
            <Input
              label="Bathrooms"
              type="number"
              step="0.5"
              value={form.bathrooms}
              onChange={(e) => setForm({ ...form, bathrooms: e.target.value })}
            />
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Input
              label="Base Price / Night"
              type="number"
              step="0.01"
              value={form.basePricePerNight}
              onChange={(e) => {
                setForm({ ...form, basePricePerNight: e.target.value });
                clearError('basePricePerNight');
              }}
              error={formErrors.basePricePerNight}
            />
            <Input
              label="Cleaning Fee"
              type="number"
              step="0.01"
              value={form.cleaningFee}
              onChange={(e) => setForm({ ...form, cleaningFee: e.target.value })}
            />
          </div>
          {Number(form.basePricePerNight) > 0 && (
            <GuestPaymentPreview
              basePricePerNight={Number(form.basePricePerNight)}
              cleaningFee={Number(form.cleaningFee) || 0}
              platformFeePct={platformFeePct}
              currency={currency}
            />
          )}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Input
              label="Min Stay (nights)"
              type="number"
              value={form.minStayNights}
              onChange={(e) => setForm({ ...form, minStayNights: e.target.value })}
            />
            <Input
              label="Max Stay (nights, optional)"
              type="number"
              value={form.maxStayNights}
              onChange={(e) => setForm({ ...form, maxStayNights: e.target.value })}
            />
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Input
              label="Extra Guest Threshold"
              type="number"
              value={form.extraGuestThreshold}
              onChange={(e) => setForm({ ...form, extraGuestThreshold: e.target.value })}
              placeholder="e.g. 4"
            />
            <Input
              label="Extra Guest Fee / Night"
              type="number"
              step="0.01"
              value={form.extraGuestFee}
              onChange={(e) => setForm({ ...form, extraGuestFee: e.target.value })}
              placeholder="e.g. 15.00"
            />
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Input
              label="Pet Fee / Night"
              type="number"
              step="0.01"
              value={form.petFee}
              onChange={(e) => setForm({ ...form, petFee: e.target.value })}
              placeholder="e.g. 10.00"
            />
            <Input
              label="Max Pets"
              type="number"
              value={form.maxPets}
              onChange={(e) => setForm({ ...form, maxPets: e.target.value })}
              placeholder="e.g. 2"
            />
          </div>
          <Select
            label="Status"
            value={form.status}
            onChange={(e) => setForm({ ...form, status: e.target.value })}
            options={[
              { value: 'active', label: 'Active' },
              { value: 'maintenance', label: 'Maintenance' },
              { value: 'inactive', label: 'Inactive' },
            ]}
          />
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Input
              label="Check-in Time"
              type="time"
              value={form.checkInTime}
              onChange={(e) => {
                setForm({ ...form, checkInTime: e.target.value });
                clearError('checkInTime');
              }}
              error={formErrors.checkInTime}
            />
            <Input
              label="Check-out Time"
              type="time"
              value={form.checkOutTime}
              onChange={(e) => {
                setForm({ ...form, checkOutTime: e.target.value });
                clearError('checkOutTime');
              }}
              error={formErrors.checkOutTime}
            />
          </div>
          <div className="space-y-1">
            <label className="block text-sm font-medium text-gray-700">Arrival Guide</label>
            <p className="text-xs text-gray-500">
              Directions, check-in instructions, WiFi details, and other information for guests.
            </p>
            <ArrivalGuideEditor value={arrivalGuide} onChange={setArrivalGuide} />
          </div>
          <div className="space-y-1">
            <label className="block text-sm font-medium text-gray-700">Photos</label>
            <PhotoUpload
              existing={photos}
              onUploaded={(path, url) => setPhotos((prev) => [...prev, { path, url }])}
              onRemove={(path) => setPhotos((prev) => prev.filter((p) => p.path !== path))}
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
