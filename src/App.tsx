import React, { useEffect, useRef, useState } from 'react';
import { GTDProvider, useGTD } from './context/GTDContext';
import { trackPageView, trackModalEvent, trackButtonClick } from './services/analytics';
import { parseRouteFromLocation, tabToHash, getTabTitle } from './utils/routes';
import { Navbar } from './components/Navbar';
import { DashboardView } from './components/DashboardView';
import { HorizonsView } from './components/HorizonsView';
import { ProjectsView } from './components/ProjectsView';
import { NextActionsView } from './components/NextActionsView';
import { ReviewsView } from './components/ReviewsView';
import { QuickCaptureModal } from './components/QuickCaptureModal';
import { ClarifyModal } from './components/ClarifyModal';
import { MindSweepModal } from './components/MindSweepModal';
import { WeeklyReviewModal } from './components/WeeklyReviewModal';
import { GoogleAuthModal } from './components/GoogleAuthModal';
import { PWAInstallModal } from './components/PWAInstallModal';
import { GlobalSearchModal } from './components/GlobalSearchModal';
import { ProjectDetailModal } from './components/ProjectDetailModal';
import { PrivacyPolicyView } from './components/PrivacyPolicyView';
import { TermsOfServiceView } from './components/TermsOfServiceView';
import { ConfirmDeleteModal } from './components/ConfirmDeleteModal';
import { 
  LayoutDashboard, 
  Layers, 
  Briefcase, 
  CheckCircle2, 
  FileSpreadsheet,
  Plus,
  Heart,
  ExternalLink,
  Shield,
  FileText,
  Link2,
  ChevronDown,
  Sparkles,
  Trash2,
  X,
  HardDrive,
  Download
} from 'lucide-react';

