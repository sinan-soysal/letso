-- Infrastructure: pg_cron extension, storage buckets, RLS policies, cron job
-- This migration must run after all tables exist (migrations 0000-0003).

--> statement-breakpoint
CREATE EXTENSION IF NOT EXISTS pg_cron;

--> statement-breakpoint
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES
  ('property-photos', 'property-photos', true, 10485760, ARRAY['image/jpeg', 'image/png', 'image/webp']),
  ('tenant-assets', 'tenant-assets', true, 5242880, ARRAY['image/png', 'image/svg+xml', 'application/json'])
ON CONFLICT (id) DO NOTHING;

--> statement-breakpoint
ALTER TABLE tenants ENABLE ROW LEVEL SECURITY;

--> statement-breakpoint
CREATE POLICY "tenants_select_own"
  ON tenants FOR SELECT
  USING (id::text = auth.jwt() -> 'app_metadata' ->> 'tenant_id');

--> statement-breakpoint
CREATE POLICY "tenants_insert_super"
  ON tenants FOR INSERT
  WITH CHECK (auth.jwt() -> 'app_metadata' ->> 'role' = 'super_admin');

--> statement-breakpoint
CREATE POLICY "tenants_update_own"
  ON tenants FOR UPDATE
  USING (id::text = auth.jwt() -> 'app_metadata' ->> 'tenant_id');

--> statement-breakpoint
CREATE POLICY "tenants_delete_super"
  ON tenants FOR DELETE
  USING (auth.jwt() -> 'app_metadata' ->> 'role' = 'super_admin');

--> statement-breakpoint
ALTER TABLE properties ENABLE ROW LEVEL SECURITY;

--> statement-breakpoint
CREATE POLICY "properties_tenant_isolation"
  ON properties FOR ALL
  USING (tenant_id::text = auth.jwt() -> 'app_metadata' ->> 'tenant_id');

--> statement-breakpoint
ALTER TABLE guests ENABLE ROW LEVEL SECURITY;

--> statement-breakpoint
CREATE POLICY "guests_tenant_isolation"
  ON guests FOR ALL
  USING (tenant_id::text = auth.jwt() -> 'app_metadata' ->> 'tenant_id');

--> statement-breakpoint
ALTER TABLE bookings ENABLE ROW LEVEL SECURITY;

--> statement-breakpoint
CREATE POLICY "bookings_tenant_isolation"
  ON bookings FOR ALL
  USING (tenant_id::text = auth.jwt() -> 'app_metadata' ->> 'tenant_id');

--> statement-breakpoint
ALTER TABLE reviews ENABLE ROW LEVEL SECURITY;

--> statement-breakpoint
CREATE POLICY "reviews_tenant_isolation"
  ON reviews FOR ALL
  USING (tenant_id::text = auth.jwt() -> 'app_metadata' ->> 'tenant_id');

--> statement-breakpoint
ALTER TABLE units ENABLE ROW LEVEL SECURITY;

--> statement-breakpoint
CREATE POLICY "units_tenant_isolation"
  ON units FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM properties
      WHERE properties.id = units.property_id
        AND properties.tenant_id::text = auth.jwt() -> 'app_metadata' ->> 'tenant_id'
    )
  );

--> statement-breakpoint
ALTER TABLE payments ENABLE ROW LEVEL SECURITY;

--> statement-breakpoint
CREATE POLICY "payments_tenant_isolation"
  ON payments FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM bookings
      WHERE bookings.id = payments.booking_id
        AND bookings.tenant_id::text = auth.jwt() -> 'app_metadata' ->> 'tenant_id'
    )
  );

--> statement-breakpoint
ALTER TABLE availability ENABLE ROW LEVEL SECURITY;

--> statement-breakpoint
CREATE POLICY "availability_tenant_isolation"
  ON availability FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM units
      JOIN properties ON properties.id = units.property_id
      WHERE units.id = availability.unit_id
        AND properties.tenant_id::text = auth.jwt() -> 'app_metadata' ->> 'tenant_id'
    )
  );

--> statement-breakpoint
ALTER TABLE pricing_rules ENABLE ROW LEVEL SECURITY;

