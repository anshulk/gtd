import React, { useState } from 'react';
import {
  FileText,
  ArrowLeft,
  Copy,
  Check,
  Printer,
  ExternalLink,
  ShieldCheck,
  FileSpreadsheet,
  Scale,
  AlertTriangle,
  Mail,
  Globe,
  Shield,
} from 'lucide-react';
import { trackButtonClick } from '../services/analytics';

interface TermsOfServiceViewProps {
  onBack?: () => void;
  onOpenPrivacy?: () => void;
}

export const TermsOfServiceView: React.FC<TermsOfServiceViewProps> = ({
  onBack,
  onOpenPrivacy,
}) => {
  const [copiedLink, setCopiedLink] = useState(false);

  const copyUrl = () => {
    trackButtonClick('copy_terms_link', 'terms_of_service');
    const url = `${window.location.origin}${window.location.pathname}#terms`;
    navigator.clipboard.writeText(url).then(() => {
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2500);
    });
  };

  return (
    <div className="max-w-4xl mx-auto pb-16 px-2 sm:px-4">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 py-4 mb-6 border-b border-[#262626]">
        <div className="flex items-center gap-3">
          {onBack && (
            <button
              onClick={() => {
                trackButtonClick('terms_back_to_app', 'terms_of_service');
                onBack();
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#171512] border border-[#3E3426] text-xs font-semibold text-[#C5A47E] hover:bg-[#221D16] hover:text-[#DFCAAC] transition-all cursor-pointer shadow-xs"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Back to Cockpit</span>
            </button>
          )}
          <div>
            <div className="flex items-center gap-2">
              <span className="px-2 py-0.5 rounded-full text-[10px] font-mono font-semibold bg-[#2A2318] text-[#C5A47E] border border-[#593E22]">
                LEGAL &amp; TERMS
              </span>
              <span className="text-[11px] text-gray-500 font-mono">Effective: December 2026</span>
            </div>
            <h1 className="text-xl sm:text-2xl font-bold text-white font-serif tracking-tight mt-0.5">
              Terms of Service
            </h1>
          </div>
        </div>

        <div className="flex items-center gap-2 self-start sm:self-auto flex-wrap">
          <button
            onClick={copyUrl}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#141414] border border-[#262626] text-xs font-medium text-gray-300 hover:text-white hover:border-[#3F3F46] transition-colors cursor-pointer"
          >
            {copiedLink ? (
              <>
                <Check className="w-3.5 h-3.5 text-emerald-400" />
                <span className="text-emerald-400">Link Copied!</span>
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5 text-gray-400" />
                <span>Share Link</span>
              </>
            )}
          </button>

          <button
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#141414] border border-[#262626] text-xs font-medium text-gray-300 hover:text-white hover:border-[#3F3F46] transition-colors cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5 text-gray-400" />
            <span className="hidden sm:inline">Print / PDF</span>
          </button>

          <a
            href={`${import.meta.env.BASE_URL}terms.html`}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#171512] border border-[#C5A47E]/30 text-xs font-medium text-[#C5A47E] hover:border-[#C5A47E] transition-colors cursor-pointer"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Static HTML</span>
          </a>
        </div>
      </div>

      <div className="space-y-6 text-gray-300 leading-relaxed text-sm">
        <section className="bg-[#121212] border border-[#262626] rounded-xl p-5 sm:p-7">
          <div className="flex items-center gap-2.5 mb-3 pb-3 border-b border-[#262626]">
            <FileText className="w-4 h-4 text-[#C5A47E]" />
            <h2 className="text-base sm:text-lg font-bold text-white font-serif">1. Acceptance of Terms</h2>
          </div>
          <p>
            By accessing or using <strong>GTD App</strong> (&quot;the Service&quot;), you agree to be bound by these Terms of Service and our{' '}
            {onOpenPrivacy ? (
              <button
                type="button"
                onClick={onOpenPrivacy}
                className="text-[#C5A47E] underline hover:text-[#DFCAAC] cursor-pointer"
              >
                Privacy Policy
              </button>
            ) : (
              <a href={`${import.meta.env.BASE_URL}privacy.html`} className="text-[#C5A47E] underline">
                Privacy Policy
              </a>
            )}
            . If you do not agree, please discontinue use of the Service.
          </p>
        </section>

        <section className="bg-[#121212] border border-[#262626] rounded-xl p-5 sm:p-7">
          <div className="flex items-center gap-2.5 mb-3 pb-3 border-b border-[#262626]">
            <ShieldCheck className="w-4 h-4 text-emerald-400" />
            <h2 className="text-base sm:text-lg font-bold text-white font-serif">2. Description &amp; User Data Ownership</h2>
          </div>
          <p className="mb-3">
            GTD App is a local-first productivity application built around David Allen&apos;s <em>Getting Things Done (GTD)</em> workflow. You retain <strong>100% ownership and custody</strong> of your tasks, projects, horizons, and review notes.
          </p>
          <ul className="list-disc list-inside space-y-1.5 text-xs sm:text-sm text-gray-300">
            <li>Guest Mode stores records solely inside your web browser&apos;s local storage.</li>
            <li>You are responsible for backing up your data (using JSON/CSV exports or Google Sheets history).</li>
          </ul>
        </section>

        <section className="bg-[#14120F] border border-[#593E22] rounded-xl p-5 sm:p-7">
          <div className="flex items-center gap-2.5 mb-3 pb-3 border-b border-[#593E22]">
            <FileSpreadsheet className="w-4 h-4 text-[#C5A47E]" />
            <h2 className="text-base sm:text-lg font-bold text-white font-serif">3. Google Workspace &amp; Sheets Sync</h2>
          </div>
          <ul className="list-disc list-inside space-y-2 text-xs sm:text-sm text-gray-300">
            <li>Connecting your Google account grants per-file permission (<code className="text-[#C5A47E] bg-black/40 px-1 py-0.5 rounded font-mono text-xs">drive.file</code>) only to create, read, and update the specific GTD spreadsheets you create or select via Google Picker.</li>
            <li>Use of Google integrations is also governed by Google&apos;s Terms of Service and our Google API Limited Use commitments.</li>
            <li>
              You may revoke permissions anytime via your{' '}
              <a
                href="https://myaccount.google.com/permissions"
                target="_blank"
                rel="noopener noreferrer"
                className="text-[#C5A47E] underline hover:text-white"
              >
                Google Account Permissions
              </a>{' '}
              settings.
            </li>
          </ul>
        </section>

        <section className="bg-[#121212] border border-[#262626] rounded-xl p-5 sm:p-7">
          <div className="flex items-center gap-2.5 mb-3 pb-3 border-b border-[#262626]">
            <Scale className="w-4 h-4 text-[#C5A47E]" />
            <h2 className="text-base sm:text-lg font-bold text-white font-serif">4. Acceptable Use &amp; Open Source License</h2>
          </div>
          <p className="mb-3">
            You agree not to misuse the Service, attempt unauthorized access, or disrupt Google APIs. The source code is maintained at{' '}
            <a
              href="https://github.com/anshulk/gtd"
              target="_blank"
              rel="noopener noreferrer"
              className="text-[#C5A47E] underline hover:text-white"
            >
              github.com/anshulk/gtd
            </a>
            .
          </p>
          <p className="text-xs text-gray-400">
            Getting Things Done&reg; and GTD&reg; are registered trademarks of the David Allen Company. GTD App is an independent tool and is not officially affiliated with or endorsed by the David Allen Company.
          </p>
        </section>

        <section className="bg-[#121212] border border-[#262626] rounded-xl p-5 sm:p-7">
          <div className="flex items-center gap-2.5 mb-3 pb-3 border-b border-[#262626]">
            <AlertTriangle className="w-4 h-4 text-amber-400" />
            <h2 className="text-base sm:text-lg font-bold text-white font-serif">5. Disclaimer &amp; Limitation of Liability</h2>
          </div>
          <p className="mb-3">
            The Service is provided on an <strong>&quot;AS IS&quot; and &quot;AS AVAILABLE&quot;</strong> basis without warranties of any kind, express or implied.
          </p>
          <p className="text-xs sm:text-sm text-gray-300">
            To the maximum extent permitted by law, the developer and contributors are not liable for any indirect, incidental, consequential, or data-loss damages arising from use of the Service.
          </p>
        </section>

        <section className="bg-[#121212] border border-[#262626] rounded-xl p-5 sm:p-7">
          <div className="flex items-center gap-2.5 mb-3 pb-3 border-b border-[#262626]">
            <Mail className="w-4 h-4 text-[#C5A47E]" />
            <h2 className="text-base sm:text-lg font-bold text-white font-serif">6. Contact</h2>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <a
              href="mailto:anshulkushwaha1@gmail.com"
              className="p-3 bg-[#171717] border border-[#2E2E2E] rounded-lg text-xs text-[#C5A47E] hover:border-[#593E22] flex items-center gap-2"
            >
              <Mail className="w-4 h-4 shrink-0" />
              <span>anshulkushwaha1@gmail.com</span>
            </a>
            <a
              href="https://github.com/anshulk/gtd"
              target="_blank"
              rel="noopener noreferrer"
              className="p-3 bg-[#171717] border border-[#2E2E2E] rounded-lg text-xs text-[#C5A47E] hover:border-[#593E22] flex items-center gap-2"
            >
              <Globe className="w-4 h-4 shrink-0" />
              <span>github.com/anshulk/gtd</span>
            </a>
          </div>
          {onOpenPrivacy && (
            <div className="mt-4 pt-3 border-t border-[#262626]">
              <button
                type="button"
                onClick={onOpenPrivacy}
                className="text-xs text-gray-400 hover:text-[#C5A47E] inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Shield className="w-3.5 h-3.5 text-[#C5A47E]" />
                <span>View Privacy Policy</span>
              </button>
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
