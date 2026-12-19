import amlMarkdown from '../../content/legal/aml-policy.md?raw';
import { LegalPageLayout } from '../../components/legal/LegalPageLayout';

export function AmlPolicyPage() {
  return (
    <LegalPageLayout
      title="Anti-Money Laundering & KYC Policy"
      subtitle="Our framework for customer due diligence, sanctions screening, transaction monitoring, and regulatory reporting."
      lastUpdated="December 19, 2026"
      markdown={amlMarkdown}
      currentPath="/aml-policy"
    />
  );
}
