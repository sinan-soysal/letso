'use client';

import { useEffect, useState, useCallback, useRef } from 'react';
import Image from 'next/image';
import dynamic from 'next/dynamic';
import { apiClient } from '@/lib/api-client';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Select } from '@/components/ui/select';
import { Spinner } from '@/components/ui/spinner';
import { Modal } from '@/components/ui/modal';
import { PhotoUpload } from '@/components/ui/photo-upload';
import { AddressForm, type AddressInput } from '@/components/address/address-form';
import { UkAddressSearch } from '@/components/address/uk-address-search';
import { AmenitiesPicker } from '@/components/amenities/amenities-picker';
import { ArrivalGuideEditor } from '@/components/admin/arrival-guide-editor';
import { GuestPaymentPreview } from '@/components/admin/guest-payment-preview';
import { PROPERTY_TYPES } from '@repo/shared-types';
import { type ValidationErrors, mergeErrors } from '@/lib/form-validation';

const AddressMap = dynamic(
  () => import('@/components/address/address-map').then((m) => m.AddressMap),
  { ssr: false },
);

interface Property {
  id: string;
  name: string;
  description: string | null;
  address: AddressInput;
  photo: { path: string; url: string } | null;
  amenities: string[] | null;
  houseRules: string | null;
  houseRulesConfig: {
    petsAllowed?: boolean;
    events?: boolean;
    smoking?: boolean;
    vaping?: boolean;
    quietHours?: boolean;
    commercialPhotography?: boolean;
    maxGuests?: number;
  } | null;
  hostInteraction: string | null;
  propertyType: string;
  rentWholeProperty: boolean;
  status: string;
  createdAt: string;
}

const emptyAddress: AddressInput = {
  line1: '',
  city: '',
  postalCode: '',
  country: '',
};

const emptyForm = {
  name: '',
  description: '',
  address: emptyAddress,
  amenities: [] as string[],
  houseRules: '',
  houseRulesConfig: {
    petsAllowed: false,
    events: false,
    smoking: false,
    vaping: false,
    quietHours: false,
    commercialPhotography: false,
    maxGuests: '',
  },
  hostInteraction: '',
  propertyType: 'cottage',
  rentWholeProperty: false,
  status: 'draft',
};

