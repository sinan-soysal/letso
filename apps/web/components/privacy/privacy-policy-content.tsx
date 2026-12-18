import { type ReactNode } from 'react';

import { platformName, supportEmail } from '@/lib/platform';

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section>
      <h2 className="mb-3 text-xl font-semibold text-gray-900">{title}</h2>
      <div className="space-y-3 leading-relaxed text-gray-700">{children}</div>
    </section>
  );
}

function SupportLink({ email }: { email: string }) {
  return (
    <a href={`mailto:${email}`} className="text-blue-600 underline">
      {email}
    </a>
  );
}

export function PrivacyPolicyContent() {
  const name = platformName();
  const email = supportEmail();

  return (
    <div className="mx-auto max-w-3xl px-4 py-12">
      <h1 className="mb-2 text-3xl font-bold text-gray-900">Privacy Policy</h1>
      <p className="mb-8 text-sm text-gray-500">Last updated: 26 June 2026</p>

      <div className="space-y-6">
        <Section title="1. Who we are">
          <p>
            This platform is operated by {name} on behalf of the property owner or manager
            (&ldquo;Host&rdquo;). The Host is the <strong>data controller</strong> for personal data
            collected through bookings &mdash; they decide why and how your data is processed.
            {name} acts as a <strong>data processor</strong>, processing data on the Host&rsquo;s
            instructions to provide the booking platform, payment processing, and communication
            services.
          </p>
          <p>
            If you have questions about how your data is handled, you may contact the Host directly
            {email && (
              <>
                {' '}
                or reach out to us at <SupportLink email={email} />
              </>
            )}
            .
          </p>
        </Section>

        <Section title="2. What personal data we collect">
          <p>When you make a booking, we collect the following information:</p>
          <ul className="list-disc pl-6">
            <li>First and last name</li>
            <li>Email address</li>
            <li>Phone number</li>
            <li>Number of guests</li>
            <li>Booking dates (check-in and check-out)</li>
            <li>Special requests (if provided)</li>
            <li>IP address (recorded when you grant or withdraw consent)</li>
          </ul>
          <p>
            <strong>Payment data.</strong> All payment transactions are processed by{' '}
            <a href="https://stripe.com/privacy" className="text-blue-600 underline">
              Stripe
            </a>
            . We do not collect, store, or process full credit or debit card numbers. Stripe may
            collect additional information as described in their own privacy policy.
          </p>
          <p>
            <strong>No cookies.</strong> This platform does not use cookies or similar tracking
            technologies. No analytics, advertising, or tracking scripts are loaded on this site.
          </p>
        </Section>

        <Section title="3. How we use your data">
          <p>Your personal data is used for the following purposes:</p>
          <ul className="list-disc pl-6">
            <li>
              To process and manage your booking (contract performance &mdash; GDPR Art. 6(1)(b))
            </li>
            <li>
              To communicate with you about your booking, including sending confirmation emails and
              updates (contract performance)
            </li>
            <li>To process payments through Stripe (contract performance)</li>
            <li>
              To maintain an audit trail of your consent (legal obligation &mdash; GDPR Art.
              6(1)(c))
            </li>
            <li>To comply with applicable legal and regulatory obligations (legal obligation)</li>
          </ul>
        </Section>

        <Section title="4. Legal basis for processing">
          <p>We process your personal data on the following legal bases:</p>
          <ul className="list-disc pl-6">
            <li>
              <strong>Contract performance (Art. 6(1)(b)):</strong> Processing is necessary to enter
              into and perform the booking agreement with you.
            </li>
            <li>
              <strong>Consent (Art. 6(1)(a)):</strong> You explicitly grant consent by ticking the
              consent checkbox when completing your booking. You may withdraw your consent at any
              time by contacting the Host or {name}.
            </li>
            <li>
              <strong>Legal obligation (Art. 6(1)(c)):</strong> Processing is necessary to comply
              with record-keeping and audit requirements under applicable law.
            </li>
          </ul>
        </Section>

        <Section title="5. Who we share your data with">
          <p>
            We share your data only with trusted third parties necessary to provide the service:
          </p>
          <ul className="list-disc pl-6">
            <li>
              <strong>The Host (property owner/manager):</strong> Your name, contact details,
              booking dates, and guest count are shared with the Host so they can prepare for your
              stay and communicate with you.
            </li>
            <li>
              <strong>Stripe:</strong> Payment information is sent directly to Stripe for
              processing. Stripe acts as an independent data controller for the payment data you
              provide. See{' '}
              <a href="https://stripe.com/privacy" className="text-blue-600 underline">
                Stripe&rsquo;s Privacy Policy
              </a>
              .
            </li>
            <li>
              <strong>Resend:</strong> Email address and booking details are shared with Resend for
              sending transactional emails (confirmations, reminders).
            </li>
            <li>
              <strong>Law enforcement:</strong> We may disclose data if required to do so by law or
              in response to valid legal requests by public authorities.
            </li>
          </ul>
          <p>We do not sell your personal data to third parties.</p>
        </Section>

        <Section title="6. Data retention">
          <p>We retain your personal data only as long as necessary for the purposes described:</p>
          <ul className="list-disc pl-6">
            <li>
              <strong>Booking and guest data:</strong> Retained for the duration of the business
              relationship and up to 3 years after your last booking, unless a longer retention
              period is required by law.
            </li>
            <li>
              <strong>Consent records:</strong> Retained for the duration of the guest profile or
              until a valid erasure request is received.
            </li>
            <li>
              <strong>Anonymised data:</strong> Data that has been irreversibly anonymised may be
              retained indefinitely for analytical purposes.
            </li>
          </ul>
        </Section>

        <Section title="7. Where your data is stored">
          <p>
            Your data is stored on servers provided by{' '}
            <a href="https://supabase.com/privacy" className="text-blue-600 underline">
              Supabase
            </a>{' '}
            in the European Union (Ireland region). Supabase acts as a data processor and complies
            with applicable data protection laws.
          </p>
          <p>
            Transient data (such as rate-limiting counters) is processed through{' '}
            <a href="https://upstash.com/privacy" className="text-blue-600 underline">
              Upstash
            </a>{' '}
            Redis and does not contain personal data.
          </p>
        </Section>

        <Section title="8. Your rights under GDPR">
          <p>
            If you are located in the European Economic Area (EEA), the United Kingdom, or
            Switzerland, you have the following rights under data protection law:
          </p>
          <ul className="list-disc pl-6">
            <li>
              <strong>Right of access (Art. 15):</strong> Request a copy of the personal data we
              hold about you. Hosts can export your data through the admin panel.
            </li>
            <li>
              <strong>Right to rectification (Art. 16):</strong> Request correction of inaccurate or
              incomplete data.
            </li>
            <li>
              <strong>Right to erasure (Art. 17):</strong> Request deletion of your personal data.
              Hosts can anonymise guest profiles through the admin panel, which irreversibly removes
              personal identifiers while preserving booking records for legal purposes.
            </li>
            <li>
              <strong>Right to restriction of processing (Art. 18):</strong> Request that we limit
              how your data is used.
            </li>
            <li>
              <strong>Right to data portability (Art. 20):</strong> Request a machine-readable copy
              of your data in a structured format.
            </li>
            <li>
              <strong>Right to object (Art. 21):</strong> Object to processing based on legitimate
              interests.
            </li>
            <li>
              <strong>Right to withdraw consent (Art. 7):</strong> Withdraw your consent at any
              time. Withdrawal does not affect the lawfulness of processing based on consent before
              its withdrawal.
            </li>
          </ul>
          <p>
            To exercise any of these rights, contact the Host
            {email && (
              <>
                {' '}
                or email us at <SupportLink email={email} />
              </>
            )}
            . We will respond within one month.
          </p>
          <p>
            You also have the right to lodge a complaint with your local data protection supervisory
            authority.
          </p>
        </Section>

        <Section title="9. Security">
          <p>
            We implement appropriate technical and organisational measures to protect your personal
            data, including:
          </p>
          <ul className="list-disc pl-6">
            <li>Encryption in transit (TLS 1.3) for all communications</li>
            <li>Encryption at rest for stored data</li>
            <li>Strict access controls and authentication for platform administrators</li>
            <li>Regular security reviews and dependency updates</li>
          </ul>
        </Section>

        <Section title="10. Changes to this policy">
          <p>
            We may update this Privacy Policy from time to time. Material changes will be
            communicated through the platform. We encourage you to review this policy periodically.
          </p>
        </Section>

        <Section title="11. Contact">
          <p>
            If you have any questions, concerns, or requests regarding this Privacy Policy or your
            personal data, please contact the Host
            {email && (
              <>
                {' '}
                or email us at <SupportLink email={email} />
              </>
            )}
            .
          </p>
        </Section>
      </div>
    </div>
  );
}
