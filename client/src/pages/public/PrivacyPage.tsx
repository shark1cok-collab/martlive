import privacyMarkdown from '../../content/legal/privacy.md?raw';
import { LegalPageLayout } from '../../components/legal/LegalPageLayout';

export function PrivacyPage() {
  return (
    <LegalPageLayout
      title="Privacy Policy"
      subtitle="How Kess Market Live collects, processes, protects, retains, and respects your personal data."
      lastUpdated="December 19, 2026"
      markdown={privacyMarkdown}
      currentPath="/privacy"
    />
  );
}
