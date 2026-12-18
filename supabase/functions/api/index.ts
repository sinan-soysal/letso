import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { tenantMiddleware } from './middleware/tenant.ts';
import { authMiddleware } from './middleware/auth.ts';
import { superAdminMiddleware } from './middleware/super-admin.ts';
import { monitoringMiddleware, onError } from './middleware/monitoring.ts';
import { addressRouter } from './routes/address.ts';
import { authRouter } from './routes/auth.ts';
import { propertiesRouter } from './routes/properties.ts';
import { unitsRouter } from './routes/units.ts';
import { availabilityRouter } from './routes/availability.ts';
import { bookingsRouter } from './routes/bookings.ts';
import { calendarRouter } from './routes/calendar.ts';
import { photosRouter } from './routes/photos.ts';
import { healthRouter } from './routes/health.ts';
import { domainRouter } from './routes/domain.ts';
import { adminPropertiesRouter } from './routes/admin/properties.ts';
import { adminUnitsRouter } from './routes/admin/units.ts';
import { adminBookingsRouter } from './routes/admin/bookings.ts';
import { pricingRouter } from './routes/admin/pricing.ts';
import { adminCalendarRouter } from './routes/admin/calendar.ts';
import { adminIcalFeedsRouter } from './routes/admin/ical-feeds.ts';
import { adminPhotosRouter } from './routes/admin/photos.ts';
import { adminStripeRouter } from './routes/admin/stripe.ts';
import { adminRevenueRouter } from './routes/admin/revenue.ts';
import { adminGuestsRouter } from './routes/admin/guests.ts';
import { tenantsRouter } from './routes/superadmin/tenants.ts';
import { superadminRevenueRouter } from './routes/superadmin/revenue.ts';
import { superadminUsersRouter } from './routes/superadmin/users.ts';
import { brandingRouter } from './routes/branding.ts';
import { reviewsRouter } from './routes/reviews.ts';
import { adminReviewsRouter } from './routes/admin/reviews.ts';
import { adminMonitoringRouter } from './routes/admin/monitoring.ts';
import { adminTenantRouter } from './routes/admin/tenant.ts';
import { rateLimit } from './middleware/rate-limit.ts';

const app = new Hono().basePath('/api');

const ALLOWED_ORIGINS = (Deno.env.get('ALLOWED_ORIGINS') ?? '').split(',').filter(Boolean);

app.use(
  '*',
  cors({
    origin: (origin) => {
      if (!origin || ALLOWED_ORIGINS.length === 0) return origin;
      return ALLOWED_ORIGINS.includes(origin) ? origin : null;
    },
    allowMethods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'],
    allowHeaders: ['Content-Type', 'Authorization'],
  }),
);

app.use('*', monitoringMiddleware);
app.use('*', tenantMiddleware);

app.use('/bookings', rateLimit(20, 60, 'bookings'));
app.use('/auth', rateLimit(10, 60, 'auth'));

app.onError(onError);

app.route('/auth', authRouter);
app.route('/health', healthRouter);
app.route('/domain', domainRouter);
app.route('/properties', propertiesRouter);
app.route('/units', unitsRouter);
app.route('/availability', availabilityRouter);
app.route('/bookings', bookingsRouter);
app.route('/branding', brandingRouter);
app.route('/calendar', calendarRouter);
app.route('/photos', photosRouter);
app.route('/reviews', reviewsRouter);

app.use('/admin/*', authMiddleware);
app.use('/address/*', authMiddleware);
app.route('/address', addressRouter);
app.route('/admin/properties', adminPropertiesRouter);
app.route('/admin/units', adminUnitsRouter);
app.route('/admin/tenant', adminTenantRouter);
app.route('/admin/bookings', adminBookingsRouter);
app.route('/admin/pricing', pricingRouter);
app.route('/admin/calendar', adminCalendarRouter);
app.route('/admin/ical-feeds', adminIcalFeedsRouter);
app.route('/admin/photos', adminPhotosRouter);
app.route('/admin/stripe', adminStripeRouter);
app.route('/admin/revenue', adminRevenueRouter);
app.route('/admin/guests', adminGuestsRouter);
app.route('/admin/reviews', adminReviewsRouter);
app.route('/admin/monitoring', adminMonitoringRouter);

app.use('/superadmin/*', superAdminMiddleware);
app.route('/superadmin/tenants', tenantsRouter);
app.route('/superadmin/revenue', superadminRevenueRouter);
app.route('/superadmin/users', superadminUsersRouter);

Deno.serve(app.fetch);
