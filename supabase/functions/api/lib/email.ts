import { Resend } from 'resend';

const resendApiKey = Deno.env.get('RESEND_API_KEY');
const resend = resendApiKey ? new Resend(resendApiKey) : null;

function confirmationHtml(params: {
  guestName: string;
  propertyName: string;
  checkIn: string;
  checkOut: string;
  confirmationCode: string;
  total: number;
  currency: string;
  tenantName: string;
}): string {
  return `
<!DOCTYPE html>
<html><body style="font-family:sans-serif;padding:24px">
  <h1>Booking Confirmed</h1>
  <p>Hi ${params.guestName},</p>
  <p>Your booking at <strong>${params.propertyName}</strong> is confirmed.</p>
  <table style="border-collapse:collapse">
    <tr><td style="padding:4px 12px 4px 0"><strong>Confirmation code:</strong></td><td>${params.confirmationCode}</td></tr>
    <tr><td style="padding:4px 12px 4px 0"><strong>Check-in:</strong></td><td>${params.checkIn}</td></tr>
    <tr><td style="padding:4px 12px 4px 0"><strong>Check-out:</strong></td><td>${params.checkOut}</td></tr>
    <tr><td style="padding:4px 12px 4px 0"><strong>Total:</strong></td><td>${params.currency} ${params.total.toFixed(2)}</td></tr>
  </table>
  <hr />
  <p>Thank you for booking with ${params.tenantName}.</p>
</body></html>`;
}

function failureHtml(params: {
  guestName: string;
  propertyName: string;
  tenantName: string;
}): string {
  return `
<!DOCTYPE html>
<html><body style="font-family:sans-serif;padding:24px">
  <h1>Payment Failed</h1>
  <p>Hi ${params.guestName},</p>
  <p>Unfortunately, the payment for your booking at <strong>${params.propertyName}</strong> could not be processed.</p>
  <p>Please try booking again or contact support.</p>
  <hr />
  <p>Thank you,</p>
  <p>${params.tenantName}</p>
</body></html>`;
}

function reminderHtml(params: {
  guestName: string;
  propertyName: string;
  checkIn: string;
  checkOut: string;
  confirmationCode: string;
  tenantName: string;
}): string {
  return `
<!DOCTYPE html>
<html><body style="font-family:sans-serif;padding:24px">
  <h1>Reminder: Upcoming Stay</h1>
  <p>Hi ${params.guestName},</p>
  <p>Just a reminder about your upcoming stay at <strong>${params.propertyName}</strong>.</p>
  <table style="border-collapse:collapse">
    <tr><td style="padding:4px 12px 4px 0"><strong>Confirmation code:</strong></td><td>${params.confirmationCode}</td></tr>
    <tr><td style="padding:4px 12px 4px 0"><strong>Check-in:</strong></td><td>${params.checkIn}</td></tr>
    <tr><td style="padding:4px 12px 4px 0"><strong>Check-out:</strong></td><td>${params.checkOut}</td></tr>
  </table>
  <hr />
  <p>Thank you for booking with ${params.tenantName}.</p>
</body></html>`;
}

export async function sendBookingConfirmation(
  to: string,
  params: {
    guestName: string;
    propertyName: string;
    checkIn: string;
    checkOut: string;
    confirmationCode: string;
    total: number;
    currency: string;
    tenantName: string;
  },
): Promise<void> {
  if (!resend) {
    console.log('Resend not configured — skipping confirmation email to', to);
    return;
  }

  await resend.emails.send({
    from: `${params.tenantName} <noreply@${Deno.env.get('RESEND_DOMAIN') ?? 'localhost'}>`,
    to,
    subject: `Booking Confirmed — ${params.confirmationCode}`,
    html: confirmationHtml(params),
  });
}

export async function sendBookingFailed(
  to: string,
  params: {
    guestName: string;
    propertyName: string;
    tenantName: string;
  },
): Promise<void> {
  if (!resend) {
    console.log('Resend not configured — skipping failure email to', to);
    return;
  }

  await resend.emails.send({
    from: `${params.tenantName} <noreply@${Deno.env.get('RESEND_DOMAIN') ?? 'localhost'}>`,
    to,
    subject: 'Payment Failed — Booking Not Confirmed',
    html: failureHtml(params),
  });
}

export async function sendBookingReminder(
  to: string,
  params: {
    guestName: string;
    propertyName: string;
    checkIn: string;
    checkOut: string;
    confirmationCode: string;
    tenantName: string;
  },
): Promise<void> {
  if (!resend) {
    console.log('Resend not configured — skipping reminder email to', to);
    return;
  }

  await resend.emails.send({
    from: `${params.tenantName} <noreply@${Deno.env.get('RESEND_DOMAIN') ?? 'localhost'}>`,
    to,
    subject: `Reminder: Upcoming Stay at ${params.propertyName}`,
    html: reminderHtml(params),
  });
}

function arrivalGuideHtml(params: {
  guestName: string;
  propertyName: string;
  unitName: string;
  checkIn: string;
  checkOut: string;
  confirmationCode: string;
  viewGuideUrl: string;
  tenantName: string;
}): string {
  return `
<!DOCTYPE html>
<html><body style="font-family:sans-serif;padding:24px">
  <h1>Your Arrival Guide</h1>
  <p>Hi ${params.guestName},</p>
  <p>Here is your arrival guide for <strong>${params.unitName}</strong> at ${params.propertyName}.</p>
  <table style="border-collapse:collapse">
    <tr><td style="padding:4px 12px 4px 0"><strong>Confirmation code:</strong></td><td>${params.confirmationCode}</td></tr>
    <tr><td style="padding:4px 12px 4px 0"><strong>Check-in:</strong></td><td>${params.checkIn}</td></tr>
    <tr><td style="padding:4px 12px 4px 0"><strong>Check-out:</strong></td><td>${params.checkOut}</td></tr>
  </table>
  <p style="margin-top:20px">
    <a href="${params.viewGuideUrl}" style="display:inline-block;padding:12px 24px;background-color:#2563eb;color:#ffffff;text-decoration:none;border-radius:6px;font-weight:bold">
      View Your Full Arrival Guide
    </a>
  </p>
  <p style="margin-top:12px;color:#666;font-size:14px">
    Your guide includes directions, check-in instructions, WiFi details, and other helpful information for your stay.
  </p>
  <hr />
  <p>Thank you for booking with ${params.tenantName}.</p>
</body></html>`;
}

export async function sendArrivalGuideEmail(
  to: string,
  params: {
    guestName: string;
    propertyName: string;
    unitName: string;
    checkIn: string;
    checkOut: string;
    confirmationCode: string;
    viewGuideUrl: string;
    tenantName: string;
  },
): Promise<void> {
  if (!resend) {
    console.log('Resend not configured — skipping arrival guide email to', to);
    return;
  }

  await resend.emails.send({
    from: `${params.tenantName} <noreply@${Deno.env.get('RESEND_DOMAIN') ?? 'localhost'}>`,
    to,
    subject: `Arrival Guide — ${params.unitName} at ${params.propertyName}`,
    html: arrivalGuideHtml(params),
  });
}
