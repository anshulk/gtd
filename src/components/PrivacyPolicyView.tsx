import React, { useState, useEffect } from 'react';
import { 
  Shield, 
  ShieldCheck, 
  Lock, 
  Database, 
  FileSpreadsheet, 
  Cpu, 
  BarChart3, 
  Download, 
  Trash2, 
  ExternalLink, 
  ArrowLeft, 
  Copy, 
  Check, 
  Printer, 
  EyeOff, 
  Clock, 
  Key, 
  HelpCircle, 
  FileText, 
  Globe, 
  Mail,
  Search,
  CheckCircle2,
  HardDrive
} from 'lucide-react';
import { trackButtonClick } from '../services/analytics';

interface PrivacyPolicyViewProps {
  onBack?: () => void;
}

interface PolicySection {
  id: string;
  title: string;
  badge?: string;
  icon: React.ReactNode;
}

const SECTIONS: PolicySection[] = [
  { id: 'overview', title: '1. Overview & Data Philosophy', icon: <Shield className="w-4 h-4 text-[#C5A47E]" /> },
  { id: 'local-first', title: '2. Local-First Storage Architecture', icon: <Database className="w-4 h-4 text-[#C5A47E]" /> },
  { id: 'google-api', title: '3. Google OAuth & Sheets Integration', badge: 'Critical', icon: <FileSpreadsheet className="w-4 h-4 text-[#C5A47E]" /> },
  { id: 'limited-use', title: '4. Google API Limited Use Compliance', badge: 'Official', icon: <ShieldCheck className="w-4 h-4 text-emerald-400" /> },
  { id: 'ai-processing', title: '5. Artificial Intelligence & Gemini API', icon: <Cpu className="w-4 h-4 text-[#C5A47E]" /> },
  { id: 'analytics', title: '6. Analytics & Diagnostic Telemetry', icon: <BarChart3 className="w-4 h-4 text-[#C5A47E]" /> },
  { id: 'file-system', title: '7. Local File System & PWA Offline Sync', icon: <HardDrive className="w-4 h-4 text-[#C5A47E]" /> },
  { id: 'data-retention', title: '8. Data Retention, Export & Deletion Rights', icon: <Download className="w-4 h-4 text-[#C5A47E]" /> },
  { id: 'revocation', title: '9. How to Revoke Access & Disconnect', icon: <Key className="w-4 h-4 text-[#C5A47E]" /> },
  { id: 'security', title: '10. Information Security & Encryption', icon: <Lock className="w-4 h-4 text-[#C5A47E]" /> },
  { id: 'children', title: '11. Children\'s Privacy', icon: <EyeOff className="w-4 h-4 text-[#C5A47E]" /> },
  { id: 'updates', title: '12. Changes & Policy Versioning', icon: <Clock className="w-4 h-4 text-[#C5A47E]" /> },
  { id: 'contact', title: '13. Contact & Open Source Attribution', icon: <Mail className="w-4 h-4 text-[#C5A47E]" /> },
];

