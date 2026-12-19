import React, { useMemo } from 'react';
import { Link } from 'react-router-dom';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { Calendar, FileText, ArrowLeft } from 'lucide-react';

interface TocItem {
  id: string;
  title: string;
}

function slugify(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, '')
    .trim()
    .replace(/\s+/g, '-');
}

function extractNodeText(node: React.ReactNode): string {
  if (typeof node === 'string' || typeof node === 'number') return String(node);
  if (Array.isArray(node)) return node.map(extractNodeText).join('');
  if (React.isValidElement(node) && node.props?.children) {
    return extractNodeText(node.props.children);
  }
  return '';
}

const OTHER_LEGAL = [
  { to: '/terms', label: 'Terms of Service' },
  { to: '/risk-disclosure', label: 'Risk Disclosure' },
  { to: '/privacy', label: 'Privacy Policy' },
  { to: '/aml-policy', label: 'AML & KYC Policy' },
];

export function LegalPageLayout({
  title,
  subtitle,
  lastUpdated,
  markdown,
  currentPath,
}: {
  title: string;
  subtitle: string;
  lastUpdated: string;
  markdown: string;
  currentPath: string;
}) {
  const toc = useMemo<TocItem[]>(() => {
    const items: TocItem[] = [];
    const lines = markdown.split(/\r?\n/);
    for (const line of lines) {
      const match = /^##\s+(.+)$/.exec(line.trim());
      if (match) {
        const heading = match[1].trim();
        items.push({ id: slugify(heading), title: heading });
      }
    }
    return items;
  }, [markdown]);

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-12 sm:py-16">
      {/* Header */}
      <div className="mb-10">
        <Link
          to="/"
          className="inline-flex items-center gap-2 text-xs font-medium text-emerald-300 hover:text-emerald-200 mb-5 transition-colors"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Home
        </Link>
        <div className="glass-panel p-7 sm:p-10 relative overflow-hidden">
          <div className="absolute -top-20 -right-20 h-60 w-60 rounded-full bg-emerald-500/10 blur-3xl pointer-events-none" />
          <div className="relative flex flex-col gap-4">
            <div className="flex flex-wrap items-center gap-3">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/15 border border-emerald-400/30 px-3 py-1 text-xs font-medium text-emerald-300">
                <FileText className="h-3.5 w-3.5" />
                Legal &amp; Compliance
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/[0.06] border border-white/10 px-3 py-1 text-xs text-slate-300">
                <Calendar className="h-3.5 w-3.5 text-cyan-300" />
                Last updated: {lastUpdated}
              </span>
            </div>
            <h1 className="font-display text-3xl sm:text-4xl font-bold text-white tracking-tight">
              {title}
            </h1>
            <p className="max-w-3xl text-sm sm:text-base text-slate-300 leading-relaxed">
              {subtitle}
            </p>
            <p className="text-xs text-amber-200/80 bg-amber-500/10 border border-amber-400/20 rounded-xl px-4 py-2.5 max-w-3xl">
              Draft template notice: Replace all bracketed placeholders (e.g.,{' '}
              <code className="font-mono text-amber-200">[COMPANY LEGAL NAME]</code>,{' '}
              <code className="font-mono text-amber-200">[JURISDICTION]</code>) and have qualified
              legal counsel review this document before live launch.
            </p>
          </div>
        </div>
      </div>

      {/* Main Content + Sticky TOC */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Table of Contents */}
        <aside className="lg:col-span-4 xl:col-span-3 lg:sticky lg:top-24 space-y-5">
          <div className="glass-panel p-5">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-300 mb-3">
              Table of Contents
            </h2>
            <nav className="space-y-1.5 max-h-[55vh] overflow-y-auto pr-1">
              {toc.map((item) => (
                <a
                  key={item.id}
                  href={`#${item.id}`}
                  className="block rounded-lg px-2.5 py-1.5 text-xs text-slate-400 hover:bg-white/[0.06] hover:text-emerald-300 transition-colors leading-snug"
                >
                  {item.title}
                </a>
              ))}
            </nav>
          </div>

          <div className="glass-panel p-5">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-300 mb-3">
              Related Policies
            </h3>
            <ul className="space-y-1.5">
              {OTHER_LEGAL.filter((l) => l.to !== currentPath).map((link) => (
                <li key={link.to}>
                  <Link
                    to={link.to}
                    className="block rounded-lg px-2.5 py-1.5 text-xs text-slate-300 hover:bg-emerald-500/10 hover:text-emerald-300 transition-colors"
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </aside>

        {/* Rendered Markdown Document */}
        <article className="lg:col-span-8 xl:col-span-9 glass-panel p-6 sm:p-10">
          <ReactMarkdown
            remarkPlugins={[remarkGfm]}
            components={{
              h2: ({ children }) => {
                const text = extractNodeText(children);
                const id = slugify(text);
                return (
                  <h2
                    id={id}
                    className="scroll-mt-24 font-display text-xl sm:text-2xl font-semibold text-white mt-10 first:mt-0 mb-4 pb-2 border-b border-white/10"
                  >
                    {children}
                  </h2>
                );
              },
              h3: ({ children }) => (
                <h3 className="font-display text-base sm:text-lg font-semibold text-emerald-300 mt-6 mb-2.5">
                  {children}
                </h3>
              ),
              p: ({ children }) => (
                <p className="text-sm sm:text-[15px] leading-7 text-slate-300 mb-4">{children}</p>
              ),
              ul: ({ children }) => (
                <ul className="list-disc pl-6 space-y-2 text-sm sm:text-[15px] text-slate-300 mb-4 marker:text-emerald-400">
                  {children}
                </ul>
              ),
              ol: ({ children }) => (
                <ol className="list-decimal pl-6 space-y-2 text-sm sm:text-[15px] text-slate-300 mb-4 marker:text-cyan-400">
                  {children}
                </ol>
              ),
              li: ({ children }) => <li className="leading-relaxed">{children}</li>,
              strong: ({ children }) => (
                <strong className="font-semibold text-white">{children}</strong>
              ),
              code: ({ children }) => (
                <code className="rounded bg-white/[0.08] px-1.5 py-0.5 text-xs font-mono text-emerald-300">
                  {children}
                </code>
              ),
              a: ({ href, children }) => {
                if (href && href.startsWith('/')) {
                  return (
                    <Link to={href} className="text-emerald-300 hover:underline font-medium">
                      {children}
                    </Link>
                  );
                }
                return (
                  <a
                    href={href}
                    target="_blank"
                    rel="noreferrer"
                    className="text-emerald-300 hover:underline font-medium"
                  >
                    {children}
                  </a>
                );
              },
            }}
          >
            {markdown}
          </ReactMarkdown>
        </article>
      </div>
    </div>
  );
}
