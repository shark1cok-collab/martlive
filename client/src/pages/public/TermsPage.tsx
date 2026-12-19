import termsMarkdown from '../../content/legal/terms.md?raw';
import { LegalPageLayout } from '../../components/legal/LegalPageLayout';

export function TermsPage() {
  return (
    <LegalPageLayout
      title="Terms of Service"
      subtitle="The contractual terms governing your access to and use of the Kess Market Live investment platform."
      lastUpdated="December 19, 2026"
      markdown={termsMarkdown}
      currentPath="/terms"
    />
  );
}
