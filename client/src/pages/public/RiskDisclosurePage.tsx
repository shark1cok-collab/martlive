import riskMarkdown from '../../content/legal/risk-disclosure.md?raw';
import { LegalPageLayout } from '../../components/legal/LegalPageLayout';

export function RiskDisclosurePage() {
  return (
    <LegalPageLayout
      title="Risk Disclosure Statement"
      subtitle="Key financial, liquidity, market, regulatory, and operational risks to evaluate before allocating capital."
      lastUpdated="December 19, 2026"
      markdown={riskMarkdown}
      currentPath="/risk-disclosure"
    />
  );
}