const MainAppContent: React.FC = () => {
  const [footerLinksOpen, setFooterLinksOpen] = useState(false);
  const [showClearDemoConfirm, setShowClearDemoConfirm] = useState(false);
  const {
    user,
    authModalOpen,
    setAuthModalOpen,
    installModalOpen,
    setInstallModalOpen,
    activeTab,
    setActiveTab,
    mindSweepOpen,
    setMindSweepOpen,
    weeklyReviewOpen,
    setWeeklyReviewOpen,
    setQuickCaptureOpen,
    clearAllData,
    isUsingSampleData,
    demoBannerDismissed,
    dismissDemoBanner,
    showFirstProjectBackupNudge,
    dismissFirstProjectBackupNudge,
    completedToast,
    undoCompletedAction,
    dismissCompletedToast,
    exportData,
    horizonItems = [],
    projects = [],
    actions = [],
    reviews = [],
    nextActionsCount,
    stalledProjects,
    daysSinceLastReview,
    isReviewDue,
    syncConflictNotice,
    dismissSyncConflict,
    selectedProjectId,
    setSelectedProjectId,
  } = useGTD();

  // Track view-level transitions with system health metadata
  useEffect(() => {
    trackPageView(activeTab, {
      next_actions_count: nextActionsCount,
      stalled_projects_count: stalledProjects.length,
      days_since_review: daysSinceLastReview,
      is_review_due: isReviewDue,
    });
  }, [activeTab, nextActionsCount, stalledProjects.length, daysSinceLastReview, isReviewDue]);

  // Track modal open events
  useEffect(() => {
    if (mindSweepOpen) trackModalEvent('mind_sweep', 'open');
  }, [mindSweepOpen]);

  useEffect(() => {
    if (weeklyReviewOpen) trackModalEvent('weekly_review', 'open');
  }, [weeklyReviewOpen]);

  useEffect(() => {
    if (authModalOpen) trackModalEvent('google_auth_sheets', 'open');
  }, [authModalOpen]);

  useEffect(() => {
    if (installModalOpen) trackModalEvent('pwa_install', 'open');
  }, [installModalOpen]);

  const isApplyingHistoryRouteRef = useRef(false);
  const hasMountedRouteRef = useRef(false);
  const activeTabRef = useRef(activeTab);
  activeTabRef.current = activeTab;

  // Handle browser Back / Forward and hash deep links (#/review, #/projects, #/horizons, etc.)
  useEffect(() => {
    const handleUrlRoute = () => {
      const nextTab = parseRouteFromLocation();
      if (nextTab !== activeTabRef.current) {
        isApplyingHistoryRouteRef.current = true;
        setActiveTab(nextTab);
      }
    };

    window.addEventListener('hashchange', handleUrlRoute);
    window.addEventListener('popstate', handleUrlRoute);
    return () => {
      window.removeEventListener('hashchange', handleUrlRoute);
      window.removeEventListener('popstate', handleUrlRoute);
    };
  }, [setActiveTab]);

  // Sync URL hash and document title when activeTab changes via in-app navigation
  useEffect(() => {
    document.title = getTabTitle(activeTab);

    if (!hasMountedRouteRef.current) {
      hasMountedRouteRef.current = true;
      isApplyingHistoryRouteRef.current = false;
      return;
    }

    if (isApplyingHistoryRouteRef.current) {
      isApplyingHistoryRouteRef.current = false;
      return;
    }

    const targetHash = tabToHash(activeTab);
    if (window.location.hash !== targetHash) {
      const nextUrl = `${window.location.pathname}${window.location.search}${targetHash}`;
      window.history.pushState(null, '', nextUrl);
    }
  }, [activeTab]);

  return (
    <div className="min-h-screen bg-[#0F0F0F] text-gray-300 flex flex-col font-sans selection:bg-[#C5A47E] selection:text-black">
      {/* Top Main Navigation Header */}
      <Navbar />

      {/* Multi-Device Safe Sync Conflict / Merge Notification */}
      {syncConflictNotice && (
        <div className="bg-[#1C1710] border-b border-[#593E22] px-4 py-2.5 text-xs text-amber-200">
          <div className="max-w-7xl mx-auto flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-[#C5A47E] shrink-0" />
              <span>
                <strong className="text-white font-semibold">Multi-Device Update:</strong> {syncConflictNotice.message} (Synced at {syncConflictNotice.remoteTime})
              </span>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={() => {
                  trackButtonClick('conflict_view_sheets', 'sync_conflict_banner');
                  setAuthModalOpen(true);
                }}
                className="text-[11px] font-semibold text-[#C5A47E] hover:underline cursor-pointer"
              >
                View Sheets Hub
              </button>
              <button
                onClick={() => {
                  trackButtonClick('conflict_dismiss', 'sync_conflict_banner');
                  dismissSyncConflict();
                }}
                className="text-gray-400 hover:text-white px-1.5 py-0.5 rounded cursor-pointer"
              >
                ✕
              </button>
            </div>
          </div>
        </div>
      )}

      {/* First-Load Demo Data Banner */}
      {isUsingSampleData && !demoBannerDismissed && activeTab !== 'privacy' && activeTab !== 'terms' && (
        <div className="bg-[#151310] border-b border-[#3A3022] px-4 py-2 text-xs text-gray-300">
          <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex items-center gap-2 min-w-0">
              <Sparkles className="w-3.5 h-3.5 text-[#C5A47E] shrink-0" />
              <span className="leading-snug">
                <strong className="text-white font-semibold">Demo data:</strong> Exploring with a sample workspace ({projects.length} projects, {actions.length} items).
              </span>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => {
                  trackButtonClick('demo_banner_clear_sample', 'demo_data_banner');
                  setShowClearDemoConfirm(true);
                }}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[#C5A47E]/15 hover:bg-[#C5A47E]/25 border border-[#C5A47E]/40 text-[#E5C9A3] font-semibold text-[11px] transition-colors cursor-pointer"
              >
                <Trash2 className="w-3 h-3 text-[#C5A47E]" />
                <span>Clear sample data and start fresh</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  trackButtonClick('demo_banner_dismiss', 'demo_data_banner');
                  dismissDemoBanner();
                }}
                className="p-1 text-gray-500 hover:text-gray-200 rounded transition-colors cursor-pointer"
                title="Dismiss notice"
                aria-label="Dismiss demo data notice"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Main Content Area */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-3 sm:px-6 lg:px-8 pt-4 sm:pt-8 pb-28 md:pb-12">
        <div key={activeTab} className="animate-fadeIn">
          {activeTab === 'dashboard' && <DashboardView />}
          {activeTab === 'horizons' && <HorizonsView />}
          {activeTab === 'projects' && <ProjectsView />}
          {(activeTab === 'actions' || activeTab === 'inbox' || activeTab === 'waiting' || activeTab === 'someday' || activeTab === 'done') && (
            <NextActionsView initialSubTab={activeTab === 'actions' ? 'actions' : activeTab} />
          )}
          {activeTab === 'reviews' && <ReviewsView />}
          {activeTab === 'privacy' && <PrivacyPolicyView onBack={() => setActiveTab('dashboard')} />}
          {activeTab === 'terms' && (
            <TermsOfServiceView
              onBack={() => setActiveTab('dashboard')}
              onOpenPrivacy={() => setActiveTab('privacy')}
            />
          )}
        </div>
      </main>

      {/* Footer */}
      <footer className="border-t border-[#1C1C1C] bg-[#0A0A0A] py-5 px-4 text-center text-xs text-gray-500 mb-16 md:mb-0 transition-colors">
        <div className="max-w-7xl mx-auto flex flex-col items-center gap-3">
          <div className="flex items-center justify-center gap-2.5 sm:gap-4 flex-wrap">
            <div className="flex items-center gap-1.5">
              <span>Made with love</span>
              <Heart className="w-3.5 h-3.5 fill-rose-500 text-rose-500 inline-block shrink-0 animate-pulse" />
              <span>by</span>
              <a
                href="https://github.com/anshulk/gtd"
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => trackButtonClick('footer_github_link', 'footer')}
                className="text-gray-300 hover:text-[#C5A47E] font-medium transition-colors inline-flex items-center gap-1 underline underline-offset-4 decoration-[#C5A47E]/40 hover:decoration-[#C5A47E]"
              >
                <span>anshulk</span>
                <ExternalLink className="w-3 h-3 text-[#C5A47E]" />
              </a>
            </div>

            <span className="text-[#333333]">•</span>

            <button
              type="button"
              onClick={() => {
                trackButtonClick('footer_links_toggle', 'footer', { open: !footerLinksOpen });
                setFooterLinksOpen((prev) => !prev);
              }}
              aria-expanded={footerLinksOpen}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#141414] hover:bg-[#1C1C1C] border border-[#262626] text-gray-400 hover:text-[#C5A47E] text-[11px] font-medium transition-colors cursor-pointer"
            >
              <Link2 className="w-3 h-3 text-[#C5A47E]" />
              <span>Links</span>
              <ChevronDown
                className={`w-3 h-3 transition-transform duration-200 ${footerLinksOpen ? 'rotate-180' : ''}`}
              />
            </button>
          </div>

          {footerLinksOpen && (
            <div className="pt-2.5 border-t border-[#1C1C1C] w-full max-w-xl flex items-center justify-center gap-3 sm:gap-4 flex-wrap animate-fadeIn">
              <button
                onClick={() => {
                  trackButtonClick('footer_privacy_policy', 'footer');
                  setFooterLinksOpen(false);
                  setActiveTab('privacy');
                }}
                className="text-gray-400 hover:text-[#C5A47E] font-medium transition-colors inline-flex items-center gap-1.5 cursor-pointer underline underline-offset-4 decoration-[#555555] hover:decoration-[#C5A47E]"
              >
                <Shield className="w-3.5 h-3.5 text-[#C5A47E]" />
                <span>Privacy Policy</span>
              </button>

              <span className="text-[#333333] hidden sm:inline">•</span>

              <a
                href={`${import.meta.env.BASE_URL}privacy.html`}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => {
                  trackButtonClick('footer_public_privacy_html', 'footer');
                  setFooterLinksOpen(false);
                }}
                className="text-gray-500 hover:text-gray-300 transition-colors inline-flex items-center gap-1 text-[11px]"
                title="Public Static Privacy Policy"
              >
                <span>Public Notice (HTML)</span>
                <ExternalLink className="w-3 h-3 text-gray-500" />
              </a>

              <span className="text-[#333333] hidden sm:inline">•</span>

              <button
                onClick={() => {
                  trackButtonClick('footer_terms_of_service', 'footer');
                  setFooterLinksOpen(false);
                  setActiveTab('terms');
                }}
                className="text-gray-400 hover:text-[#C5A47E] font-medium transition-colors inline-flex items-center gap-1.5 cursor-pointer underline underline-offset-4 decoration-[#555555] hover:decoration-[#C5A47E]"
              >
                <FileText className="w-3.5 h-3.5 text-[#C5A47E]" />
                <span>Terms of Service</span>
              </button>

              <span className="text-[#333333] hidden sm:inline">•</span>

              <a
                href={`${import.meta.env.BASE_URL}terms.html`}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => {
                  trackButtonClick('footer_public_terms_html', 'footer');
                  setFooterLinksOpen(false);
                }}
                className="text-gray-500 hover:text-gray-300 transition-colors inline-flex items-center gap-1 text-[11px]"
                title="Public Static Terms of Service"
              >
                <span>Terms (HTML)</span>
                <ExternalLink className="w-3 h-3 text-gray-500" />
              </a>
            </div>
          )}
        </div>
      </footer>

      {/* Mobile-Only Bottom Navigation Bar (Clean, clutter-free, thumb-accessible) */}
      <nav className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-[#0F0F0F]/95 backdrop-blur-xl border-t border-[#262626] px-2 py-1.5 flex items-center justify-around shadow-2xl safe-bottom">
        <button
          onClick={() => {
            trackButtonClick('mobile_nav_cockpit', 'mobile_bottom_nav');
            setActiveTab('dashboard');
          }}
          className={`flex-1 flex flex-col items-center justify-center py-1 text-[10px] font-bold cursor-pointer transition-colors ${
            activeTab === 'dashboard' ? 'text-[#C5A47E]' : 'text-gray-400 hover:text-gray-200'
          }`}
        >
          <LayoutDashboard className={`w-5 h-5 mb-0.5 ${activeTab === 'dashboard' ? 'text-[#C5A47E]' : 'text-gray-400'}`} />
          <span>Cockpit</span>
        </button>

        <button
          onClick={() => {
            trackButtonClick('mobile_nav_horizons', 'mobile_bottom_nav');
            setActiveTab('horizons');
          }}
          className={`flex-1 flex flex-col items-center justify-center py-1 text-[10px] font-bold cursor-pointer transition-colors ${
            activeTab === 'horizons' ? 'text-[#C5A47E]' : 'text-gray-400 hover:text-gray-200'
          }`}
        >
          <Layers className={`w-5 h-5 mb-0.5 ${activeTab === 'horizons' ? 'text-[#C5A47E]' : 'text-gray-400'}`} />
          <span>Horizons</span>
        </button>

        {/* Center Minimal Quick Capture CTA */}
        <div className="flex-1 flex items-center justify-center py-0.5">
          <button
            onClick={() => {
              trackButtonClick('mobile_nav_quick_capture', 'mobile_bottom_nav');
              setQuickCaptureOpen(true);
            }}
            className="w-8 h-8 rounded-lg bg-[#C5A47E] text-black flex items-center justify-center shadow-xs cursor-pointer hover:bg-[#b8946e] active:scale-95 transition-all"
            title="Quick Capture (Inbox)"
            aria-label="Quick Capture"
          >
            <Plus className="w-4 h-4 stroke-[2.5]" />
          </button>
        </div>

        <button
          onClick={() => {
            trackButtonClick('mobile_nav_projects', 'mobile_bottom_nav');
            setActiveTab('projects');
          }}
          className={`flex-1 flex flex-col items-center justify-center py-1 text-[10px] font-bold cursor-pointer transition-colors relative ${
            activeTab === 'projects' ? 'text-[#C5A47E]' : 'text-gray-400 hover:text-gray-200'
          }`}
        >
          <Briefcase className={`w-5 h-5 mb-0.5 ${activeTab === 'projects' ? 'text-[#C5A47E]' : 'text-gray-400'}`} />
          <span>Projects</span>
          {stalledProjects.length > 0 && (
            <span
              className="absolute top-0.5 right-3 w-2 h-2 rounded-full bg-amber-400 ring-2 ring-[#0F0F0F]"
              title={`${stalledProjects.length} stalled project${stalledProjects.length === 1 ? '' : 's'} without a next action`}
            />
          )}
        </button>

        <button
          onClick={() => {
            trackButtonClick('mobile_nav_actions', 'mobile_bottom_nav');
            setActiveTab('actions');
          }}
          className={`flex-1 flex flex-col items-center justify-center py-1 text-[10px] font-bold cursor-pointer transition-colors relative ${
            (activeTab === 'actions' || activeTab === 'inbox' || activeTab === 'waiting' || activeTab === 'someday' || activeTab === 'done')
              ? 'text-[#C5A47E]'
              : 'text-gray-400 hover:text-gray-200'
          }`}
        >
          <CheckCircle2 className={`w-5 h-5 mb-0.5 ${(activeTab === 'actions' || activeTab === 'inbox' || activeTab === 'waiting' || activeTab === 'someday' || activeTab === 'done') ? 'text-[#C5A47E]' : 'text-gray-400'}`} />
          <span>Actions</span>
          {nextActionsCount > 0 && (
            <span className="absolute top-0.5 right-2 px-1 py-0.2 text-[9px] font-bold bg-[#C5A47E] text-black rounded-full min-w-[14px] text-center">
              {nextActionsCount}
            </span>
          )}
        </button>
      </nav>

      {/* Global Modals & Wizards */}
      <GlobalSearchModal />
      <QuickCaptureModal />
      <ClarifyModal />
      <MindSweepModal
        isOpen={mindSweepOpen}
        onClose={() => setMindSweepOpen(false)}
      />
      <WeeklyReviewModal
        isOpen={weeklyReviewOpen}
        onClose={() => setWeeklyReviewOpen(false)}
      />
      <GoogleAuthModal
        isOpen={authModalOpen}
        onClose={() => setAuthModalOpen(false)}
      />
      <PWAInstallModal
        isOpen={installModalOpen}
        onClose={() => setInstallModalOpen(false)}
      />
      <ProjectDetailModal
        projectId={selectedProjectId}
        onClose={() => setSelectedProjectId(null)}
      />
      <ConfirmDeleteModal
        isOpen={showClearDemoConfirm}
        onClose={() => setShowClearDemoConfirm(false)}
        onConfirm={() => {
          clearAllData();
          setShowClearDemoConfirm(false);
        }}
        title="Clear Sample Data & Start Fresh"
        message={`This will remove the sample workspace (${horizonItems.length} horizon items, ${projects.length} projects, ${actions.length} items, and ${reviews.length} reviews) so you can start empty. You can always restore the sample template from Settings.`}
        confirmLabel="Clear & Start Fresh"
      />

      {/* One-Time Backup Nudge After First Project (Local-Only Mode) */}
      {showFirstProjectBackupNudge && !user && activeTab !== 'privacy' && activeTab !== 'terms' && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-20 md:bottom-6 left-3 right-3 sm:left-auto sm:right-6 sm:w-full sm:max-w-sm z-40 bg-[#171410] border border-[#5A462C] rounded-xl p-4 shadow-2xl animate-fadeIn"
        >
          <div className="flex items-start gap-3">
            <div className="p-2 rounded-lg bg-amber-950/60 border border-amber-700/40 text-amber-400 shrink-0">
              <HardDrive className="w-4 h-4" />
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-start justify-between gap-2">
                <h4 className="text-xs font-bold text-white font-serif">
                  Your first project is saved locally
                </h4>
                <button
                  type="button"
                  onClick={() => {
                    trackButtonClick('backup_nudge_dismiss', 'first_project_backup_nudge');
                    dismissFirstProjectBackupNudge();
                  }}
                  className="p-0.5 text-gray-500 hover:text-gray-200 rounded transition-colors cursor-pointer shrink-0"
                  aria-label="Dismiss backup reminder"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
              <p className="text-[11px] text-gray-300 mt-1 leading-relaxed">
                Clearing browser data will erase it. Connect a Google Sheet for automatic backup, or download a JSON copy anytime.
              </p>
              <div className="flex items-center gap-2 mt-3 flex-wrap">
                <button
                  type="button"
                  onClick={() => {
                    trackButtonClick('backup_nudge_connect_sheet', 'first_project_backup_nudge');
                    dismissFirstProjectBackupNudge();
                    setAuthModalOpen(true);
                  }}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#C5A47E] hover:bg-[#b8946e] text-black font-bold text-[11px] transition-colors cursor-pointer"
                >
                  <FileSpreadsheet className="w-3.5 h-3.5" />
                  <span>Connect Google Sheet</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    trackButtonClick('backup_nudge_export_json', 'first_project_backup_nudge');
                    exportData();
                    dismissFirstProjectBackupNudge();
                  }}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#222222] hover:bg-[#2A2A2A] border border-[#343434] text-gray-200 font-medium text-[11px] transition-colors cursor-pointer"
                >
                  <Download className="w-3 h-3 text-gray-400" />
                  <span>Export JSON</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    trackButtonClick('backup_nudge_got_it', 'first_project_backup_nudge');
                    dismissFirstProjectBackupNudge();
                  }}
                  className="text-[11px] text-gray-400 hover:text-gray-200 px-1.5 py-1 transition-colors cursor-pointer"
                >
                  Got it
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
      {/* Completed Action Undo Toast */}
      {completedToast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-20 md:bottom-6 left-1/2 -translate-x-1/2 z-50 w-[calc(100%-1.5rem)] max-w-md bg-[#181818] border border-[#3A352C] rounded-xl px-3.5 py-2.5 shadow-2xl flex items-center justify-between gap-3 animate-fadeIn"
        >
          <div className="flex items-center gap-2.5 min-w-0 flex-1">
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            <span className="text-xs text-gray-200 truncate">
              <strong className="text-white font-semibold">
                {completedToast.progressLabel ||
                  (completedToast.isRecurring ? 'Logged today:' : 'Completed:')}
              </strong>{' '}
              {completedToast.title}
            </span>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => {
                trackButtonClick('completed_toast_undo', 'completed_toast', { action_id: completedToast.id });
                undoCompletedAction();
              }}
              className="px-2.5 py-1 rounded-md bg-[#C5A47E] hover:bg-[#b8946e] text-black text-xs font-bold transition-colors cursor-pointer"
            >
              Undo
            </button>
            <button
              type="button"
              onClick={() => dismissCompletedToast()}
              className="p-1 text-gray-500 hover:text-gray-200 rounded transition-colors cursor-pointer"
              aria-label="Dismiss notification"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default function App() {
  return (
    <GTDProvider>
      <MainAppContent />
    </GTDProvider>
  );
}
