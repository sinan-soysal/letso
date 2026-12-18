import { PrivacyPolicyContent } from '@/components/privacy/privacy-policy-content';

interface PrivacyPageProps {
  params: { domain: string };
}

export default function PrivacyPage(_props: PrivacyPageProps) {
  return (
    <main>
      <PrivacyPolicyContent />
    </main>
  );
}