export const PrivacyPolicyView: React.FC<PrivacyPolicyViewProps> = ({ onBack }) => {
  const [copiedLink, setCopiedLink] = useState(false);
  const [activeSection, setActiveSection] = useState<string>('overview');
  const [searchQuery, setSearchQuery] = useState('');

  // Sync section based on scroll or hash
  useEffect(() => {
    const handleScroll = () => {
      const scrollPosition = window.scrollY + 200;
      for (const section of SECTIONS) {
        const el = document.getElementById(section.id);
        if (el) {
          const top = el.offsetTop;
          const height = el.offsetHeight;
          if (scrollPosition >= top && scrollPosition < top + height) {
            setActiveSection(section.id);
            break;
          }
        }
      }
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  const copyUrl = (sectionId?: string) => {
    trackButtonClick('copy_privacy_link', 'privacy_policy');
    const baseUrl = window.location.origin + window.location.pathname;
    const url = sectionId ? `${baseUrl}#${sectionId}` : `${baseUrl}#privacy`;
    navigator.clipboard.writeText(url).then(() => {
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2500);
    });
  };

  const handlePrint = () => {
    trackButtonClick('print_privacy_policy', 'privacy_policy');
    window.print();
  };

  const scrollToSection = (id: string) => {
    setActiveSection(id);
    const element = document.getElementById(id);
    if (element) {
      const yOffset = -90;
      const y = element.getBoundingClientRect().top + window.pageYOffset + yOffset;
      window.scrollTo({ top: y, behavior: 'smooth' });
    }
  };

  const filteredSections = SECTIONS.filter(s => 
    s.title.toLowerCase().includes(searchQuery.toLowerCase()) || 
    s.id.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="max-w-6xl mx-auto pb-16 px-2 sm:px-4">
      {/* Top Navigation & Action Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 py-4 mb-6 border-b border-[#262626]">
        <div className="flex items-center gap-3">
          {onBack && (
            <button
              onClick={() => {
                trackButtonClick('privacy_back_to_app', 'privacy_policy');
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
                LEGAL & COMPLIANCE
              </span>
              <span className="text-[11px] text-gray-500 font-mono">Effective: October 2026</span>
            </div>
            <h1 className="text-xl sm:text-2xl font-bold text-white font-serif tracking-tight mt-0.5">
              Public Privacy Policy
            </h1>
          </div>
        </div>

        {/* Action Controls */}
        <div className="flex items-center gap-2 self-start sm:self-auto flex-wrap">
          <button
            onClick={() => copyUrl()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#141414] border border-[#262626] text-xs font-medium text-gray-300 hover:text-white hover:border-[#3F3F46] transition-colors cursor-pointer"
            title="Copy Public Link to Privacy Policy"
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
            onClick={handlePrint}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#141414] border border-[#262626] text-xs font-medium text-gray-300 hover:text-white hover:border-[#3F3F46] transition-colors cursor-pointer"
            title="Print or Save as PDF"
          >
            <Printer className="w-3.5 h-3.5 text-gray-400" />
            <span className="hidden sm:inline">Print / PDF</span>
          </button>

          <a
            href={`${import.meta.env.BASE_URL}privacy.html`}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#171512] border border-[#C5A47E]/30 text-xs font-medium text-[#C5A47E] hover:border-[#C5A47E] transition-colors cursor-pointer"
            title="Open Raw Standalone HTML Document"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Static HTML</span>
          </a>
        </div>
      </div>

      {/* Highlights Banner Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 mb-8">
        <div className="bg-[#121212] border border-[#262626] rounded-xl p-3.5 flex flex-col justify-between">
          <div className="flex items-center gap-2 mb-1.5">
            <div className="w-7 h-7 rounded-lg bg-[#2A2318] border border-[#593E22] flex items-center justify-center shrink-0">
              <Database className="w-3.5 h-3.5 text-[#C5A47E]" />
            </div>
            <span className="text-xs font-bold text-white">Local-First Privacy</span>
          </div>
          <p className="text-[11px] text-gray-400 leading-relaxed">
            All your tasks, horizons, and review notes live directly in your browser on your device by default.
          </p>
        </div>

        <div className="bg-[#121212] border border-[#262626] rounded-xl p-3.5 flex flex-col justify-between">
          <div className="flex items-center gap-2 mb-1.5">
            <div className="w-7 h-7 rounded-lg bg-emerald-950/60 border border-emerald-800/60 flex items-center justify-center shrink-0">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
            </div>
            <span className="text-xs font-bold text-white">Zero Data Selling</span>
          </div>
          <p className="text-[11px] text-gray-400 leading-relaxed">
            We never sell, rent, monetize, or broker your personal productivity data or task lists to advertisers.
          </p>
        </div>

        <div className="bg-[#121212] border border-[#262626] rounded-xl p-3.5 flex flex-col justify-between">
          <div className="flex items-center gap-2 mb-1.5">
            <div className="w-7 h-7 rounded-lg bg-blue-950/60 border border-blue-800/60 flex items-center justify-center shrink-0">
              <FileSpreadsheet className="w-3.5 h-3.5 text-blue-400" />
            </div>
            <span className="text-xs font-bold text-white">Google Limited Use</span>
          </div>
          <p className="text-[11px] text-gray-400 leading-relaxed">
            Strict adherence to the Google API User Data Policy. Google data is only used for your private Sheets sync.
          </p>
        </div>

        <div className="bg-[#121212] border border-[#262626] rounded-xl p-3.5 flex flex-col justify-between">
          <div className="flex items-center gap-2 mb-1.5">
            <div className="w-7 h-7 rounded-lg bg-amber-950/60 border border-amber-800/60 flex items-center justify-center shrink-0">
              <Download className="w-3.5 h-3.5 text-amber-400" />
            </div>
            <span className="text-xs font-bold text-white">Full User Control</span>
          </div>
          <p className="text-[11px] text-gray-400 leading-relaxed">
            Export all data as JSON or CSV anytime. Erase, reset, or disconnect Google sync with a single click.
          </p>
        </div>
      </div>

      {/* Main Layout: Sidebar Table of Contents + Policy Content */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        
        {/* Table of Contents Sticky Sidebar */}
        <div className="lg:col-span-4 sticky top-20 hidden lg:block bg-[#121212] border border-[#262626] rounded-xl p-4 shadow-xl">
          <div className="flex items-center justify-between mb-3 pb-2 border-b border-[#262626]">
            <span className="text-xs font-bold text-white uppercase tracking-wider font-mono">
              Table of Contents
            </span>
            <span className="text-[10px] text-gray-500 font-mono">{SECTIONS.length} Sections</span>
          </div>

          {/* Quick Filter */}
          <div className="relative mb-3">
            <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-gray-500" />
            <input
              type="text"
              placeholder="Search sections..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-8 pr-3 py-1.5 bg-[#181818] border border-[#2B2B2B] rounded-lg text-xs text-gray-200 placeholder-gray-500 focus:outline-none focus:border-[#C5A47E]"
            />
          </div>

          <nav className="space-y-1 max-h-[calc(100vh-280px)] overflow-y-auto no-scrollbar pr-1">
            {filteredSections.map((section) => {
              const isCurrent = activeSection === section.id;
              return (
                <button
                  key={section.id}
                  onClick={() => scrollToSection(section.id)}
                  className={`w-full text-left px-2.5 py-2 rounded-lg text-xs font-medium transition-all flex items-center justify-between cursor-pointer ${
                    isCurrent 
                      ? 'bg-[#1F1B14] text-[#C5A47E] border border-[#593E22]' 
                      : 'text-gray-400 hover:text-gray-200 hover:bg-[#1A1A1A]'
                  }`}
                >
                  <div className="flex items-center gap-2 truncate">
                    {section.icon}
                    <span className="truncate">{section.title}</span>
                  </div>
                  {section.badge && (
                    <span className={`text-[9px] px-1.5 py-0.2 rounded font-mono shrink-0 ml-1.5 ${
                      section.badge === 'Critical' 
                        ? 'bg-amber-950 text-amber-300 border border-amber-800' 
                        : 'bg-emerald-950 text-emerald-300 border border-emerald-800'
                    }`}>
                      {section.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          <div className="mt-4 pt-3 border-t border-[#262626] text-[11px] text-gray-500 flex items-center justify-between">
            <span>GTD App v2.4</span>
            <a 
              href="mailto:anshulkushwaha1@gmail.com" 
              className="text-[#C5A47E] hover:underline flex items-center gap-1"
            >
              <Mail className="w-3 h-3" />
              <span>Contact Support</span>
            </a>
          </div>
        </div>

        {/* Policy Body */}
        <div className="lg:col-span-8 space-y-8 text-gray-300 leading-relaxed text-sm">
          
          {/* Section 1 */}
          <section id="overview" className="bg-[#121212] border border-[#262626] rounded-xl p-5 sm:p-7 scroll-mt-24">
            <div className="flex items-center justify-between gap-3 mb-3 border-b border-[#262626] pb-3">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-[#2A2318] border border-[#593E22] flex items-center justify-center">
                  <Shield className="w-4 h-4 text-[#C5A47E]" />
                </div>
                <h2 className="text-base sm:text-lg font-bold text-white font-serif">
                  1. Overview & Data Philosophy
                </h2>
              </div>
              <button 
                onClick={() => copyUrl('overview')} 
                title="Copy link to this section"
                className="text-gray-500 hover:text-[#C5A47E] p-1 cursor-pointer transition-colors"
              >
                <Copy className="w-3.5 h-3.5" />
              </button>
            </div>
            
            <p className="mb-3">
              Welcome to <strong>Remix GTD App</strong> (&quot;GTD App&quot;, &quot;we&quot;, &quot;our&quot;, or &quot;the Service&quot;), an open-web productivity application implementing David Allen&apos;s celebrated <em>Getting Things Done (GTD)</em> methodology across Horizons of Focus (Ground Actions to 50,000 ft Purpose), active projects, contextual next actions, and weekly review loops.
            </p>
            <p className="mb-3">
              We believe your personal tasks, strategic life goals, and reflective thoughts are fundamentally private and sovereign. Our core architectural tenet is <strong>Local-First Sovereignty</strong>: you retain 100% ownership and custody of your records at all times.
            </p>
            <div className="p-3 bg-[#171512] border border-[#593E22] rounded-lg text-xs text-[#E6DAC8] space-y-1">
              <p className="font-semibold text-white">Our Commitments to You:</p>
              <ul className="list-disc list-inside space-y-1 text-gray-300">
                <li>We do not sell, rent, monetize, or distribute your personal productivity data to brokers or advertisers.</li>
                <li>We do not display third-party behavioral advertisements or programmatic ad networks.</li>
                <li>Your task records are stored on your device and are only transmitted to third parties (such as your personal Google Drive) when you explicitly authorize cloud synchronization.</li>
              </ul>
            </div>
          </section>

          {/* Section 2 */}
          <section id="local-first" className="bg-[#121212] border border-[#262626] rounded-xl p-5 sm:p-7 scroll-mt-24">
            <div className="flex items-center justify-between gap-3 mb-3 border-b border-[#262626] pb-3">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-[#2A2318] border border-[#593E22] flex items-center justify-center">
                  <Database className="w-4 h-4 text-[#C5A47E]" />
                </div>
                <h2 className="text-base sm:text-lg font-bold text-white font-serif">
                  2. Local-First Storage Architecture
                </h2>
              </div>
              <button 
                onClick={() => copyUrl('local-first')} 
                title="Copy link to this section"
                className="text-gray-500 hover:text-[#C5A47E] p-1 cursor-pointer transition-colors"
              >
                <Copy className="w-3.5 h-3.5" />
              </button>
            </div>

            <p className="mb-3">
              When you use the GTD App without signing in, or in &quot;Guest Mode&quot;, all data is stored exclusively in your web browser&apos;s client-side storage subsystems:
            </p>
            <ul className="list-disc list-inside space-y-2 mb-4 text-xs sm:text-sm text-gray-300 pl-1">
              <li>
                <strong className="text-white">Web Storage (localStorage):</strong> Holds your active GTD tasks, horizons hierarchy, project definitions, completed weekly reviews, and UI preferences. Storage keys are partitioned under namespaced keys (e.g., <code className="text-[#C5A47E] bg-black/40 px-1 py-0.5 rounded font-mono text-xs">gtd_hub_state_v2_*</code>).
              </li>
              <li>
                <strong className="text-white">Service Worker Cache:</strong> Caches application shell assets, fonts, icons, and scripts so the application operates seamlessly with zero internet connectivity.
              </li>
              <li>
                <strong className="text-white">Session Storage:</strong> Holds temporary UI states, such as active filter states and ephemeral wizard progress during a Weekly Review.
              </li>
            </ul>
            <p className="text-xs text-gray-400">
              Because this data lives solely on your physical device, clearing your browser cache or site data will erase local data unless you have connected Google Sheets cloud sync or created an offline JSON/CSV backup.
            </p>
          </section>

          {/* Section 3 */}
          <section id="google-api" className="bg-[#121212] border border-[#262626] rounded-xl p-5 sm:p-7 scroll-mt-24">
            <div className="flex items-center justify-between gap-3 mb-3 border-b border-[#262626] pb-3">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-blue-950/60 border border-blue-800/60 flex items-center justify-center">
                  <FileSpreadsheet className="w-4 h-4 text-blue-400" />
                </div>
                <div>
                  <h2 className="text-base sm:text-lg font-bold text-white font-serif">
                    3. Google OAuth & Sheets Synchronization
                  </h2>
                  <span className="text-[11px] text-blue-300 font-mono">Google Identity Services (GIS) & REST APIs</span>
                </div>
              </div>
              <button 
                onClick={() => copyUrl('google-api')} 
                title="Copy link to this section"
                className="text-gray-500 hover:text-[#C5A47E] p-1 cursor-pointer transition-colors"
              >
                <Copy className="w-3.5 h-3.5" />
              </button>
            </div>

            <p className="mb-3">
              GTD App provides an optional cloud sync feature that connects to your personal Google account. We utilize Google&apos;s client-side OAuth 2.0 token flow (Google Identity Services). We never store your Google password or have access to any Google services outside the strictly declared scopes below:
            </p>

            <div className="space-y-3 mb-4">
              <div className="bg-[#171717] border border-[#2E2E2E] p-3 rounded-lg">
                <div className="flex items-center justify-between mb-1">
                  <span className="text-xs font-mono font-bold text-emerald-400">
                    https://www.googleapis.com/auth/spreadsheets
                  </span>
                  <span className="text-[10px] bg-emerald-950 border border-emerald-800 text-emerald-300 px-1.5 py-0.2 rounded font-mono">
                    Google Sheets API v4
                  </span>
                </div>
                <p className="text-xs text-gray-300">
                  <strong>Purpose:</strong> Allows the app to read, create, and update spreadsheet rows containing your GTD Actions, Projects, Horizons, and Weekly Reviews inside your chosen Google Sheet document.
                </p>
              </div>

              <div className="bg-[#171717] border border-[#2E2E2E] p-3 rounded-lg">
                <div className="flex items-center justify-between mb-1">
                  <span className="text-xs font-mono font-bold text-emerald-400">
                    https://www.googleapis.com/auth/drive.file
                  </span>
                  <span className="text-[10px] bg-emerald-950 border border-emerald-800 text-emerald-300 px-1.5 py-0.2 rounded font-mono">
                    Google Drive API v3
                  </span>
                </div>
                <p className="text-xs text-gray-300">
                  <strong>Purpose:</strong> Restricted to <em>only</em> files created by or explicitly opened with the GTD App. The app <strong>cannot</strong> read or inspect any other documents, photos, or files in your Google Drive.
                </p>
              </div>

              <div className="bg-[#171717] border border-[#2E2E2E] p-3 rounded-lg">
                <div className="flex items-center justify-between mb-1">
                  <span className="text-xs font-mono font-bold text-gray-300">
                    https://www.googleapis.com/auth/userinfo.profile & userinfo.email
                  </span>
                  <span className="text-[10px] bg-gray-800 border border-gray-700 text-gray-300 px-1.5 py-0.2 rounded font-mono">
                    Identity
                  </span>
                </div>
                <p className="text-xs text-gray-300">
                  <strong>Purpose:</strong> Displays your name and avatar in the navigation bar to confirm your active session and safely partitions your local storage data when switching accounts.
                </p>
              </div>
            </div>

            <p className="text-xs text-gray-400">
              Tokens are stored client-side in your browser during active sessions and are transmitted directly to Google&apos;s API endpoints over encrypted HTTPS connections. No intermediary proprietary database stores your access tokens.
            </p>
          </section>

          {/* Section 4 */}
          <section id="limited-use" className="bg-[#14120F] border border-[#593E22] rounded-xl p-5 sm:p-7 scroll-mt-24">
            <div className="flex items-center justify-between gap-3 mb-3 border-b border-[#593E22] pb-3">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-[#2A2318] border border-[#593E22] flex items-center justify-center">
                  <ShieldCheck className="w-4 h-4 text-emerald-400" />
                </div>
                <div>
                  <h2 className="text-base sm:text-lg font-bold text-white font-serif">
                    4. Google API User Data Policy & Limited Use Disclosure
                  </h2>
                  <span className="text-[11px] text-amber-300 font-mono">Mandatory Google Developer Disclosure</span>
                </div>
              </div>
              <button 
                onClick={() => copyUrl('limited-use')} 
                title="Copy link to this section"
                className="text-gray-500 hover:text-[#C5A47E] p-1 cursor-pointer transition-colors"
              >
                <Copy className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="p-4 bg-black/40 border border-[#593E22]/60 rounded-lg mb-4 text-xs sm:text-sm text-gray-200 space-y-2">
              <p className="font-semibold text-[#DFCAAC]">
                Google API Services User Data Policy Compliance Statement:
              </p>
              <p className="italic leading-relaxed">
                &quot;Remix GTD App&apos;s use and transfer to any other app of information received from Google APIs will adhere to the <a href="https://developers.google.com/terms/api-services-user-data-policy" target="_blank" rel="noopener noreferrer" className="text-[#C5A47E] underline hover:text-white inline-flex items-center gap-1">Google API Services User Data Policy <ExternalLink className="w-3 h-3 inline" /></a>, including the Limited Use requirements.&quot;
              </p>
            </div>

            <p className="mb-3 text-xs sm:text-sm">
              In accordance with Google&apos;s Limited Use specifications:
            </p>
            <ul className="list-disc list-inside space-y-2 text-xs sm:text-sm text-gray-300 pl-1">
              <li>
                We only use access to Google user data to provide or improve user-facing features that are prominent in the GTD App user interface (specifically, synchronizing GTD task tables with user spreadsheets).
              </li>
              <li>
                We do not transfer Google user data to third parties unless necessary to provide or improve user-facing features that are prominent in the GTD App interface, comply with applicable laws, or as part of a merger/acquisition with prior notice.
              </li>
              <li>
                We do <strong>not</strong> use or transfer Google user data to serve ads, including personalized, re-targeted, or interest-based advertising.
              </li>
              <li>
                We do <strong>not</strong> allow humans to read user data unless we have obtained your affirmative agreement for specific messages (e.g. debugging customer support requests), it is necessary for security purposes (such as investigating abuse), or to comply with applicable law.
              </li>
              <li>
                We do <strong>not</strong> use Google user data to train, fine-tune, or retrain generalized artificial intelligence (AI) or machine learning (ML) models.
              </li>
            </ul>
          </section>

          {/* Section 5 */}
          <section id="ai-processing" className="bg-[#121212] border border-[#262626] rounded-xl p-5 sm:p-7 scroll-mt-24">
            <div className="flex items-center justify-between gap-3 mb-3 border-b border-[#262626] pb-3">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-[#2A2318] border border-[#593E22] flex items-center justify-center">
                  <Cpu className="w-4 h-4 text-[#C5A47E]" />
                </div>
                <h2 className="text-base sm:text-lg font-bold text-white font-serif">
                  5. Artificial Intelligence & Gemini API Processing
                </h2>
              </div>
              <button 
                onClick={() => copyUrl('ai-processing')} 
                title="Copy link to this section"
                className="text-gray-500 hover:text-[#C5A47E] p-1 cursor-pointer transition-colors"
              >
                <Copy className="w-3.5 h-3.5" />
              </button>
            </div>

            <p className="mb-3">
              The GTD App includes optional assistive features, such as Mind Sweep trigger parsing, next action clarification assistance, and horizon alignment coaching, powered by Google&apos;s Gemini API (<code className="text-[#C5A47E] bg-black/40 px-1 py-0.5 rounded font-mono text-xs">@google/genai</code>).
            </p>
            <ul className="list-disc list-inside space-y-2 text-xs sm:text-sm text-gray-300 pl-1 mb-3">
              <li>
                <strong>On-Demand Execution:</strong> AI features are triggered only when you explicitly invoke an AI action (e.g., clicking &quot;Clarify with AI&quot; or &quot;Generate Mind Sweep Triggers&quot;).
              </li>
              <li>
                <strong>Ephemeral Context:</strong> Only the relevant task description or clarification prompt is transmitted to the Gemini API endpoint. Your overall spreadsheet or entire task database is never uploaded as background context.
              </li>
              <li>
                <strong>No Public Model Training:</strong> API requests made through our Google AI Studio integration are subject to Google Cloud enterprise data privacy terms; your personal GTD prompts are not used to train or adjust foundation models.
              </li>
            </ul>
          </section>

          {/* Section 6 */}
          <section id="analytics" className="bg-[#121212] border border-[#262626] rounded-xl p-5 sm:p-7 scroll-mt-24">
            <div className="flex items-center justify-between gap-3 mb-3 border-b border-[#262626] pb-3">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-[#2A2318] border border-[#593E22] flex items-center justify-center">
                  <BarChart3 className="w-4 h-4 text-[#C5A47E]" />
                </div>
                <h2 className="text-base sm:text-lg font-bold text-white font-serif">
                  6. Analytics & Diagnostic Telemetry
                </h2>
              </div>
              <button 
                onClick={() => copyUrl('analytics')} 
                title="Copy link to this section"
                className="text-gray-500 hover:text-[#C5A47E] p-1 cursor-pointer transition-colors"
              >
                <Copy className="w-3.5 h-3.5" />
              </button>
            </div>

            <p className="mb-3">
              To monitor application reliability, measure feature adoption, and optimize mobile responsiveness, we collect aggregated diagnostic data using <strong>Google Analytics 4</strong> (Measurement ID: <code className="text-gray-300 font-mono text-xs bg-black/40 px-1 py-0.5 rounded">G-N83X3X58XZ</code> via <code className="text-gray-300 font-mono text-xs bg-black/40 px-1 py-0.5 rounded">gtag.js</code>).
            </p>
            <div className="bg-[#171717] border border-[#2A2A2A] rounded-lg p-3 text-xs text-gray-300 mb-3 space-y-1.5">
              <p className="font-semibold text-white">What is tracked:</p>
              <ul className="list-disc list-inside space-y-1">
                <li>View transitions (e.g., navigating from Cockpit to Horizons or Weekly Review)</li>
                <li>Aggregated feature counts (e.g., number of active projects, without titles or private text)</li>
                <li>Button interactions and modal openings (e.g., Quick Capture modal open)</li>
                <li>Anonymized technical metrics (browser type, operating system, screen dimensions, error counts)</li>
              </ul>
            </div>
            <p className="text-xs text-gray-400">
              <strong>Opt-Out Options:</strong> You can block Google Analytics tracking by enabling Do Not Track (DNT) or Global Privacy Control (GPC) in your browser settings, or by utilizing standard content blockers such as uBlock Origin. Blocking analytics does not degrade or limit any productivity features in GTD App.
            </p>
          </section>

          {/* Section 7 */}
          <section id="file-system" className="bg-[#121212] border border-[#262626] rounded-xl p-5 sm:p-7 scroll-mt-24">
            <div className="flex items-center justify-between gap-3 mb-3 border-b border-[#262626] pb-3">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-[#2A2318] border border-[#593E22] flex items-center justify-center">
                  <HardDrive className="w-4 h-4 text-[#C5A47E]" />
                </div>
                <h2 className="text-base sm:text-lg font-bold text-white font-serif">
                  7. Local File System & PWA Offline Sync
                </h2>
              </div>
              <button 
                onClick={() => copyUrl('file-system')} 
                title="Copy link to this section"
                className="text-gray-500 hover:text-[#C5A47E] p-1 cursor-pointer transition-colors"
              >
                <Copy className="w-3.5 h-3.5" />
              </button>
            </div>

            <p className="mb-3">
              In addition to Google Sheets sync, GTD App provides local file integration:
            </p>
            <ul className="list-disc list-inside space-y-2 text-xs sm:text-sm text-gray-300 pl-1 mb-3">
              <li>
                <strong>File System Access API:</strong> Supported on modern Chromium browsers, allowing you to link an offline JSON file on your computer hard drive. File handles are held exclusively in your local browser sandbox.
              </li>
              <li>
                <strong>Progressive Web App (PWA):</strong> Registered via a Service Worker (<code className="text-gray-300 font-mono text-xs bg-black/40 px-1 py-0.5 rounded">/sw.js</code>). The service worker caches static assets locally so you can launch and use the app completely offline without an internet connection.
              </li>
            </ul>
          </section>

          {/* Section 8 */}
          <section id="data-retention" className="bg-[#121212] border border-[#262626] rounded-xl p-5 sm:p-7 scroll-mt-24">
            <div className="flex items-center justify-between gap-3 mb-3 border-b border-[#262626] pb-3">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-[#2A2318] border border-[#593E22] flex items-center justify-center">
                  <Download className="w-4 h-4 text-[#C5A47E]" />
                </div>
                <h2 className="text-base sm:text-lg font-bold text-white font-serif">
                  8. Data Retention, Export & Erasure Rights
                </h2>
              </div>
              <button 
                onClick={() => copyUrl('data-retention')} 
                title="Copy link to this section"
                className="text-gray-500 hover:text-[#C5A47E] p-1 cursor-pointer transition-colors"
              >
                <Copy className="w-3.5 h-3.5" />
              </button>
            </div>

            <p className="mb-3">
              In compliance with international data privacy regulations (including GDPR, CCPA, and CalOPPA), you enjoy complete sovereignty over your records:
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-4">
              <div className="p-3 bg-[#171717] border border-[#2A2A2A] rounded-lg">
                <div className="flex items-center gap-2 text-emerald-400 font-semibold text-xs mb-1">
                  <Download className="w-3.5 h-3.5" />
                  <span>Portability & Export</span>
                </div>
                <p className="text-xs text-gray-300">
                  Export your entire database at any time in open, structured formats: JSON backup or CSV tables (Actions, Projects, Horizons, or All-in-One).
                </p>
              </div>

              <div className="p-3 bg-[#171717] border border-[#2A2A2A] rounded-lg">
                <div className="flex items-center gap-2 text-rose-400 font-semibold text-xs mb-1">
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Right to Erasure</span>
                </div>
                <p className="text-xs text-gray-300">
                  Click &quot;Reset to Sample Template&quot; or clear your browser data to instantly purge local storage records from your device.
                </p>
              </div>
            </div>
          </section>

          {/* Section 9 */}
          <section id="revocation" className="bg-[#121212] border border-[#262626] rounded-xl p-5 sm:p-7 scroll-mt-24">
            <div className="flex items-center justify-between gap-3 mb-3 border-b border-[#262626] pb-3">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-[#2A2318] border border-[#593E22] flex items-center justify-center">
                  <Key className="w-4 h-4 text-[#C5A47E]" />
                </div>
                <h2 className="text-base sm:text-lg font-bold text-white font-serif">
                  9. How to Revoke Access & Disconnect
                </h2>
              </div>
              <button 
                onClick={() => copyUrl('revocation')} 
                title="Copy link to this section"
                className="text-gray-500 hover:text-[#C5A47E] p-1 cursor-pointer transition-colors"
              >
                <Copy className="w-3.5 h-3.5" />
              </button>
            </div>

            <p className="mb-3">
              You can disconnect Google Sheets integration and revoke permissions at any time:
            </p>
            <ol className="list-decimal list-inside space-y-2 text-xs sm:text-sm text-gray-300 pl-1 mb-4">
              <li>
                <strong>In-App Sign Out:</strong> Click your profile avatar in the upper right header, select &quot;Sign Out / Switch User&quot;. This immediately destroys the active OAuth token from your browser session.
              </li>
              <li>
                <strong>Google Account Permissions Portal:</strong> You can completely revoke authorization for GTD App directly via your Google Account security center at any time:
              </li>
            </ol>
            <div className="p-3 bg-[#171512] border border-[#3E3426] rounded-lg flex items-center justify-between gap-3">
              <span className="text-xs text-gray-300">Manage third-party apps connected to your Google Account:</span>
              <a 
                href="https://myaccount.google.com/permissions" 
                target="_blank" 
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#C5A47E] text-black rounded-lg text-xs font-bold hover:bg-[#b8946e] transition-colors shrink-0 cursor-pointer"
              >
                <span>Google Permissions Portal</span>
                <ExternalLink className="w-3 h-3" />
              </a>
            </div>
          </section>

          {/* Section 10 */}
          <section id="security" className="bg-[#121212] border border-[#262626] rounded-xl p-5 sm:p-7 scroll-mt-24">
            <div className="flex items-center justify-between gap-3 mb-3 border-b border-[#262626] pb-3">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-[#2A2318] border border-[#593E22] flex items-center justify-center">
                  <Lock className="w-4 h-4 text-[#C5A47E]" />
                </div>
                <h2 className="text-base sm:text-lg font-bold text-white font-serif">
                  10. Information Security & Encryption
                </h2>
              </div>
              <button 
                onClick={() => copyUrl('security')} 
                title="Copy link to this section"
                className="text-gray-500 hover:text-[#C5A47E] p-1 cursor-pointer transition-colors"
              >
                <Copy className="w-3.5 h-3.5" />
              </button>
            </div>

            <p className="mb-3">
              We employ strict industry-standard technical measures to safeguard your information:
            </p>
            <ul className="list-disc list-inside space-y-2 text-xs sm:text-sm text-gray-300 pl-1">
              <li>
                <strong>Transport Layer Security (TLS/HTTPS):</strong> All communications between your browser, the application hosting infrastructure, and Google APIs are encrypted using modern TLS (HTTPS) protocols.
              </li>
              <li>
                <strong>Same-Origin & CSP Protections:</strong> Local storage partitions are isolated under the browser&apos;s Same-Origin Policy.
              </li>
              <li>
                <strong>Zero Password Storage:</strong> Authentication is handled strictly through Google&apos;s OAuth 2.0 Identity Services. The app never receives, handles, or stores your Google password.
              </li>
            </ul>
          </section>

          {/* Section 11 */}
          <section id="children" className="bg-[#121212] border border-[#262626] rounded-xl p-5 sm:p-7 scroll-mt-24">
            <div className="flex items-center justify-between gap-3 mb-3 border-b border-[#262626] pb-3">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-[#2A2318] border border-[#593E22] flex items-center justify-center">
                  <EyeOff className="w-4 h-4 text-[#C5A47E]" />
                </div>
                <h2 className="text-base sm:text-lg font-bold text-white font-serif">
                  11. Children&apos;s Privacy
                </h2>
              </div>
              <button 
                onClick={() => copyUrl('children')} 
                title="Copy link to this section"
                className="text-gray-500 hover:text-[#C5A47E] p-1 cursor-pointer transition-colors"
              >
                <Copy className="w-3.5 h-3.5" />
              </button>
            </div>

            <p className="text-xs sm:text-sm text-gray-300">
              The GTD App is a general audience productivity tool and is not intended for or directed towards children under the age of 13 (or under 16 in the European Economic Area). We do not knowingly collect or solicit personal information from children. If we become aware that personal information from a child has been collected, we will take immediate steps to delete that data.
            </p>
          </section>

          {/* Section 12 */}
          <section id="updates" className="bg-[#121212] border border-[#262626] rounded-xl p-5 sm:p-7 scroll-mt-24">
            <div className="flex items-center justify-between gap-3 mb-3 border-b border-[#262626] pb-3">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-[#2A2318] border border-[#593E22] flex items-center justify-center">
                  <Clock className="w-4 h-4 text-[#C5A47E]" />
                </div>
                <h2 className="text-base sm:text-lg font-bold text-white font-serif">
                  12. Changes & Policy Versioning
                </h2>
              </div>
              <button 
                onClick={() => copyUrl('updates')} 
                title="Copy link to this section"
                className="text-gray-500 hover:text-[#C5A47E] p-1 cursor-pointer transition-colors"
              >
                <Copy className="w-3.5 h-3.5" />
              </button>
            </div>

            <p className="text-xs sm:text-sm text-gray-300 mb-2">
              We may revise this Privacy Policy periodically to reflect new features, updated legal mandates, or modifications to Google API policies. Material modifications will be reflected with an updated effective date at the top of this document. Continued use of the application after changes constitute acceptance of the updated policy.
            </p>
            <div className="p-3 bg-[#181818] rounded-lg text-xs font-mono text-gray-400 space-y-1">
              <div>Version 2.4 — October 2026: Clarified Google API Limited Use and AI prompt isolation disclosures.</div>
              <div>Version 2.0 — January 2026: Added offline file syncing and Google Drive Sheets sync disclosures.</div>
              <div>Version 1.0 — Initial publication.</div>
            </div>
          </section>

          {/* Section 13 */}
          <section id="contact" className="bg-[#121212] border border-[#262626] rounded-xl p-5 sm:p-7 scroll-mt-24">
            <div className="flex items-center justify-between gap-3 mb-3 border-b border-[#262626] pb-3">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-[#2A2318] border border-[#593E22] flex items-center justify-center">
                  <Mail className="w-4 h-4 text-[#C5A47E]" />
                </div>
                <h2 className="text-base sm:text-lg font-bold text-white font-serif">
                  13. Contact & Open Source Attribution
                </h2>
              </div>
              <button 
                onClick={() => copyUrl('contact')} 
                title="Copy link to this section"
                className="text-gray-500 hover:text-[#C5A47E] p-1 cursor-pointer transition-colors"
              >
                <Copy className="w-3.5 h-3.5" />
              </button>
            </div>

            <p className="text-xs sm:text-sm text-gray-300 mb-4">
              If you have any questions, privacy inquiries, compliance requests, or wish to report a security concern, please contact the project maintainer:
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-4">
              <div className="p-3.5 bg-[#171717] border border-[#2E2E2E] rounded-lg">
                <div className="text-[11px] font-mono text-gray-400 uppercase tracking-wider mb-1">
                  Developer & Maintainer
                </div>
                <div className="text-sm font-semibold text-white">Anshul Kushwaha</div>
                <a 
                  href="mailto:anshulkushwaha1@gmail.com" 
                  className="text-xs text-[#C5A47E] hover:underline flex items-center gap-1.5 mt-1"
                >
                  <Mail className="w-3.5 h-3.5" />
                  <span>anshulkushwaha1@gmail.com</span>
                </a>
              </div>

              <div className="p-3.5 bg-[#171717] border border-[#2E2E2E] rounded-lg">
                <div className="text-[11px] font-mono text-gray-400 uppercase tracking-wider mb-1">
                  Source Code & Issues
                </div>
                <div className="text-sm font-semibold text-white">GitHub Repository</div>
                <a 
                  href="https://github.com/anshulk/gtdapp" 
                  target="_blank" 
                  rel="noopener noreferrer"
                  className="text-xs text-[#C5A47E] hover:underline flex items-center gap-1.5 mt-1"
                >
                  <Globe className="w-3.5 h-3.5" />
                  <span>github.com/anshulk/gtdapp</span>
                </a>
              </div>
            </div>

            <p className="text-xs text-gray-500 italic">
              GTD® and Getting Things Done® are registered trademarks of the David Allen Company. Remix GTD App is an independent productivity tool and is not officially affiliated with or endorsed by the David Allen Company.
            </p>
          </section>

        </div>
      </div>
    </div>
  );
};