export default function PropertiesPage() {
  const [properties, setProperties] = useState<Property[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);
  const [photo, setPhoto] = useState<{ path: string; url: string } | null>(null);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [formErrors, setFormErrors] = useState<ValidationErrors>({});
  const [unitForm, setUnitForm] = useState({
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
    checkInTime: '15:00',
    checkOutTime: '11:00',
  });
  const [unitPhotos, setUnitPhotos] = useState<{ path: string; url: string }[]>([]);
  const [unitArrivalGuide, setUnitArrivalGuide] = useState<Record<string, unknown> | null>(null);
  const [platformFeePct, setPlatformFeePct] = useState(0);
  const [currency, setCurrency] = useState('USD');

  const load = useCallback(async () => {
    try {
      const [propsData, settingsData] = await Promise.all([
        apiClient<Property[]>('/admin/properties'),
        apiClient<{ settings: Record<string, unknown>; platformFeePct: string }>(
          '/admin/tenant/settings',
        ),
      ]);
      setProperties(propsData);
      setPlatformFeePct(Number(settingsData.platformFeePct ?? '0'));
      setCurrency((settingsData.settings?.currency as string) ?? 'USD');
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
    setPhoto(null);
    setFormErrors({});
    setUnitForm({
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
      checkInTime: '15:00',
      checkOutTime: '11:00',
    });
    setUnitPhotos([]);
    setUnitArrivalGuide(null);
    setModalOpen(true);
  }

  const photoInputRef = useRef<HTMLInputElement>(null);

  function openEdit(prop: Property) {
    setEditingId(prop.id);
    const addr = prop.address || emptyAddress;
    setPhoto(prop.photo ?? null);
    setForm({
      name: prop.name,
      description: prop.description ?? '',
      address: {
        line1: addr.line1 || '',
        line2: addr.line2 || '',
        city: addr.city || '',
        state: addr.state || '',
        postalCode: addr.postalCode || '',
        country: addr.country || '',
        lat: addr.lat,
        lng: addr.lng,
      },
      amenities: prop.amenities ?? [],
      houseRules: prop.houseRules ?? '',
      houseRulesConfig: {
        petsAllowed: prop.houseRulesConfig?.petsAllowed ?? false,
        events: prop.houseRulesConfig?.events ?? false,
        smoking: prop.houseRulesConfig?.smoking ?? false,
        vaping: prop.houseRulesConfig?.vaping ?? false,
        quietHours: prop.houseRulesConfig?.quietHours ?? false,
        commercialPhotography: prop.houseRulesConfig?.commercialPhotography ?? false,
        maxGuests: prop.houseRulesConfig?.maxGuests ? String(prop.houseRulesConfig.maxGuests) : '',
      },
      hostInteraction: prop.hostInteraction ?? '',
      propertyType: prop.propertyType || 'cottage',
      rentWholeProperty: prop.rentWholeProperty ?? false,
      status: prop.status,
    });
    setFormErrors({});
    setModalOpen(true);
  }

  function updateAddress(addr: AddressInput) {
    setForm((prev) => ({ ...prev, address: addr }));
    const errs: ValidationErrors = {};
    if (!addr.line1.trim()) errs['address.line1'] = 'Street address is required';
    if (!addr.city.trim()) errs['address.city'] = 'City is required';
    if (!addr.postalCode.trim()) errs['address.postalCode'] = 'Postal code is required';
    if (!addr.country.trim()) errs['address.country'] = 'Country is required';
    setFormErrors((prev) => {
      const next = { ...prev };
      delete next['address.line1'];
      delete next['address.city'];
      delete next['address.postalCode'];
      delete next['address.country'];
      return { ...next, ...errs };
    });
  }

  function populateAddress(addr: AddressInput) {
    updateAddress(addr);
  }

  function clearError(key: string) {
    setFormErrors((prev) => {
      const next = { ...prev };
      delete next[key];
      return next;
    });
  }

  async function handleSave() {
    const addressErrs: ValidationErrors = {};
    const addr = form.address;
    if (!addr.line1.trim()) addressErrs['address.line1'] = 'Street address is required';
    if (!addr.city.trim()) addressErrs['address.city'] = 'City is required';
    if (!addr.postalCode.trim()) addressErrs['address.postalCode'] = 'Postal code is required';
    if (!addr.country.trim()) addressErrs['address.country'] = 'Country is required';

    const fieldErrs: ValidationErrors = {};
    if (!form.name.trim()) fieldErrs.name = 'Name is required';

    let unitErrs: ValidationErrors = {};
    if (form.rentWholeProperty && !editingId) {
      if (!unitForm.basePricePerNight.trim() || Number(unitForm.basePricePerNight) <= 0) {
        unitErrs['unit.basePricePerNight'] = 'Base price is required';
      }
    }

    const allErrors = mergeErrors(addressErrs, fieldErrs, unitErrs);
    if (Object.keys(allErrors).length > 0) {
      setFormErrors(allErrors);
      return;
    }

    setSaving(true);
    try {
      const propertyBody = {
        name: form.name,
        description: form.description || null,
        address: form.address,
        photo,
        amenities: form.amenities,
        houseRules: form.houseRules || null,
        houseRulesConfig: {
          petsAllowed: form.houseRulesConfig.petsAllowed,
          events: form.houseRulesConfig.events,
          smoking: form.houseRulesConfig.smoking,
          vaping: form.houseRulesConfig.vaping,
          quietHours: form.houseRulesConfig.quietHours,
          commercialPhotography: form.houseRulesConfig.commercialPhotography,
          maxGuests: form.houseRulesConfig.maxGuests
            ? Number(form.houseRulesConfig.maxGuests)
            : undefined,
        },
        hostInteraction: form.hostInteraction || null,
        propertyType: form.propertyType,
        rentWholeProperty: form.rentWholeProperty,
        status: form.status,
        ...(form.rentWholeProperty && !editingId
          ? {
              unit: {
                description: null,
                capacity: Number(unitForm.capacity),
                bedrooms: Number(unitForm.bedrooms),
                bathrooms: unitForm.bathrooms,
                photos: unitPhotos,
                basePricePerNight: unitForm.basePricePerNight,
                cleaningFee: unitForm.cleaningFee || '0',
                minStayNights: Number(unitForm.minStayNights),
                maxStayNights: unitForm.maxStayNights ? Number(unitForm.maxStayNights) : null,
                extraGuestThreshold: unitForm.extraGuestThreshold
                  ? Number(unitForm.extraGuestThreshold)
                  : null,
                extraGuestFee: unitForm.extraGuestFee || null,
                petFee: unitForm.petFee || null,
                maxPets: unitForm.maxPets ? Number(unitForm.maxPets) : null,
                status: 'active',
                checkInTime: unitForm.checkInTime,
                checkOutTime: unitForm.checkOutTime,
                arrivalGuide: unitArrivalGuide,
              },
            }
          : {}),
      };

      if (editingId) {
        await apiClient(`/admin/properties/${editingId}`, {
          method: 'PUT',
          body: propertyBody,
        });
      } else {
        await apiClient('/admin/properties', {
          method: 'POST',
          body: propertyBody,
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
    if (!confirm('Delete this property?')) return;
    try {
      await apiClient(`/admin/properties/${id}`, { method: 'DELETE' });
      await load();
    } catch {
      // ignore
    }
  }

  if (loading) return <div className="text-gray-500">Loading...</div>;

  return (
    <div>
      <div className="mb-6 flex items-center justify-between">
        <h1 className="text-2xl font-bold">Properties</h1>
        <Button onClick={openCreate}>Add Property</Button>
      </div>

      <Card padding={false}>
        <div className="overflow-x-auto">
          <table className="w-full whitespace-nowrap text-left text-sm">
            <thead>
              <tr className="border-b border-gray-200 text-gray-500">
                <th className="px-6 py-3 font-medium">Name</th>
                <th className="px-6 py-3 font-medium">Type</th>
                <th className="px-6 py-3 font-medium">Status</th>
                <th className="px-6 py-3 font-medium">Created</th>
                <th className="px-6 py-3 font-medium">Actions</th>
              </tr>
            </thead>
            <tbody>
              {properties.map((prop) => (
                <tr key={prop.id} className="border-b border-gray-100 hover:bg-gray-50">
                  <td className="px-6 py-4 font-medium text-gray-900">{prop.name}</td>
                  <td className="px-6 py-4">
                    <Badge variant="default">
                      {PROPERTY_TYPES.find((t) => t.value === prop.propertyType)?.label ??
                        prop.propertyType}
                    </Badge>
                  </td>
                  <td className="px-6 py-4">
                    <Badge
                      variant={
                        prop.status === 'active'
                          ? 'success'
                          : prop.status === 'draft'
                            ? 'warning'
                            : 'default'
                      }
                    >
                      {prop.status}
                    </Badge>
                  </td>
                  <td className="px-6 py-4 text-gray-700">
                    {new Date(prop.createdAt).toLocaleDateString()}
                  </td>
                  <td className="px-6 py-4">
                    <div className="flex gap-2">
                      <Button variant="ghost" size="sm" onClick={() => openEdit(prop)}>
                        Edit
                      </Button>
                      <Button variant="danger" size="sm" onClick={() => handleDelete(prop.id)}>
                        Delete
                      </Button>
                    </div>
                  </td>
                </tr>
              ))}
              {properties.length === 0 && (
                <tr>
                  <td colSpan={5} className="px-6 py-8 text-center text-gray-500">
                    No properties yet. Click &ldquo;Add Property&rdquo; to create one.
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
        title={editingId ? 'Edit Property' : 'Add Property'}
        size="xl"
      >
        <div className="space-y-4">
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

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Select
              label="Property Type"
              value={form.propertyType}
              onChange={(e) => setForm({ ...form, propertyType: e.target.value })}
              options={PROPERTY_TYPES.map((t) => ({ value: t.value, label: t.label }))}
            />
            <div className="space-y-1">
              <label className="block text-sm font-medium text-gray-700">
                Rent out the whole property?
              </label>
              <div className="flex gap-4 pt-1">
                <label className="flex items-center gap-2 text-sm text-gray-700">
                  <input
                    type="radio"
                    name="rentWhole"
                    checked={form.rentWholeProperty === true}
                    onChange={() => setForm({ ...form, rentWholeProperty: true })}
                    className="text-blue-600 focus:ring-blue-500"
                  />
                  Yes
                </label>
                <label className="flex items-center gap-2 text-sm text-gray-700">
                  <input
                    type="radio"
                    name="rentWhole"
                    checked={form.rentWholeProperty === false}
                    onChange={() => setForm({ ...form, rentWholeProperty: false })}
                    className="text-blue-600 focus:ring-blue-500"
                  />
                  No
                </label>
              </div>
            </div>
          </div>

          {form.rentWholeProperty && !editingId && (
            <div className="space-y-4 rounded-lg border border-blue-200 bg-blue-50 p-4">
              <h3 className="text-sm font-semibold text-blue-900">Unit Details</h3>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <Input
                  label="Capacity"
                  type="number"
                  value={unitForm.capacity}
                  onChange={(e) => setUnitForm({ ...unitForm, capacity: e.target.value })}
                />
                <Input
                  label="Bedrooms"
                  type="number"
                  value={unitForm.bedrooms}
                  onChange={(e) => setUnitForm({ ...unitForm, bedrooms: e.target.value })}
                />
                <Input
                  label="Bathrooms"
                  type="number"
                  step="0.5"
                  value={unitForm.bathrooms}
                  onChange={(e) => setUnitForm({ ...unitForm, bathrooms: e.target.value })}
                />
              </div>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <Input
                  label="Base Price / Night"
                  type="number"
                  step="0.01"
                  value={unitForm.basePricePerNight}
                  onChange={(e) => setUnitForm({ ...unitForm, basePricePerNight: e.target.value })}
                />
                <Input
                  label="Cleaning Fee"
                  type="number"
                  step="0.01"
                  value={unitForm.cleaningFee}
                  onChange={(e) => setUnitForm({ ...unitForm, cleaningFee: e.target.value })}
                />
              </div>
              {Number(unitForm.basePricePerNight) > 0 && (
                <GuestPaymentPreview
                  basePricePerNight={Number(unitForm.basePricePerNight)}
                  cleaningFee={Number(unitForm.cleaningFee) || 0}
                  platformFeePct={platformFeePct}
                  currency={currency}
                />
              )}
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <Input
                  label="Min Stay (nights)"
                  type="number"
                  value={unitForm.minStayNights}
                  onChange={(e) => setUnitForm({ ...unitForm, minStayNights: e.target.value })}
                />
                <Input
                  label="Max Stay (nights, optional)"
                  type="number"
                  value={unitForm.maxStayNights}
                  onChange={(e) => setUnitForm({ ...unitForm, maxStayNights: e.target.value })}
                />
              </div>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <Input
                  label="Extra Guest Threshold"
                  type="number"
                  value={unitForm.extraGuestThreshold}
                  onChange={(e) =>
                    setUnitForm({ ...unitForm, extraGuestThreshold: e.target.value })
                  }
                  placeholder="e.g. 4"
                />
                <Input
                  label="Extra Guest Fee / Night"
                  type="number"
                  step="0.01"
                  value={unitForm.extraGuestFee}
                  onChange={(e) => setUnitForm({ ...unitForm, extraGuestFee: e.target.value })}
                  placeholder="e.g. 15.00"
                />
              </div>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <Input
                  label="Pet Fee / Night"
                  type="number"
                  step="0.01"
                  value={unitForm.petFee}
                  onChange={(e) => setUnitForm({ ...unitForm, petFee: e.target.value })}
                  placeholder="e.g. 10.00"
                />
                <Input
                  label="Max Pets"
                  type="number"
                  value={unitForm.maxPets}
                  onChange={(e) => setUnitForm({ ...unitForm, maxPets: e.target.value })}
                  placeholder="e.g. 2"
                />
              </div>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <Input
                  label="Check-in Time"
                  type="time"
                  value={unitForm.checkInTime}
                  onChange={(e) => setUnitForm({ ...unitForm, checkInTime: e.target.value })}
                />
                <Input
                  label="Check-out Time"
                  type="time"
                  value={unitForm.checkOutTime}
                  onChange={(e) => setUnitForm({ ...unitForm, checkOutTime: e.target.value })}
                />
              </div>
              <div className="space-y-1">
                <label className="block text-sm font-medium text-gray-700">Arrival Guide</label>
                <p className="text-xs text-gray-500">
                  Directions, check-in instructions, WiFi details, and other information for guests.
                </p>
                <ArrivalGuideEditor value={unitArrivalGuide} onChange={setUnitArrivalGuide} />
              </div>
              <div className="space-y-1">
                <label className="block text-sm font-medium text-gray-700">Unit Photos</label>
                <PhotoUpload
                  existing={unitPhotos}
                  onUploaded={(path, url) => setUnitPhotos((prev) => [...prev, { path, url }])}
                  onRemove={(path) => setUnitPhotos((prev) => prev.filter((p) => p.path !== path))}
                />
              </div>
            </div>
          )}

          {form.rentWholeProperty && editingId && (
            <div className="rounded-lg border border-blue-200 bg-blue-50 p-4">
              <p className="text-sm text-blue-800">
                This property is set to rent as a whole. Manage unit details from the{' '}
                <strong>Units</strong> page.
              </p>
            </div>
          )}

          <div className="space-y-1">
            <label className="block text-sm font-medium text-gray-700">Photo</label>
            <div className="flex items-center gap-3">
              {photo ? (
                <div className="relative h-20 w-20 overflow-hidden rounded-lg border">
                  <Image fill src={photo.url} alt="" className="object-cover" sizes="80px" />
                  <button
                    type="button"
                    onClick={() => setPhoto(null)}
                    className="absolute right-0 top-0 rounded-bl bg-red-500 p-0.5 text-white"
                  >
                    <svg className="h-3 w-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M6 18L18 6M6 6l12 12"
                      />
                    </svg>
                  </button>
                </div>
              ) : (
                <div className="flex h-20 w-20 items-center justify-center rounded-lg border border-dashed text-gray-400">
                  <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={1.5}
                      d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z"
                    />
                  </svg>
                </div>
              )}
              <input
                ref={photoInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={async (e) => {
                  const file = e.target.files?.[0];
                  if (!file) return;
                  setUploadingPhoto(true);
                  try {
                    const formData = new FormData();
                    formData.append('file', file);
                    const data = await apiClient<{ path: string; url: string }>(
                      '/admin/photos/upload',
                      {
                        method: 'POST',
                        body: formData,
                        formData: true,
                      },
                    );
                    setPhoto(data);
                  } catch {
                    // ignore
                  } finally {
                    setUploadingPhoto(false);
                    if (photoInputRef.current) photoInputRef.current.value = '';
                  }
                }}
                className="hidden"
                id="property-photo-input"
              />
              <label htmlFor="property-photo-input">
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={uploadingPhoto}
                  type="button"
                  onClick={() => photoInputRef.current?.click()}
                >
                  {uploadingPhoto ? <Spinner size="sm" /> : photo ? 'Change' : 'Upload Photo'}
                </Button>
              </label>
            </div>
          </div>

          <div className="space-y-1">
            <label className="block text-sm font-medium text-gray-700">Address</label>
            <UkAddressSearch onSelect={populateAddress} />
          </div>
          <AddressForm
            value={form.address}
            onChange={updateAddress}
            errors={{
              line1: formErrors['address.line1'],
              city: formErrors['address.city'],
              postalCode: formErrors['address.postalCode'],
              country: formErrors['address.country'],
            }}
          />
          {typeof form.address.lat === 'number' && typeof form.address.lng === 'number' && (
            <AddressMap
              address={form.address}
              onPinChange={(lat, lng) =>
                setForm((prev) => ({ ...prev, address: { ...prev.address, lat, lng } }))
              }
            />
          )}

          <div className="space-y-1">
            <label className="block text-sm font-medium text-gray-700">Amenities</label>
            <AmenitiesPicker
              value={form.amenities}
              onChange={(amenities) => setForm({ ...form, amenities })}
            />
          </div>

          <div className="space-y-2">
            <label className="block text-sm font-medium text-gray-700">House Rules</label>
            <div className="grid grid-cols-2 gap-3">
              {[
                { key: 'petsAllowed', label: 'Pets Allowed' },
                { key: 'events', label: 'Events/Parties' },
                { key: 'smoking', label: 'Smoking' },
                { key: 'vaping', label: 'Vaping' },
                { key: 'quietHours', label: 'Quiet Hours' },
                { key: 'commercialPhotography', label: 'Commercial Photography' },
              ].map((rule) => (
                <label
                  key={rule.key}
                  className="flex cursor-pointer items-center gap-2 text-sm text-gray-700"
                >
                  <input
                    type="checkbox"
                    checked={
                      form.houseRulesConfig[
                        rule.key as keyof typeof form.houseRulesConfig
                      ] as boolean
                    }
                    onChange={(e) =>
                      setForm({
                        ...form,
                        houseRulesConfig: {
                          ...form.houseRulesConfig,
                          [rule.key]: e.target.checked,
                        },
                      })
                    }
                    className="rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                  />
                  {rule.label}
                </label>
              ))}
            </div>
            <Input
              label="Max Guests (house rule)"
              type="number"
              value={form.houseRulesConfig.maxGuests}
              onChange={(e) =>
                setForm({
                  ...form,
                  houseRulesConfig: { ...form.houseRulesConfig, maxGuests: e.target.value },
                })
              }
              placeholder="e.g. 8"
            />
          </div>

          <div className="space-y-1">
            <label className="block text-sm font-medium text-gray-700">
              Host Interaction Preference
            </label>
            <Select
              value={form.hostInteraction}
              onChange={(e) => setForm({ ...form, hostInteraction: e.target.value })}
              options={[
                { value: '', label: 'No preference' },
                { value: 'hello_own_time', label: 'Say hello but keep to myself' },
                { value: 'not_available', label: "I won't be available in person" },
                { value: 'socialising', label: 'I like socialising and spending time with guests' },
                { value: 'follow_lead', label: 'I follow my guests lead' },
              ]}
            />
          </div>

          <Textarea
            label="Additional Rules"
            rows={3}
            value={form.houseRules}
            onChange={(e) => setForm({ ...form, houseRules: e.target.value })}
            placeholder="Any additional house rules..."
          />
          <Select
            label="Status"
            value={form.status}
            onChange={(e) => setForm({ ...form, status: e.target.value })}
            options={[
              { value: 'draft', label: 'Draft' },
              { value: 'active', label: 'Active' },
              { value: 'archived', label: 'Archived' },
            ]}
          />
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