--> statement-breakpoint
CREATE POLICY "pricing_rules_tenant_isolation"
  ON pricing_rules FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM units
      JOIN properties ON properties.id = units.property_id
      WHERE units.id = pricing_rules.unit_id
        AND properties.tenant_id::text = auth.jwt() -> 'app_metadata' ->> 'tenant_id'
    )
  );

--> statement-breakpoint
ALTER TABLE consent_logs ENABLE ROW LEVEL SECURITY;

--> statement-breakpoint
CREATE POLICY "consent_logs_tenant_isolation"
  ON consent_logs FOR ALL
  USING (tenant_id::text = auth.jwt() -> 'app_metadata' ->> 'tenant_id');

--> statement-breakpoint
ALTER TABLE ical_feeds ENABLE ROW LEVEL SECURITY;

--> statement-breakpoint
CREATE POLICY "ical_feeds_tenant_isolation"
  ON ical_feeds FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM units
      JOIN properties ON properties.id = units.property_id
      WHERE units.id = ical_feeds.unit_id
        AND properties.tenant_id::text = auth.jwt() -> 'app_metadata' ->> 'tenant_id'
    )
  );

--> statement-breakpoint
CREATE POLICY "property_photos_select_own_tenant"
  ON storage.objects FOR SELECT
  USING (
    bucket_id = 'property-photos'
    AND (storage.foldername(name))[1] = (auth.jwt() -> 'app_metadata' ->> 'tenant_id')
  );

--> statement-breakpoint
CREATE POLICY "property_photos_insert_own_tenant"
  ON storage.objects FOR INSERT
  WITH CHECK (
    bucket_id = 'property-photos'
    AND (storage.foldername(name))[1] = (auth.jwt() -> 'app_metadata' ->> 'tenant_id')
  );

--> statement-breakpoint
CREATE POLICY "property_photos_update_own_tenant"
  ON storage.objects FOR UPDATE
  USING (
    bucket_id = 'property-photos'
    AND (storage.foldername(name))[1] = (auth.jwt() -> 'app_metadata' ->> 'tenant_id')
  );

--> statement-breakpoint
CREATE POLICY "property_photos_delete_own_tenant"
  ON storage.objects FOR DELETE
  USING (
    bucket_id = 'property-photos'
    AND (storage.foldername(name))[1] = (auth.jwt() -> 'app_metadata' ->> 'tenant_id')
  );

--> statement-breakpoint
CREATE POLICY "tenant_assets_select_own_tenant"
  ON storage.objects FOR SELECT
  USING (
    bucket_id = 'tenant-assets'
    AND (storage.foldername(name))[1] = (auth.jwt() -> 'app_metadata' ->> 'tenant_id')
  );

--> statement-breakpoint
CREATE POLICY "tenant_assets_insert_own_tenant"
  ON storage.objects FOR INSERT
  WITH CHECK (
    bucket_id = 'tenant-assets'
    AND (storage.foldername(name))[1] = (auth.jwt() -> 'app_metadata' ->> 'tenant_id')
  );

--> statement-breakpoint
CREATE POLICY "tenant_assets_update_own_tenant"
  ON storage.objects FOR UPDATE
  USING (
    bucket_id = 'tenant-assets'
    AND (storage.foldername(name))[1] = (auth.jwt() -> 'app_metadata' ->> 'tenant_id')
  );

--> statement-breakpoint
CREATE POLICY "tenant_assets_delete_own_tenant"
  ON storage.objects FOR DELETE
  USING (
    bucket_id = 'tenant-assets'
    AND (storage.foldername(name))[1] = (auth.jwt() -> 'app_metadata' ->> 'tenant_id')
  );

--> statement-breakpoint
SELECT cron.schedule(
  'ical-sync',
  '*/15 * * * *',
  $$
  SELECT
    net.http_post(
      url := 'https://fofxrnccgsejalydwxzr.supabase.co/functions/v1/ical-sync',
      headers := jsonb_build_object(
        'Content-Type', 'application/json'
      )
    ) AS request_id;
  $$
);
