import React, { createContext, useContext, useState, useEffect, useMemo, useRef, useCallback, ReactNode } from 'react';
import { 
  HorizonItem, 
  GTDProject, 
  GTDAction, 
  WeeklyReviewRecord, 
  ActiveTab,
  ActionType,
  DriveSpreadsheetItem,
  SyncMode,
  DEFAULT_SUGGESTED_TAGS
} from '../types/gtd';
import { getActionStreakInfo, formatDateKey, removeOneDateOccurrence } from '../utils/streakUtils';
import { isProjectStalled } from '../utils/projectUtils';
import { parseRouteFromLocation } from '../utils/routes';
import {
  generateActionsCSV,
  generateProjectsCSV,
  generateHorizonsCSV,
  generateAllInOneCSV,
  parseAndImportCSV,
  isFileSystemAccessSupported,
  linkLocalJsonFile,
  writeDataToFileHandle,
  triggerFileDownload
} from '../utils/offlineSync';
import { 
  INITIAL_HORIZON_ITEMS, 
  INITIAL_PROJECTS, 
  INITIAL_ACTIONS, 
  INITIAL_REVIEWS 
} from '../data/gtdData';
import {
  isInitialSampleDataset,
  sanitizeDatasetForSheet,
  isInitialSampleAction,
  isInitialSampleProject,
  isInitialSampleHorizon,
  isInitialSampleReview,
} from '../utils/sampleDataGuard';
import { 
  GoogleUser, 
  getStoredGoogleUser, 
  saveGoogleUser, 
  requestGoogleLogin, 
  hydrateGoogleSession,
  subscribeToAuthBroadcast,
  ensureValidGoogleSession,
  isTokenValid,
  signOutUser
} from '../services/googleAuth';
import { 
  DEFAULT_SPREADSHEET_TITLE,
  findOrCreateGTDSpreadsheet, 
  fetchGTDDataFromSheet, 
  saveGTDDataToSheet,
  listGoogleSpreadsheets,
  createNamedGTDSpreadsheet,
  getSpreadsheetDetails,
  setupGTDSheetsStructure,
  checkRemoteSheetMetadata,
  mergeGTDDatasets,
  extractSpreadsheetId,
  GoogleApiAuthError
} from '../services/googleSheets';

export interface SyncConflictNotice {
  message: string;
  remoteTime: string;
  changesCount: number;
}

export interface CompletedActionToast {
  id: string;
  title: string;
  isRecurring?: boolean;
  progressLabel?: string;
  prevCompletedAt?: string;
  completedDateKey?: string;
}

interface GTDContextType {
  // Auth & Sync State
  user: GoogleUser | null;
  isAuthLoading: boolean;
  isAuthHydrating: boolean;
  authError: string | null;
  isGuestMode: boolean;
  isSyncing: boolean;
  lastSyncTime: Date | null;
  sheetUrl: string | null;
  sheetId: string | null;
  sheetTitle: string | null;
  syncError: string | null;
  availableSheets: DriveSpreadsheetItem[];
  isFetchingSheets: boolean;
  autoSyncEnabled: boolean;
  syncConflictNotice: SyncConflictNotice | null;

  // Sync / Sheet Actions
  signInWithGoogle: (promptConsent?: boolean) => Promise<void>;
  reconnectGoogle: () => Promise<boolean>;
  signOut: () => void;
  continueAsGuest: () => void;
  syncNow: (options?: { interactive?: boolean }) => Promise<void>;
  reloadFromSheet: () => Promise<void>;
  refreshAvailableSheets: (customUser?: GoogleUser | null, activeSheetId?: string | null, interactive?: boolean) => Promise<void>;
  switchSpreadsheet: (id: string, title?: string) => Promise<void>;
  createNewSpreadsheet: (title: string) => Promise<void>;
  connectExistingSpreadsheet: (urlOrId: string) => Promise<void>;
  setAutoSyncEnabled: (enabled: boolean) => void;
  dismissSyncConflict: () => void;

  // Sync Mode & Offline Sync
  syncMode: SyncMode;
  setSyncMode: (mode: SyncMode) => void;
  lastOfflineSyncTime: Date | null;
  linkedFileName: string | null;
  isFileSystemSupported: boolean;
  linkLocalFile: () => Promise<boolean>;
  unlinkLocalFile: () => void;
  syncToOfflineNow: () => Promise<void>;
  exportCSV: (type: 'all' | 'actions' | 'projects' | 'horizons') => void;
  importCSV: (csvText: string) => { success: boolean; message: string };

  // Data State
  horizonItems: HorizonItem[];
  projects: GTDProject[];
  actions: GTDAction[];
  reviews: WeeklyReviewRecord[];
  activeTab: ActiveTab;
  searchQuery: string;
  searchModalOpen: boolean;
  quickCaptureOpen: boolean;
  weeklyReviewOpen: boolean;
  mindSweepOpen: boolean;
  authModalOpen: boolean;
  installModalOpen: boolean;
  clarifyModalItem: GTDAction | null;
  selectedProjectId: string | null;
  selectedHorizonId: string | null;

  // Setters
  setActiveTab: (tab: ActiveTab) => void;
  setSearchQuery: (query: string) => void;
  setSearchModalOpen: (open: boolean) => void;
  setQuickCaptureOpen: (open: boolean) => void;
  setWeeklyReviewOpen: (open: boolean) => void;
  setMindSweepOpen: (open: boolean) => void;
  setAuthModalOpen: (open: boolean) => void;
  setInstallModalOpen: (open: boolean) => void;
  setClarifyModalItem: (item: GTDAction | null) => void;
  setSelectedProjectId: (id: string | null) => void;
  setSelectedHorizonId: (id: string | null) => void;

  // Horizon Actions
  addHorizonItem: (item: Omit<HorizonItem, 'id' | 'createdAt'>) => string;
  updateHorizonItem: (id: string, updates: Partial<HorizonItem>) => void;
  deleteHorizonItem: (id: string) => void;

  // Project Actions
  addProject: (project: Omit<GTDProject, 'id' | 'createdAt'>, initialActionTitle?: string) => string;
  updateProject: (id: string, updates: Partial<GTDProject>) => void;
  deleteProject: (id: string) => void;
  restoreProject: (project: GTDProject, linkedActionIds?: string[]) => void;
  toggleProjectStatus: (id: string, status: GTDProject['status']) => void;

  // Action Actions
  addAction: (action: Omit<GTDAction, 'id' | 'createdAt' | 'completed'>) => string;
  updateAction: (id: string, updates: Partial<GTDAction>) => void;
  deleteAction: (id: string) => void;
  toggleActionComplete: (id: string) => void;
  logRecurringCompletion: (id: string, dateStr?: string, mode?: 'add' | 'remove' | 'toggle') => void;
  convertInboxItem: (
    inboxId: string, 
    conversion: {
      type: ActionType;
      title?: string;
      projectId?: string;
      tags?: string[];
      context?: string;
      energy?: GTDAction['energy'];
      timeEstimate?: GTDAction['timeEstimate'];
      delegatedTo?: string;
      delegatedDate?: string;
      followUpDate?: string;
      newProjectData?: {
        title: string;
        desiredOutcome: string;
        areaId?: string;
        goalId?: string;
      };
    }
  ) => void;

  // Review Actions
  recordWeeklyReview: (record: Omit<WeeklyReviewRecord, 'id'>) => void;
  deleteReview: (id: string) => void;

  // Bulk / Utility Actions
  resetToDefaults: () => void;
  clearAllData: () => void;
  isUsingSampleData: boolean;
  demoBannerDismissed: boolean;
  dismissDemoBanner: () => void;
  showFirstProjectBackupNudge: boolean;
  dismissFirstProjectBackupNudge: () => void;
  completedToast: CompletedActionToast | null;
  undoCompletedAction: () => void;
  dismissCompletedToast: () => void;
  exportData: () => void;
  importData: (jsonString: string) => boolean;

  // Computed Metrics
  allTags: string[];
  stalledProjects: GTDProject[];
  nextActionsCount: number;
  inboxCount: number;
  waitingForCount: number;
  somedayCount: number;
  lastReviewDate: Date | null;
  daysSinceLastReview: number;
  isReviewDue: boolean;
  getProjectActions: (projectId: string) => GTDAction[];
  getHorizonChildren: (horizonId: string) => {
    subHorizons: HorizonItem[];
    projects: GTDProject[];
  };
}

const LOCAL_STORAGE_KEY_PREFIX = 'gtd_hub_state_v2';
const SAMPLE_TEMPLATE_VERSION = 'v3_horizons_domains_aligned';
const CROSS_TAB_CHANNEL_NAME = 'gtd_cross_tab_sync_channel';

export const normalizeActions = (rawActions: any[]): GTDAction[] => {
  if (!Array.isArray(rawActions)) return [];
  return rawActions.map((act) => {
    let tags = act.tags;
    if (!Array.isArray(tags)) {
      const migrated: string[] = [];
      if (act.context && typeof act.context === 'string') migrated.push(act.context.trim());
      if (act.energy && typeof act.energy === 'string') migrated.push(`${act.energy}-energy`);
      if (act.timeEstimate && typeof act.timeEstimate === 'string') migrated.push(act.timeEstimate.trim());
      tags = migrated;
    }
    const isRecurring = Boolean(act.isRecurring);
    let recurrence = act.recurrence;
    if (isRecurring && (!recurrence || !recurrence.period)) {
      recurrence = { targetCount: 1, period: 'day', label: 'Daily' };
    }
    return {
      ...act,
      isRecurring,
      recurrence,
      tags,
    };
  });
};

const GTDContext = createContext<GTDContextType | undefined>(undefined);

export const GTDProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  // Unique session identifier for this browser tab
  const tabSessionId = useRef<string>(Math.random().toString(36).substring(2, 9));

  // Authentication & Guest State
  const [user, setUser] = useState<GoogleUser | null>(() => getStoredGoogleUser());
  const [isAuthLoading, setIsAuthLoading] = useState<boolean>(false);
  const [isAuthHydrating, setIsAuthHydrating] = useState<boolean>(() => Boolean(getStoredGoogleUser()?.isExpired));
  const [authError, setAuthError] = useState<string | null>(null);
  const [isGuestMode, setIsGuestMode] = useState<boolean>(() => {
    return localStorage.getItem('gtd_guest_mode') === 'true';
  });

  // User storage partition key
  const storageKey = useMemo(() => {
    if (user?.email) {
      return `${LOCAL_STORAGE_KEY_PREFIX}_user_${encodeURIComponent(user.email)}`;
    }
    return `${LOCAL_STORAGE_KEY_PREFIX}_guest`;
  }, [user?.email]);

  // Google Sheets sync state
  const [isSyncing, setIsSyncing] = useState<boolean>(false);
  const [lastSyncTime, setLastSyncTime] = useState<Date | null>(() => {
    const saved = localStorage.getItem(`${storageKey}_lastSyncTime`);
    return saved ? new Date(saved) : null;
  });
  const [sheetUrl, setSheetUrl] = useState<string | null>(() => {
    return localStorage.getItem(`${storageKey}_sheetUrl`);
  });
  const [sheetId, setSheetId] = useState<string | null>(() => {
    return localStorage.getItem(`${storageKey}_sheetId`);
  });
  const [sheetTitle, setSheetTitle] = useState<string | null>(() => {
    return localStorage.getItem(`${storageKey}_sheetTitle`) || DEFAULT_SPREADSHEET_TITLE;
  });
  const [syncError, setSyncError] = useState<string | null>(null);
  const [availableSheets, setAvailableSheets] = useState<DriveSpreadsheetItem[]>([]);
  const [isFetchingSheets, setIsFetchingSheets] = useState<boolean>(false);
  const [autoSyncEnabled, setAutoSyncEnabledState] = useState<boolean>(() => {
    const saved = localStorage.getItem('gtd_auto_sync_enabled');
    return saved === null ? true : saved === 'true';
  });
  const [syncConflictNotice, setSyncConflictNotice] = useState<SyncConflictNotice | null>(null);
  const [authModalOpen, setAuthModalOpen] = useState<boolean>(false);

  // Sync Mode: 'cloud' | 'offline'
  const [syncMode, setSyncModeState] = useState<SyncMode>(() => {
    const saved = localStorage.getItem('gtd_sync_mode');
    if (saved === 'offline' || saved === 'cloud') return saved;
    return getStoredGoogleUser() ? 'cloud' : 'offline';
  });
  const syncModeRef = useRef<SyncMode>(syncMode);
  syncModeRef.current = syncMode;

  const [lastOfflineSyncTime, setLastOfflineSyncTime] = useState<Date | null>(() => {
    const saved = localStorage.getItem('gtd_last_offline_sync_time');
    return saved ? new Date(saved) : null;
  });

  const linkedFileHandleRef = useRef<any>(null);
  const [linkedFileName, setLinkedFileName] = useState<string | null>(() => {
    return localStorage.getItem('gtd_linked_file_name');
  });
  const isFileSystemSupported = useMemo(() => isFileSystemAccessSupported(), []);

  const setAutoSyncEnabled = (enabled: boolean) => {
    setAutoSyncEnabledState(enabled);
    localStorage.setItem('gtd_auto_sync_enabled', String(enabled));
  };

  const dismissSyncConflict = () => {
    setSyncConflictNotice(null);
  };

  // Load partitioned state (never inject demo sample data for signed-in Google users)
  const initialData = useMemo(() => {
    try {
      const isSignedInUser = Boolean(user?.email);
      const initialKey = user?.email 
        ? `${LOCAL_STORAGE_KEY_PREFIX}_user_${encodeURIComponent(user.email)}`
        : `${LOCAL_STORAGE_KEY_PREFIX}_guest`;
      const savedH = localStorage.getItem(`${initialKey}_horizons`);
      const savedP = localStorage.getItem(`${initialKey}_projects`);
      const savedA = localStorage.getItem(`${initialKey}_actions`);
      const savedR = localStorage.getItem(`${initialKey}_reviews`);
      const templateVer = localStorage.getItem(`${initialKey}_template_v`);

      if (isSignedInUser) {
        const parsedH = savedH ? JSON.parse(savedH) : [];
        const parsedP = savedP ? JSON.parse(savedP) : [];
        const parsedA = savedA ? normalizeActions(JSON.parse(savedA)) : [];
        const parsedR = savedR ? JSON.parse(savedR) : [];

        return sanitizeDatasetForSheet({
          horizons: Array.isArray(parsedH) ? parsedH : [],
          projects: Array.isArray(parsedP) ? parsedP : [],
          actions: Array.isArray(parsedA) ? parsedA : [],
          reviews: Array.isArray(parsedR) ? parsedR : [],
        });
      }

      if (savedH && savedP && savedA) {
        const parsedH = JSON.parse(savedH);
        const parsedP = JSON.parse(savedP);
        const parsedA = normalizeActions(JSON.parse(savedA));
        const parsedR = savedR ? JSON.parse(savedR) : INITIAL_REVIEWS;

        // If dataset is purely initial sample items and template version is not current, upgrade (Guest mode only)
        if (templateVer !== SAMPLE_TEMPLATE_VERSION && isInitialSampleDataset({ actions: parsedA, projects: parsedP, horizons: parsedH })) {
          localStorage.setItem(`${initialKey}_template_v`, SAMPLE_TEMPLATE_VERSION);
          return {
            horizons: INITIAL_HORIZON_ITEMS,
            projects: INITIAL_PROJECTS,
            actions: INITIAL_ACTIONS,
            reviews: INITIAL_REVIEWS,
          };
        }

        return {
          horizons: parsedH,
          projects: parsedP,
          actions: parsedA,
          reviews: parsedR,
        };
      }

      localStorage.setItem(`${initialKey}_template_v`, SAMPLE_TEMPLATE_VERSION);
      return {
        horizons: savedH ? JSON.parse(savedH) : INITIAL_HORIZON_ITEMS,
        projects: savedP ? JSON.parse(savedP) : INITIAL_PROJECTS,
        actions: savedA ? normalizeActions(JSON.parse(savedA)) : INITIAL_ACTIONS,
        reviews: savedR ? JSON.parse(savedR) : INITIAL_REVIEWS,
      };
    } catch {
      if (user?.email) {
        return { horizons: [], projects: [], actions: [], reviews: [] };
      }
      return {
        horizons: INITIAL_HORIZON_ITEMS,
        projects: INITIAL_PROJECTS,
        actions: INITIAL_ACTIONS,
        reviews: INITIAL_REVIEWS,
      };
    }
  }, [user?.email]);

  const [horizonItems, setHorizonItems] = useState<HorizonItem[]>(initialData.horizons);
  const [projects, setProjects] = useState<GTDProject[]>(initialData.projects);
  const [actions, setActions] = useState<GTDAction[]>(initialData.actions);
  const [reviews, setReviews] = useState<WeeklyReviewRecord[]>(initialData.reviews);

  // UI state (initialize activeTab from URL hash/route so deep links render immediately)
  const [activeTab, setActiveTab] = useState<ActiveTab>(() => parseRouteFromLocation());
  const [searchQuery, setSearchQuery] = useState('');
  const [searchModalOpen, setSearchModalOpen] = useState(false);
  const [quickCaptureOpen, setQuickCaptureOpen] = useState(false);
  const [weeklyReviewOpen, setWeeklyReviewOpen] = useState(false);
  const [mindSweepOpen, setMindSweepOpen] = useState(false);
  const [installModalOpen, setInstallModalOpen] = useState(false);
  const [clarifyModalItem, setClarifyModalItem] = useState<GTDAction | null>(null);
  const [selectedProjectId, setSelectedProjectId] = useState<string | null>(null);
  const [selectedHorizonId, setSelectedHorizonId] = useState<string | null>(null);
  const [demoBannerDismissed, setDemoBannerDismissed] = useState<boolean>(() => {
    try {
      return localStorage.getItem('gtd_demo_banner_dismissed') === 'true';
    } catch {
      return false;
    }
  });
  const [showFirstProjectBackupNudge, setShowFirstProjectBackupNudge] = useState<boolean>(false);
  const [completedToast, setCompletedToast] = useState<CompletedActionToast | null>(null);
  const completedToastTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (completedToastTimerRef.current !== null) {
        window.clearTimeout(completedToastTimerRef.current);
      }
    };
  }, []);

  // Fresh state refs so async operations (cloud sync, background checks) never use stale closures
  const horizonItemsRef = useRef(horizonItems);
  const projectsRef = useRef(projects);
  const actionsRef = useRef(actions);
  const reviewsRef = useRef(reviews);

  horizonItemsRef.current = horizonItems;
  projectsRef.current = projects;
  actionsRef.current = actions;
  reviewsRef.current = reviews;

  // Cross-Tab & Cross-Page Synchronization refs
  const broadcastChannelRef = useRef<BroadcastChannel | null>(null);
  const isApplyingExternalUpdate = useRef<boolean>(false);
  const lastLocalMutationTimestampRef = useRef<number>(Date.now());
  const lastAppliedRemoteTimestampRef = useRef<number>(0);
  const debounceTimer = useRef<any>(null);
  const hasPerformedStartupSync = useRef<boolean>(false);

  // Helper to immediately push local state to localStorage and broadcast to other tabs/pages with zero delay
  const syncImmediateLocalChange = useCallback(
    (payload: {
      horizons?: HorizonItem[];
      projects?: GTDProject[];
      actions?: GTDAction[];
      reviews?: WeeklyReviewRecord[];
    }) => {
      try {
        const now = Date.now();
        lastLocalMutationTimestampRef.current = now;

        if (payload.horizons) {
          horizonItemsRef.current = payload.horizons;
          localStorage.setItem(`${storageKey}_horizons`, JSON.stringify(payload.horizons));
        }
        if (payload.projects) {
          projectsRef.current = payload.projects;
          localStorage.setItem(`${storageKey}_projects`, JSON.stringify(payload.projects));
        }
        if (payload.actions) {
          actionsRef.current = payload.actions;
          localStorage.setItem(`${storageKey}_actions`, JSON.stringify(payload.actions));
        }
        if (payload.reviews) {
          reviewsRef.current = payload.reviews;
          localStorage.setItem(`${storageKey}_reviews`, JSON.stringify(payload.reviews));
        }

        localStorage.setItem(`${storageKey}_updated_at`, String(now));
        // Storage event trigger for other browser tabs/windows
        localStorage.setItem(
          `${storageKey}_sync_event`,
          JSON.stringify({ senderId: tabSessionId.current, timestamp: now })
        );

        // Immediate BroadcastChannel message for active tabs
        if (broadcastChannelRef.current) {
          broadcastChannelRef.current.postMessage({
            type: 'DATA_UPDATE',
            senderId: tabSessionId.current,
            storageKey,
            timestamp: now,
            data: {
              horizons: payload.horizons ?? horizonItems,
              projects: payload.projects ?? projects,
              actions: payload.actions ?? actions,
              reviews: payload.reviews ?? reviews,
              lastSyncTime: lastSyncTime?.toISOString(),
              sheetId,
              sheetTitle,
              sheetUrl,
            },
          });
        }
      } catch (err) {
        console.error('Failed to sync immediate local change:', err);
      }
    },
    [storageKey, horizonItems, projects, actions, reviews, lastSyncTime, sheetId, sheetTitle, sheetUrl]
  );

  // Reload the freshest partitioned state from localStorage
  const loadLatestFromLocalStorage = useCallback(() => {
    try {
      const storedUpdatedAt = Number(localStorage.getItem(`${storageKey}_updated_at`)) || 0;
      // Do not overwrite if we have newer pending local mutations on this tab
      if (
        storedUpdatedAt > 0 &&
        storedUpdatedAt <= lastLocalMutationTimestampRef.current &&
        storedUpdatedAt <= lastAppliedRemoteTimestampRef.current
      ) {
        return;
      }

      const savedH = localStorage.getItem(`${storageKey}_horizons`);
      const savedP = localStorage.getItem(`${storageKey}_projects`);
      const savedA = localStorage.getItem(`${storageKey}_actions`);
      const savedR = localStorage.getItem(`${storageKey}_reviews`);
      const savedSync = localStorage.getItem(`${storageKey}_lastSyncTime`);
      const savedSheetId = localStorage.getItem(`${storageKey}_sheetId`);
      const savedSheetTitle = localStorage.getItem(`${storageKey}_sheetTitle`);
      const savedSheetUrl = localStorage.getItem(`${storageKey}_sheetUrl`);
      const isSignedInPartition = storageKey.includes('_user_');

      isApplyingExternalUpdate.current = true;
      lastAppliedRemoteTimestampRef.current = storedUpdatedAt || Date.now();

      if (savedH) {
        const parsedH = JSON.parse(savedH);
        const nextH = isSignedInPartition ? sanitizeDatasetForSheet({ horizons: parsedH, projects: [], actions: [], reviews: [] }).horizons : parsedH;
        horizonItemsRef.current = nextH;
        setHorizonItems(nextH);
      }
      if (savedP) {
        const parsedP = JSON.parse(savedP);
        const nextP = isSignedInPartition ? sanitizeDatasetForSheet({ horizons: [], projects: parsedP, actions: [], reviews: [] }).projects : parsedP;
        projectsRef.current = nextP;
        setProjects(nextP);
      }
      if (savedA) {
        const parsedA = normalizeActions(JSON.parse(savedA));
        const nextA = isSignedInPartition ? sanitizeDatasetForSheet({ horizons: [], projects: [], actions: parsedA, reviews: [] }).actions : parsedA;
        actionsRef.current = nextA;
        setActions(nextA);
      }
      if (savedR) {
        const parsedR = JSON.parse(savedR);
        const nextR = isSignedInPartition ? sanitizeDatasetForSheet({ horizons: [], projects: [], actions: [], reviews: parsedR }).reviews : parsedR;
        reviewsRef.current = nextR;
        setReviews(nextR);
      }
      if (savedSync) setLastSyncTime(new Date(savedSync));
      if (savedSheetId) setSheetId(savedSheetId);
      if (savedSheetTitle) setSheetTitle(savedSheetTitle);
      if (savedSheetUrl) setSheetUrl(savedSheetUrl);

      setTimeout(() => {
        isApplyingExternalUpdate.current = false;
      }, 100);
    } catch (e) {
      console.warn('Error reading from localStorage cross-tab sync:', e);
    }
  }, [storageKey]);

  // Cross-Tab BroadcastChannel + Window Storage Events + Page Focus & Visibility Listeners
  useEffect(() => {
    // 1. BroadcastChannel setup (zero-latency message bus for active tabs)
    try {
      if (typeof window !== 'undefined' && 'BroadcastChannel' in window) {
        const channel = new BroadcastChannel(CROSS_TAB_CHANNEL_NAME);
        broadcastChannelRef.current = channel;

        channel.onmessage = (event) => {
          const msg = event.data;
          if (!msg || msg.senderId === tabSessionId.current) return;

          if (msg.type === 'DATA_UPDATE' && msg.storageKey === storageKey) {
            const incomingTimestamp = msg.timestamp || Date.now();
            if (
              incomingTimestamp <= lastLocalMutationTimestampRef.current &&
              lastLocalMutationTimestampRef.current > lastAppliedRemoteTimestampRef.current
            ) {
              return;
            }

            isApplyingExternalUpdate.current = true;
            lastAppliedRemoteTimestampRef.current = incomingTimestamp;
            const isSignedInPartition = storageKey.includes('_user_');

            if (msg.data.horizons) {
              const nextH = isSignedInPartition
                ? sanitizeDatasetForSheet({ horizons: msg.data.horizons, projects: [], actions: [], reviews: [] }).horizons
                : msg.data.horizons;
              horizonItemsRef.current = nextH;
              setHorizonItems(nextH);
            }
            if (msg.data.projects) {
              const nextP = isSignedInPartition
                ? sanitizeDatasetForSheet({ horizons: [], projects: msg.data.projects, actions: [], reviews: [] }).projects
                : msg.data.projects;
              projectsRef.current = nextP;
              setProjects(nextP);
            }
            if (msg.data.actions) {
              const nextA = isSignedInPartition
                ? sanitizeDatasetForSheet({ horizons: [], projects: [], actions: msg.data.actions, reviews: [] }).actions
                : msg.data.actions;
              actionsRef.current = nextA;
              setActions(nextA);
            }
            if (msg.data.reviews) {
              const nextR = isSignedInPartition
                ? sanitizeDatasetForSheet({ horizons: [], projects: [], actions: [], reviews: msg.data.reviews }).reviews
                : msg.data.reviews;
              reviewsRef.current = nextR;
              setReviews(nextR);
            }
            if (msg.data.lastSyncTime) setLastSyncTime(new Date(msg.data.lastSyncTime));
            if (msg.data.sheetId) setSheetId(msg.data.sheetId);
            if (msg.data.sheetTitle) setSheetTitle(msg.data.sheetTitle);
            if (msg.data.sheetUrl) setSheetUrl(msg.data.sheetUrl);

            setTimeout(() => {
              isApplyingExternalUpdate.current = false;
            }, 100);
          }
        };
      }
    } catch (e) {
      console.warn('BroadcastChannel not supported:', e);
    }

    // 2. Storage event listener (fires across tabs/windows of the same domain on localStorage updates)
    const handleStorageEvent = (event: StorageEvent) => {
      if (!event.key || event.key.startsWith(storageKey)) {
        if (event.key === `${storageKey}_sync_event` && event.newValue) {
          try {
            const parsed = JSON.parse(event.newValue);
            if (parsed.senderId === tabSessionId.current) return;
          } catch {}
        }
        loadLatestFromLocalStorage();
      }
    };
    window.addEventListener('storage', handleStorageEvent);

    // 3. Tab visibility change & window focus listeners (instantly sync when user switches tabs/pages)
    const handleVisibilityOrFocus = () => {
      if (document.visibilityState === 'hidden') return;
      loadLatestFromLocalStorage();
    };
    document.addEventListener('visibilitychange', handleVisibilityOrFocus);
    window.addEventListener('focus', handleVisibilityOrFocus);

    return () => {
      if (broadcastChannelRef.current) {
        broadcastChannelRef.current.close();
        broadcastChannelRef.current = null;
      }
      window.removeEventListener('storage', handleStorageEvent);
      document.removeEventListener('visibilitychange', handleVisibilityOrFocus);
      window.removeEventListener('focus', handleVisibilityOrFocus);
    };
  }, [storageKey, loadLatestFromLocalStorage]);

  // Sync state to current user's localStorage partition & broadcast to other tabs
  useEffect(() => {
    try {
      localStorage.setItem(`${storageKey}_horizons`, JSON.stringify(horizonItems));
      localStorage.setItem(`${storageKey}_projects`, JSON.stringify(projects));
      localStorage.setItem(`${storageKey}_actions`, JSON.stringify(actions));
      localStorage.setItem(`${storageKey}_reviews`, JSON.stringify(reviews));

      if (lastSyncTime) {
        localStorage.setItem(`${storageKey}_lastSyncTime`, lastSyncTime.toISOString());
      } else {
        localStorage.removeItem(`${storageKey}_lastSyncTime`);
      }
      if (sheetId) {
        localStorage.setItem(`${storageKey}_sheetId`, sheetId);
      } else {
        localStorage.removeItem(`${storageKey}_sheetId`);
      }
      if (sheetTitle) {
        localStorage.setItem(`${storageKey}_sheetTitle`, sheetTitle);
      }
      if (sheetUrl) {
        localStorage.setItem(`${storageKey}_sheetUrl`, sheetUrl);
      } else {
        localStorage.removeItem(`${storageKey}_sheetUrl`);
      }

      // Broadcast changes only if this was an active local change (not triggered by remote/external sync)
      if (
        !isApplyingExternalUpdate.current &&
        lastLocalMutationTimestampRef.current > lastAppliedRemoteTimestampRef.current
      ) {
        const now = Date.now();
        localStorage.setItem(`${storageKey}_updated_at`, String(now));
        localStorage.setItem(
          `${storageKey}_sync_event`,
          JSON.stringify({
            senderId: tabSessionId.current,
            timestamp: now,
          })
        );

        if (broadcastChannelRef.current) {
          broadcastChannelRef.current.postMessage({
            type: 'DATA_UPDATE',
            senderId: tabSessionId.current,
            storageKey,
            timestamp: now,
            data: {
              horizons: horizonItems,
              projects,
              actions,
              reviews,
              lastSyncTime: lastSyncTime?.toISOString(),
              sheetId,
              sheetTitle,
              sheetUrl,
            },
          });
        }
      }
    } catch (e) {
      console.error('Failed to save to localStorage / broadcast:', e);
    }
  }, [horizonItems, projects, actions, reviews, lastSyncTime, sheetId, sheetTitle, sheetUrl, storageKey]);

  // Multi-Device Tombstone Tracking for Deletions
  const tombstonesRef = useRef<Map<string, number>>(new Map());

  const getTombstoneKey = (email?: string) => 
    `gtd_tombstones_${email ? encodeURIComponent(email) : 'guest'}`;

  const loadTombstones = useCallback((email?: string) => {
    try {
      const raw = localStorage.getItem(getTombstoneKey(email));
      if (raw) {
        const parsed = JSON.parse(raw);
        const map = new Map<string, number>();
        const cutoff = Date.now() - 30 * 24 * 60 * 60 * 1000; // retain tombstones for 30 days
        for (const [id, time] of Object.entries(parsed)) {
          if (Number(time) > cutoff) {
            map.set(id, Number(time));
          }
        }
        tombstonesRef.current = map;
        return;
      }
    } catch (e) {
      console.warn('Error loading tombstones:', e);
    }
    tombstonesRef.current = new Map();
  }, []);

  const saveTombstones = useCallback((email?: string) => {
    try {
      const obj: Record<string, number> = {};
      for (const [id, time] of tombstonesRef.current.entries()) {
        obj[id] = time;
      }
      localStorage.setItem(getTombstoneKey(email), JSON.stringify(obj));
    } catch (e) {
      console.warn('Error saving tombstones:', e);
    }
  }, []);

  const recordTombstone = useCallback((id: string) => {
    tombstonesRef.current.set(id, Date.now());
    saveTombstones(user?.email);
  }, [user?.email, saveTombstones]);

  // Load initial tombstones on mount
  useEffect(() => {
    loadTombstones(user?.email);
  }, [user?.email, loadTombstones]);

  // Handle User Partition Switching
  const loadUserPartition = useCallback((userEmail?: string) => {
    loadTombstones(userEmail);
    const isSignedInUser = Boolean(userEmail);
    const key = userEmail 
      ? `${LOCAL_STORAGE_KEY_PREFIX}_user_${encodeURIComponent(userEmail)}`
      : `${LOCAL_STORAGE_KEY_PREFIX}_guest`;

    try {
      const savedH = localStorage.getItem(`${key}_horizons`);
      const savedP = localStorage.getItem(`${key}_projects`);
      const savedA = localStorage.getItem(`${key}_actions`);
      const savedR = localStorage.getItem(`${key}_reviews`);
      const savedSync = localStorage.getItem(`${key}_lastSyncTime`);
      const savedSheetId = localStorage.getItem(`${key}_sheetId`);
      const savedSheetTitle = localStorage.getItem(`${key}_sheetTitle`);
      const savedSheetUrl = localStorage.getItem(`${key}_sheetUrl`);

      const hasSavedData = Boolean(savedH || savedP || savedA || savedR);

      let nextHorizons: HorizonItem[];
      let nextProjects: GTDProject[];
      let nextActions: GTDAction[];
      let nextReviews: WeeklyReviewRecord[];

      if (isSignedInUser) {
        const sanitized = sanitizeDatasetForSheet({
          horizons: savedH ? JSON.parse(savedH) : [],
          projects: savedP ? JSON.parse(savedP) : [],
          actions: savedA ? normalizeActions(JSON.parse(savedA)) : [],
          reviews: savedR ? JSON.parse(savedR) : [],
        });
        nextHorizons = sanitized.horizons;
        nextProjects = sanitized.projects;
        nextActions = sanitized.actions;
        nextReviews = sanitized.reviews;
      } else {
        nextHorizons = savedH ? JSON.parse(savedH) : INITIAL_HORIZON_ITEMS;
        nextProjects = savedP ? JSON.parse(savedP) : INITIAL_PROJECTS;
        nextActions = savedA ? normalizeActions(JSON.parse(savedA)) : INITIAL_ACTIONS;
        nextReviews = savedR ? JSON.parse(savedR) : INITIAL_REVIEWS;
      }

      const nextSyncTime = savedSync ? new Date(savedSync) : null;
      const nextSheetId = savedSheetId || null;
      const nextSheetTitle = savedSheetTitle || DEFAULT_SPREADSHEET_TITLE;
      const nextSheetUrl = savedSheetUrl || null;

      isApplyingExternalUpdate.current = true;
      lastAppliedRemoteTimestampRef.current = Date.now();
      horizonItemsRef.current = nextHorizons;
      projectsRef.current = nextProjects;
      actionsRef.current = nextActions;
      reviewsRef.current = nextReviews;

      setHorizonItems(nextHorizons);
      setProjects(nextProjects);
      setActions(nextActions);
      setReviews(nextReviews);
      setLastSyncTime(nextSyncTime);
      setSheetId(nextSheetId);
      setSheetTitle(nextSheetTitle);
      setSheetUrl(nextSheetUrl);

      setTimeout(() => {
        isApplyingExternalUpdate.current = false;
      }, 200);

      return {
        horizons: nextHorizons,
        projects: nextProjects,
        actions: nextActions,
        reviews: nextReviews,
        lastSyncTime: nextSyncTime,
        sheetId: nextSheetId,
        sheetTitle: nextSheetTitle,
        sheetUrl: nextSheetUrl,
        hasSavedData,
      };
    } catch (e) {
      console.error('Error loading partition:', e);
      return {
        horizons: [],
        projects: [],
        actions: [],
        reviews: [],
        lastSyncTime: null,
        sheetId: null,
        sheetTitle: DEFAULT_SPREADSHEET_TITLE,
        sheetUrl: null,
        hasSavedData: false,
      };
    }
  }, [loadTombstones]);

  // Fetch available spreadsheets from Google Drive
  const refreshAvailableSheets = useCallback(async (
    customUser?: GoogleUser | null,
    activeSheetId?: string | null,
    interactive = false
  ) => {
    let activeUser = customUser || user;
    if (!activeUser) return;
    if (!activeUser.accessToken || activeUser.isExpired || !isTokenValid(activeUser)) {
      if (!interactive) return;
      const renewed = await ensureValidGoogleSession(true);
      if (!renewed || !renewed.accessToken || !isTokenValid(renewed)) return;
      activeUser = renewed;
      setUser(renewed);
    }
    const currentId = activeSheetId !== undefined ? activeSheetId : sheetId;

    setIsFetchingSheets(true);
    try {
      const files = await listGoogleSpreadsheets(activeUser.accessToken);
      setAvailableSheets(
        files.map((f) => ({
          ...f,
          isCurrent: f.id === currentId,
        }))
      );
    } catch (e) {
      console.warn('Could not list Google Spreadsheets:', e);
    } finally {
      setIsFetchingSheets(false);
    }
  }, [user, sheetId]);

  // Offline Sync Actions
  const syncToOfflineNow = useCallback(async () => {
    const now = new Date();
    setLastOfflineSyncTime(now);
    localStorage.setItem('gtd_last_offline_sync_time', now.toISOString());

    if (linkedFileHandleRef.current) {
      const dataPayload = {
        version: '2.0',
        syncedAt: now.toISOString(),
        mode: 'offline',
        horizonItems: horizonItemsRef.current,
        projects: projectsRef.current,
        actions: actionsRef.current,
        reviews: reviewsRef.current,
      };
      await writeDataToFileHandle(linkedFileHandleRef.current, dataPayload);
    }
  }, []);

  const setSyncMode = useCallback((mode: SyncMode) => {
    syncModeRef.current = mode;
    setSyncModeState(mode);
    localStorage.setItem('gtd_sync_mode', mode);
    if (mode === 'offline') {
      const now = new Date();
      setLastOfflineSyncTime(now);
      localStorage.setItem('gtd_last_offline_sync_time', now.toISOString());
    } else if (mode === 'cloud') {
      if (user?.accessToken && !user.isExpired) {
        setTimeout(() => {
          if (syncToSheetRef.current) syncToSheetRef.current({ interactive: false });
        }, 100);
      }
    }
  }, [user]);

  const linkLocalFile = useCallback(async (): Promise<boolean> => {
    try {
      const result = await linkLocalJsonFile();
      if (!result) return false;

      linkedFileHandleRef.current = result.handle;
      setLinkedFileName(result.fileName);
      localStorage.setItem('gtd_linked_file_name', result.fileName);

      if (result.data && (result.data.actions || result.data.projects)) {
        if (result.data.horizonItems) setHorizonItems(result.data.horizonItems);
        if (result.data.projects) setProjects(result.data.projects);
        if (result.data.actions) setActions(result.data.actions);
        if (result.data.reviews) setReviews(result.data.reviews);
      } else {
        const dataPayload = {
          version: '2.0',
          syncedAt: new Date().toISOString(),
          mode: 'offline',
          horizonItems: horizonItemsRef.current,
          projects: projectsRef.current,
          actions: actionsRef.current,
          reviews: reviewsRef.current,
        };
        await writeDataToFileHandle(result.handle, dataPayload);
      }

      const now = new Date();
      setLastOfflineSyncTime(now);
      localStorage.setItem('gtd_last_offline_sync_time', now.toISOString());
      return true;
    } catch (err) {
      console.error('Failed to link local file:', err);
      return false;
    }
  }, []);

  const unlinkLocalFile = useCallback(() => {
    linkedFileHandleRef.current = null;
    setLinkedFileName(null);
    localStorage.removeItem('gtd_linked_file_name');
  }, []);

  const exportCSV = useCallback((type: 'all' | 'actions' | 'projects' | 'horizons') => {
    const dateStr = new Date().toISOString().split('T')[0];
    const liveActions = actionsRef.current;
    const liveProjects = projectsRef.current;
    const liveHorizons = horizonItemsRef.current;
    const liveReviews = reviewsRef.current;

    if (type === 'actions') {
      const csv = generateActionsCSV(liveActions, liveProjects);
      triggerFileDownload(csv, `gtd-actions-${dateStr}.csv`, 'text/csv;charset=utf-8');
    } else if (type === 'projects') {
      const csv = generateProjectsCSV(liveProjects, liveHorizons);
      triggerFileDownload(csv, `gtd-projects-${dateStr}.csv`, 'text/csv;charset=utf-8');
    } else if (type === 'horizons') {
      const csv = generateHorizonsCSV(liveHorizons);
      triggerFileDownload(csv, `gtd-horizons-${dateStr}.csv`, 'text/csv;charset=utf-8');
    } else {
      const csv = generateAllInOneCSV(liveActions, liveProjects, liveHorizons, liveReviews);
      triggerFileDownload(csv, `gtd-master-spreadsheet-${dateStr}.csv`, 'text/csv;charset=utf-8');
    }
    const now = new Date();
    setLastOfflineSyncTime(now);
    localStorage.setItem('gtd_last_offline_sync_time', now.toISOString());
  }, []);

  const importCSV = useCallback((csvText: string) => {
    const result = parseAndImportCSV(csvText, projects);
    if (!result.success) {
      return { success: false, message: result.message };
    }

    if (result.type === 'actions' && result.importedActions) {
      setActions((prev) => {
        const next = [...result.importedActions!, ...prev];
        syncImmediateLocalChange({ actions: next });
        return next;
      });
      const now = new Date();
      setLastOfflineSyncTime(now);
      localStorage.setItem('gtd_last_offline_sync_time', now.toISOString());
      return { success: true, message: result.message };
    }

    if (result.type === 'projects' && result.importedProjects) {
      setProjects((prev) => {
        const next = [...result.importedProjects!, ...prev];
        syncImmediateLocalChange({ projects: next });
        return next;
      });
      const now = new Date();
      setLastOfflineSyncTime(now);
      localStorage.setItem('gtd_last_offline_sync_time', now.toISOString());
      return { success: true, message: result.message };
    }

    return { success: false, message: 'Unrecognized CSV format.' };
  }, [projects]);

  // Sync to Google Sheets with Safe Multi-Device Conflict Detection
  const syncToSheetRef = useRef<((options?: { interactive?: boolean }) => Promise<void>) | null>(null);
  const isSyncInProgressRef = useRef<boolean>(false);

  const syncNow = useCallback(async (options?: { interactive?: boolean }) => {
    const interactive = options?.interactive ?? true;

    if (syncModeRef.current === 'offline') {
      await syncToOfflineNow();
      return;
    }

    if (!user) {
      return;
    }

    let activeUser = user;
    if (activeUser.isExpired || !isTokenValid(activeUser)) {
      try {
        const renewed = await ensureValidGoogleSession(interactive);
        if (renewed && !renewed.isExpired && isTokenValid(renewed)) {
          activeUser = renewed;
          setUser(renewed);
          setSyncError(null);
          setAuthError(null);
        } else {
          if (!interactive) {
            setUser((prev) => {
              if (!prev) return null;
              const updated = { ...prev, isExpired: true };
              saveGoogleUser(updated);
              return updated;
            });
          } else {
            setSyncError('Google sync paused. Click Resume Sync to reconnect.');
            setAuthError('Please reconnect your Google account to resume syncing.');
          }
          return;
        }
      } catch (err: any) {
        if (err?.isCancellation) {
          setAuthError('Sign-in was cancelled. Click Resume Sync whenever you are ready.');
        } else {
          setSyncError(err?.message || 'Unable to renew Google session.');
          setAuthError(err?.message || 'Unable to renew Google session.');
        }
        return;
      }
    }

    if (isSyncInProgressRef.current) {
      return;
    }

    const syncStartedAt = Date.now();
    isSyncInProgressRef.current = true;
    setIsSyncing(true);
    setSyncError(null);

    try {
      let targetSheetId = sheetId;
      let targetSheetTitle = sheetTitle || DEFAULT_SPREADSHEET_TITLE;

      if (!targetSheetId) {
        const sheetMeta = await findOrCreateGTDSpreadsheet(activeUser.accessToken, activeUser.email);
        targetSheetId = sheetMeta.spreadsheetId;
        targetSheetTitle = sheetMeta.title;
        setSheetId(sheetMeta.spreadsheetId);
        setSheetUrl(sheetMeta.spreadsheetUrl);
        setSheetTitle(sheetMeta.title);
      }

      // Always read the live in-memory dataset and strip any sample items
      const rawLocal = {
        horizons: horizonItemsRef.current,
        projects: projectsRef.current,
        actions: actionsRef.current,
        reviews: reviewsRef.current,
      };
      let payloadData = sanitizeDatasetForSheet(rawLocal);
      const hadSampleItemsInState =
        payloadData.horizons.length !== rawLocal.horizons.length ||
        payloadData.projects.length !== rawLocal.projects.length ||
        payloadData.actions.length !== rawLocal.actions.length ||
        payloadData.reviews.length !== rawLocal.reviews.length;

      // 1. Fetch remote dataset from Google Sheet
      const remoteDataset = await fetchGTDDataFromSheet(activeUser.accessToken, targetSheetId);

      if (remoteDataset && remoteDataset.sheetExists) {
        // 2. Intelligent merge of remote sheet data with local dataset
        const { merged, remoteChangesCount } = mergeGTDDatasets(
          payloadData,
          remoteDataset,
          lastSyncTime,
          tombstonesRef.current
        );

        // Protect ONLY local edits or items that were created/modified while the network fetch was in-flight
        const currentActions = actionsRef.current;
        const currentProjects = projectsRef.current;
        const currentHorizons = horizonItemsRef.current;
        const currentReviews = reviewsRef.current;

        const safeTimestamp = (val?: string) => {
          if (!val) return 0;
          const t = new Date(val).getTime();
          return Number.isFinite(t) ? t : 0;
        };

        const resolvedActions = merged.actions.map((m) => {
          const localMatch = currentActions.find((c) => c.id === m.id);
          if (localMatch) {
            const localTime = Math.max(
              safeTimestamp(localMatch.updatedAt),
              safeTimestamp(localMatch.completedAt)
            );
            if (localTime >= syncStartedAt) {
              return localMatch;
            }
          }
          return m;
        });
        for (const c of currentActions) {
          if (
            !isInitialSampleAction(c) &&
            !tombstonesRef.current.has(c.id) &&
            !resolvedActions.some((r) => r.id === c.id)
          ) {
            const localTime = Math.max(
              safeTimestamp(c.updatedAt),
              safeTimestamp(c.completedAt),
              safeTimestamp(c.createdAt)
            );
            if (localTime >= syncStartedAt) {
              resolvedActions.push(c);
            }
          }
        }

        const resolvedProjects = merged.projects.map((m) => {
          const localMatch = currentProjects.find((c) => c.id === m.id);
          if (localMatch) {
            const localTime = Math.max(
              safeTimestamp(localMatch.updatedAt),
              safeTimestamp(localMatch.completedAt)
            );
            if (localTime >= syncStartedAt) {
              return localMatch;
            }
          }
          return m;
        });
        for (const c of currentProjects) {
          if (
            !isInitialSampleProject(c) &&
            !tombstonesRef.current.has(c.id) &&
            !resolvedProjects.some((r) => r.id === c.id)
          ) {
            const localTime = Math.max(
              safeTimestamp(c.updatedAt),
              safeTimestamp(c.completedAt),
              safeTimestamp(c.createdAt)
            );
            if (localTime >= syncStartedAt) {
              resolvedProjects.push(c);
            }
          }
        }

        const resolvedHorizons = merged.horizons.map((m) => {
          const localMatch = currentHorizons.find((c) => c.id === m.id);
          if (localMatch) {
            const localTime = Math.max(
              safeTimestamp(localMatch.updatedAt),
              safeTimestamp(localMatch.lastReviewedAt)
            );
            if (localTime >= syncStartedAt) {
              return localMatch;
            }
          }
          return m;
        });
        for (const c of currentHorizons) {
          if (
            !isInitialSampleHorizon(c) &&
            !tombstonesRef.current.has(c.id) &&
            !resolvedHorizons.some((r) => r.id === c.id)
          ) {
            const localTime = Math.max(
              safeTimestamp(c.updatedAt),
              safeTimestamp(c.lastReviewedAt),
              safeTimestamp(c.createdAt)
            );
            if (localTime >= syncStartedAt) {
              resolvedHorizons.push(c);
            }
          }
        }

        const resolvedReviews = merged.reviews.slice();
        for (const c of currentReviews) {
          if (
            !isInitialSampleReview(c) &&
            !tombstonesRef.current.has(c.id) &&
            !resolvedReviews.some((r) => r.id === c.id)
          ) {
            const localTime = safeTimestamp(c.completedAt);
            if (localTime >= syncStartedAt) {
              resolvedReviews.push(c);
            }
          }
        }

        payloadData = {
          horizons: resolvedHorizons,
          projects: resolvedProjects,
          actions: resolvedActions,
          reviews: resolvedReviews,
        };

        const stateChanged =
          remoteChangesCount > 0 ||
          hadSampleItemsInState ||
          resolvedActions.length !== currentActions.length ||
          resolvedProjects.length !== currentProjects.length ||
          resolvedHorizons.length !== currentHorizons.length ||
          resolvedReviews.length !== currentReviews.length;

        // If remote had updates from other devices or sample/deleted items were cleaned up, update local state safely
        if (stateChanged) {
          isApplyingExternalUpdate.current = true;
          lastAppliedRemoteTimestampRef.current = Date.now();
          horizonItemsRef.current = resolvedHorizons;
          projectsRef.current = resolvedProjects;
          actionsRef.current = resolvedActions;
          reviewsRef.current = resolvedReviews;

          setHorizonItems(resolvedHorizons);
          setProjects(resolvedProjects);
          setActions(resolvedActions);
          setReviews(resolvedReviews);
          setTimeout(() => {
            isApplyingExternalUpdate.current = false;
          }, 200);

          if (remoteChangesCount > 0) {
            setSyncConflictNotice({
              message: `Fetched and integrated ${remoteChangesCount} update${remoteChangesCount > 1 ? 's' : ''} from Google Sheet.`,
              remoteTime: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
              changesCount: remoteChangesCount,
            });
          }
        }
      }

      // 3. Write unified data to the sheet in the background
      const res = await saveGTDDataToSheet(
        activeUser.accessToken, 
        targetSheetId, 
        activeUser.email, 
        payloadData, 
        targetSheetTitle
      );

      setLastSyncTime(new Date(res.syncedAt));
      setSheetUrl(res.spreadsheetUrl);
      setSyncError(null);

      // If user performed further local changes while sync was processing, queue next background sync
      if (lastLocalMutationTimestampRef.current > syncStartedAt) {
        if (debounceTimer.current) clearTimeout(debounceTimer.current);
        debounceTimer.current = setTimeout(() => {
          if (syncToSheetRef.current && !isSyncInProgressRef.current) {
            syncToSheetRef.current({ interactive: false });
          }
        }, 2500);
      }
    } catch (err: any) {
      console.error('Google Sheets Sync failed:', err);
      const isAuthProblem =
        err instanceof GoogleApiAuthError ||
        err?.isAuthError ||
        err?.status === 401 ||
        err?.message?.includes('401') ||
        err?.message?.includes('UNAUTHENTICATED') ||
        err?.message?.includes('invalid credentials') ||
        err?.message?.includes('invalid authentication credentials');

      if (isAuthProblem) {
        setSyncError('Google sync paused. Click Resume Sync to reconnect.');
        setAuthError('Your Google session needs a quick refresh to resume syncing.');
        setUser((prev) => {
          if (!prev) return null;
          const updated = { ...prev, accessToken: '', isExpired: true };
          saveGoogleUser(updated);
          return updated;
        });
      } else {
        setSyncError(err.message || 'Failed to sync to Google Sheets');
      }
    } finally {
      setIsSyncing(false);
      isSyncInProgressRef.current = false;
    }
  }, [user, sheetId, sheetTitle, lastSyncTime, syncToOfflineNow]);

  syncToSheetRef.current = syncNow;

  // Debounced auto-sync to Google Sheets on data mutations
  const isInitialMount = useRef(true);

  useEffect(() => {
    if (isInitialMount.current) {
      isInitialMount.current = false;
      return;
    }

    if (syncMode === 'offline') {
      if (debounceTimer.current) {
        clearTimeout(debounceTimer.current);
      }
      debounceTimer.current = setTimeout(() => {
        syncToOfflineNow();
      }, 1500);
      return () => {
        if (debounceTimer.current) clearTimeout(debounceTimer.current);
      };
    }

    if (!autoSyncEnabled) return;
    if (!user?.accessToken || user?.isExpired || !isTokenValid(user)) return;
    if (isApplyingExternalUpdate.current || isSyncInProgressRef.current) return;

    if (debounceTimer.current) {
      clearTimeout(debounceTimer.current);
    }

    debounceTimer.current = setTimeout(() => {
      if (syncToSheetRef.current && !isSyncInProgressRef.current) {
        syncToSheetRef.current({ interactive: false });
      }
    }, 2500);

    return () => {
      if (debounceTimer.current) clearTimeout(debounceTimer.current);
    };
  }, [horizonItems, projects, actions, reviews, user?.accessToken, user?.isExpired, autoSyncEnabled, syncMode, syncToOfflineNow]);

  // Startup Sync: When a signed-in user opens or returns to the app, pull changes from Google Sheet
  useEffect(() => {
    if (hasPerformedStartupSync.current) return;
    if (syncMode === 'offline') return;
    if (!user?.accessToken || user?.isExpired || !isTokenValid(user)) return;

    hasPerformedStartupSync.current = true;
    const timer = setTimeout(() => {
      if (syncToSheetRef.current && !isSyncInProgressRef.current) {
        syncToSheetRef.current({ interactive: false });
      }
    }, 600);

    return () => clearTimeout(timer);
  }, [user?.email, user?.accessToken, user?.isExpired, syncMode]);

  // Multi-Device Background Sync Listeners:
  // 1. Regular periodic check (every 45s) using lightweight metadata check
  // 2. Full periodic sync fallback every 3 minutes
  // 3. Immediate check when window or tab gains focus / becomes visible
  // 4. Immediate check when device reconnects to network
  useEffect(() => {
    if (syncMode === 'offline') return;
    if (!autoSyncEnabled) return;
    if (!user?.accessToken || user?.isExpired || !isTokenValid(user)) return;

    // Periodic check (every 45 seconds) using lightweight metadata
    const checkInterval = setInterval(async () => {
      if (isSyncInProgressRef.current) return;
      if (!user?.accessToken || user?.isExpired || !isTokenValid(user)) return;

      try {
        const targetSheetId = sheetId;
        if (targetSheetId) {
          const meta = await checkRemoteSheetMetadata(user.accessToken, targetSheetId);
          if (meta && meta.lastSyncedAt) {
            const remoteTime = new Date(meta.lastSyncedAt).getTime();
            const localTime = lastSyncTime ? new Date(lastSyncTime).getTime() : 0;
            // If remote sheet was synced from another device more recently than this device's last sync
            if (remoteTime > localTime) {
              if (syncToSheetRef.current && !isSyncInProgressRef.current) {
                await syncToSheetRef.current({ interactive: false });
              }
            }
          }
        }
      } catch (e) {
        console.warn('Periodic sheet check notice:', e);
      }
    }, 45000);

    // Full periodic sync fallback every 3 minutes (catches external edits even if Meta was unchanged)
    const fullFallbackInterval = setInterval(() => {
      if (syncToSheetRef.current && !isSyncInProgressRef.current) {
        syncToSheetRef.current({ interactive: false });
      }
    }, 180000);

    // Window focus / visibility change handler: sync when returning to the tab
    const handleVisibilityOrFocus = () => {
      if (document.visibilityState === 'hidden') return;
      if (!user?.accessToken || user?.isExpired || !isTokenValid(user)) return;
      if (isSyncInProgressRef.current) return;

      const now = Date.now();
      const lastSync = lastSyncTime ? new Date(lastSyncTime).getTime() : 0;
      // If at least 15 seconds have elapsed since last sync, pull new changes
      if (now - lastSync > 15000) {
        if (syncToSheetRef.current && !isSyncInProgressRef.current) {
          syncToSheetRef.current({ interactive: false });
        }
      }
    };

    // Online event handler: sync as soon as network returns
    const handleOnline = () => {
      if (syncToSheetRef.current && !isSyncInProgressRef.current) {
        syncToSheetRef.current({ interactive: false });
      }
    };

    window.addEventListener('focus', handleVisibilityOrFocus);
    document.addEventListener('visibilitychange', handleVisibilityOrFocus);
    window.addEventListener('online', handleOnline);

    return () => {
      clearInterval(checkInterval);
      clearInterval(fullFallbackInterval);
      window.removeEventListener('focus', handleVisibilityOrFocus);
      document.removeEventListener('visibilitychange', handleVisibilityOrFocus);
      window.removeEventListener('online', handleOnline);
    };
  }, [user?.accessToken, user?.isExpired, sheetId, lastSyncTime, autoSyncEnabled, syncMode]);

  // Helper to cleanly apply a sheet dataset to React state, refs, and localStorage without leaking previous/sample items
  const applyRemoteDataset = useCallback((
    activeUserEmail: string,
    targetSheetId: string,
    targetSheetTitle: string,
    targetSheetUrl: string,
    dataset: {
      horizons: HorizonItem[];
      projects: GTDProject[];
      actions: GTDAction[];
      reviews: WeeklyReviewRecord[];
    },
    syncedAtDate: Date
  ) => {
    const key = `${LOCAL_STORAGE_KEY_PREFIX}_user_${encodeURIComponent(activeUserEmail)}`;
    const nextHorizons = dataset.horizons || [];
    const nextProjects = dataset.projects || [];
    const nextActions = normalizeActions(dataset.actions || []);
    const nextReviews = dataset.reviews || [];

    // Clear tombstones & conflict notices from any previous sheet
    tombstonesRef.current = new Map();
    saveTombstones(activeUserEmail);
    setSyncConflictNotice(null);

    isApplyingExternalUpdate.current = true;
    lastAppliedRemoteTimestampRef.current = Date.now();

    horizonItemsRef.current = nextHorizons;
    projectsRef.current = nextProjects;
    actionsRef.current = nextActions;
    reviewsRef.current = nextReviews;

    setSheetId(targetSheetId);
    setSheetTitle(targetSheetTitle);
    setSheetUrl(targetSheetUrl);
    setHorizonItems(nextHorizons);
    setProjects(nextProjects);
    setActions(nextActions);
    setReviews(nextReviews);
    setLastSyncTime(syncedAtDate);

    try {
      localStorage.setItem(`${key}_horizons`, JSON.stringify(nextHorizons));
      localStorage.setItem(`${key}_projects`, JSON.stringify(nextProjects));
      localStorage.setItem(`${key}_actions`, JSON.stringify(nextActions));
      localStorage.setItem(`${key}_reviews`, JSON.stringify(nextReviews));
      localStorage.setItem(`${key}_sheetId`, targetSheetId);
      localStorage.setItem(`${key}_sheetTitle`, targetSheetTitle);
      localStorage.setItem(`${key}_sheetUrl`, targetSheetUrl);
      localStorage.setItem(`${key}_lastSyncTime`, syncedAtDate.toISOString());
    } catch (e) {
      console.warn('Error persisting sheet dataset to localStorage:', e);
    }

    setTimeout(() => {
      isApplyingExternalUpdate.current = false;
    }, 200);
  }, [saveTombstones]);

  // Switch Active Spreadsheet (replaces app state unconditionally with chosen sheet's contents)
  const switchSpreadsheet = useCallback(async (newSheetId: string, customTitle?: string) => {
    const activeUser = await ensureValidGoogleSession(true);
    if (!activeUser?.accessToken || activeUser?.isExpired || !isTokenValid(activeUser)) return;
    if (activeUser !== user) setUser(activeUser);

    if (debounceTimer.current) {
      clearTimeout(debounceTimer.current);
    }

    isSyncInProgressRef.current = true;
    setIsSyncing(true);
    setSyncError(null);

    try {
      const details = await getSpreadsheetDetails(activeUser.accessToken, newSheetId);
      const chosenTitle = customTitle || details.title || DEFAULT_SPREADSHEET_TITLE;

      // Ensure GTD tabs exist
      await setupGTDSheetsStructure(activeUser.accessToken, newSheetId, activeUser.email, details.sheets);

      // Load exact data from the chosen sheet (empty arrays if tabs are empty)
      const sheetData = await fetchGTDDataFromSheet(activeUser.accessToken, newSheetId);
      const syncedAt = sheetData?.lastSyncedAt
        ? new Date(Math.max(new Date(sheetData.lastSyncedAt).getTime(), Date.now()))
        : new Date();

      applyRemoteDataset(
        activeUser.email,
        newSheetId,
        chosenTitle,
        details.url,
        {
          horizons: sheetData?.horizons || [],
          projects: sheetData?.projects || [],
          actions: sheetData?.actions || [],
          reviews: sheetData?.reviews || [],
        },
        syncedAt
      );

      await refreshAvailableSheets(activeUser, newSheetId);
    } catch (err: any) {
      console.error('Error switching spreadsheet:', err);
      setSyncError(err.message || 'Failed to switch spreadsheet');
    } finally {
      setIsSyncing(false);
      isSyncInProgressRef.current = false;
    }
  }, [user, refreshAvailableSheets, applyRemoteDataset]);

  // Create a brand new named Google Spreadsheet
  const createNewSpreadsheet = useCallback(async (title: string) => {
    const activeUser = await ensureValidGoogleSession(true);
    if (!activeUser?.accessToken || activeUser?.isExpired || !isTokenValid(activeUser)) return;
    if (activeUser !== user) setUser(activeUser);

    if (debounceTimer.current) {
      clearTimeout(debounceTimer.current);
    }

    isSyncInProgressRef.current = true;
    setIsSyncing(true);
    setSyncError(null);

    try {
      const created = await createNamedGTDSpreadsheet(activeUser.accessToken, title, activeUser.email);

      // Strip any sample items so both the sheet and app state stay clean
      const sanitized = sanitizeDatasetForSheet({
        horizons: horizonItemsRef.current,
        projects: projectsRef.current,
        actions: actionsRef.current,
        reviews: reviewsRef.current,
      });

      const res = await saveGTDDataToSheet(
        activeUser.accessToken,
        created.spreadsheetId,
        activeUser.email,
        sanitized,
        created.title
      );

      applyRemoteDataset(
        activeUser.email,
        created.spreadsheetId,
        created.title,
        created.spreadsheetUrl,
        sanitized,
        new Date(res.syncedAt)
      );

      await refreshAvailableSheets(activeUser, created.spreadsheetId);
    } catch (err: any) {
      console.error('Error creating spreadsheet:', err);
      setSyncError(err.message || 'Failed to create new spreadsheet');
    } finally {
      setIsSyncing(false);
      isSyncInProgressRef.current = false;
    }
  }, [user, refreshAvailableSheets, applyRemoteDataset]);

  // Connect to an existing spreadsheet by URL or ID
  const connectExistingSpreadsheet = useCallback(async (urlOrId: string) => {
    const extractedId = extractSpreadsheetId(urlOrId);
    if (!extractedId) {
      setSyncError('Invalid Google Sheets URL or ID. Please check the link.');
      return;
    }

    await switchSpreadsheet(extractedId);
  }, [switchSpreadsheet]);

  // Load or reload from Google Sheet for a specific user (avoids stale closures on sign-in)
  const loadSheetForUser = useCallback(async (
    activeUser: GoogleUser,
    options?: {
      forceReplace?: boolean;
      overrideSheetId?: string | null;
      overrideSheetTitle?: string | null;
      overrideLastSyncTime?: Date | null;
      overrideLocalData?: {
        horizons: HorizonItem[];
        projects: GTDProject[];
        actions: GTDAction[];
        reviews: WeeklyReviewRecord[];
      };
      hasSavedData?: boolean;
    }
  ) => {
    if (!activeUser?.accessToken || activeUser?.isExpired || !isTokenValid(activeUser)) return;

    if (debounceTimer.current) {
      clearTimeout(debounceTimer.current);
    }

    isSyncInProgressRef.current = true;
    setIsSyncing(true);
    setSyncError(null);

    try {
      let targetSheetId = options?.overrideSheetId !== undefined ? options.overrideSheetId : sheetId;
      let targetSheetTitle = options?.overrideSheetTitle !== undefined ? options.overrideSheetTitle : sheetTitle;
      let targetSheetUrl = targetSheetId ? `https://docs.google.com/spreadsheets/d/${targetSheetId}/edit` : sheetUrl;
      let isNewSheet = false;

      if (!targetSheetId) {
        const sheetMeta = await findOrCreateGTDSpreadsheet(activeUser.accessToken, activeUser.email);
        targetSheetId = sheetMeta.spreadsheetId;
        targetSheetTitle = sheetMeta.title;
        targetSheetUrl = sheetMeta.spreadsheetUrl;
        isNewSheet = sheetMeta.isNew;
      }

      const sheetData = await fetchGTDDataFromSheet(activeUser.accessToken, targetSheetId);
      const effectiveTitle = targetSheetTitle || DEFAULT_SPREADSHEET_TITLE;
      const effectiveUrl = targetSheetUrl || `https://docs.google.com/spreadsheets/d/${targetSheetId}/edit`;
      const baselineSyncTime = options?.overrideLastSyncTime !== undefined ? options.overrideLastSyncTime : lastSyncTime;

      if (sheetData) {
        // On explicit "Reload from Sheet", first login on a device (no baseline sync), or existing sheet with no prior local sync:
        // replace local state directly with the Google Sheet's exact data.
        const shouldForceReplace =
          Boolean(options?.forceReplace) ||
          !baselineSyncTime ||
          options?.hasSavedData === false;

        if (shouldForceReplace || isNewSheet) {
          const nextDataset = {
            horizons: sheetData.horizons || [],
            projects: sheetData.projects || [],
            actions: sheetData.actions || [],
            reviews: sheetData.reviews || [],
          };
          applyRemoteDataset(
            activeUser.email,
            targetSheetId,
            effectiveTitle,
            effectiveUrl,
            nextDataset,
            new Date()
          );
        } else {
          // Reconnecting on a device that previously synced to this sheet:
          // merge offline local changes while stripping sample items and respecting remote deletions.
          const rawLocal = options?.overrideLocalData || {
            horizons: horizonItemsRef.current,
            projects: projectsRef.current,
            actions: actionsRef.current,
            reviews: reviewsRef.current,
          };
          const cleanLocal = sanitizeDatasetForSheet(rawLocal);
          const { merged, localChangesCount } = mergeGTDDatasets(
            cleanLocal,
            sheetData,
            baselineSyncTime,
            tombstonesRef.current
          );

          applyRemoteDataset(
            activeUser.email,
            targetSheetId,
            effectiveTitle,
            effectiveUrl,
            merged,
            new Date()
          );

          if (localChangesCount > 0) {
            await saveGTDDataToSheet(
              activeUser.accessToken,
              targetSheetId,
              activeUser.email,
              merged,
              effectiveTitle
            );
          }
        }
      }

      await refreshAvailableSheets(activeUser, targetSheetId);
    } catch (err: any) {
      console.error('Error connecting to user Google Sheet:', err);
      const isAuthProblem =
        err instanceof GoogleApiAuthError ||
        err?.isAuthError ||
        err?.status === 401 ||
        err?.message?.includes('401') ||
        err?.message?.includes('UNAUTHENTICATED') ||
        err?.message?.includes('invalid credentials') ||
        err?.message?.includes('invalid authentication credentials');

      if (isAuthProblem) {
        setSyncError('Google sync paused. Click Resume Sync to reconnect.');
        setAuthError('Your Google session needs a quick refresh to connect your Google Sheet.');
        setUser((prev) => {
          if (!prev) return null;
          const updated = { ...prev, accessToken: '', isExpired: true };
          saveGoogleUser(updated);
          return updated;
        });
      } else {
        setSyncError(err.message || 'Failed to connect to Google Sheet');
      }
    } finally {
      setIsSyncing(false);
      isSyncInProgressRef.current = false;
    }
  }, [sheetId, sheetTitle, sheetUrl, lastSyncTime, refreshAvailableSheets, applyRemoteDataset]);

  // Explicit force reload from Google Sheet button handler
  const reloadFromSheet = useCallback(async () => {
    const activeUser = await ensureValidGoogleSession(true);
    if (!activeUser?.accessToken || activeUser?.isExpired || !isTokenValid(activeUser)) return;
    if (activeUser !== user) setUser(activeUser);
    await loadSheetForUser(activeUser, { forceReplace: true });
  }, [user, loadSheetForUser]);

  // Sign in with Google
  const signInWithGoogle = async (promptConsent = false) => {
    setIsAuthLoading(true);
    setAuthError(null);

    try {
      const loggedUser = await requestGoogleLogin(promptConsent);
      if (debounceTimer.current) {
        clearTimeout(debounceTimer.current);
      }

      hasPerformedStartupSync.current = true;
      syncModeRef.current = 'cloud';
      setSyncModeState('cloud');
      localStorage.setItem('gtd_sync_mode', 'cloud');

      setUser(loggedUser);
      setIsGuestMode(false);
      localStorage.removeItem('gtd_guest_mode');
      setAuthModalOpen(false);

      // Load this user's local cache (without sample items)
      const partition = loadUserPartition(loggedUser.email);

      // Fetch & sync Google Sheet directly using the freshly authenticated user & partition
      await loadSheetForUser(loggedUser, {
        overrideSheetId: partition.sheetId,
        overrideSheetTitle: partition.sheetTitle,
        overrideLastSyncTime: partition.lastSyncTime,
        overrideLocalData: {
          horizons: partition.horizons,
          projects: partition.projects,
          actions: partition.actions,
          reviews: partition.reviews,
        },
        hasSavedData: partition.hasSavedData,
      });
    } catch (err: any) {
      if (err?.isCancellation) {
        console.info('Google sign-in popup was dismissed by user.');
        setAuthError('Sign-in cancelled. Click to try again when you are ready.');
      } else {
        console.error('Sign-in error:', err);
        setAuthError(err.message || 'Unable to sign in with Google');
      }
    } finally {
      setIsAuthLoading(false);
    }
  };

  // 1-click reconnect without closing modal or forcing consent screen
  const reconnectGoogle = async (): Promise<boolean> => {
    setIsAuthLoading(true);
    setAuthError(null);
    setSyncError(null);
    try {
      const loggedUser = await requestGoogleLogin(false);
      hasPerformedStartupSync.current = true;
      syncModeRef.current = 'cloud';
      setSyncModeState('cloud');
      localStorage.setItem('gtd_sync_mode', 'cloud');
      setUser(loggedUser);
      setIsGuestMode(false);
      localStorage.removeItem('gtd_guest_mode');

      const partition = loadUserPartition(loggedUser.email);
      await loadSheetForUser(loggedUser, {
        overrideSheetId: partition.sheetId,
        overrideSheetTitle: partition.sheetTitle,
        overrideLastSyncTime: partition.lastSyncTime,
        overrideLocalData: {
          horizons: partition.horizons,
          projects: partition.projects,
          actions: partition.actions,
          reviews: partition.reviews,
        },
        hasSavedData: partition.hasSavedData,
      });
      return true;
    } catch (err: any) {
      if (err?.isCancellation) {
        setAuthError('Sign-in cancelled. Click Resume Sync whenever you are ready.');
      } else {
        setAuthError(err?.message || 'Unable to reconnect with Google');
      }
      return false;
    } finally {
      setIsAuthLoading(false);
    }
  };

  // Hydrate active token from Service Worker RAM or open tabs on mount & listen for cross-tab auth changes
  useEffect(() => {
    let mounted = true;
    const stored = getStoredGoogleUser();

    if (stored && stored.isExpired) {
      hydrateGoogleSession()
        .then((hydrated) => {
          if (!mounted) return;
          if (hydrated && !hydrated.isExpired && isTokenValid(hydrated)) {
            setUser(hydrated);
            setSyncError(null);
            setAuthError(null);
          }
        })
        .finally(() => {
          if (mounted) setIsAuthHydrating(false);
        });
    } else {
      setIsAuthHydrating(false);
    }

    const unsubscribe = subscribeToAuthBroadcast({
      onTokenUpdated: (updatedUser) => {
        if (!mounted) return;
        setUser(updatedUser);
        setSyncError(null);
        setAuthError(null);
        setIsAuthHydrating(false);
      },
      onSignedOut: () => {
        if (!mounted) return;
        hasPerformedStartupSync.current = false;
        setUser(null);
        setSheetId(null);
        setSheetTitle(DEFAULT_SPREADSHEET_TITLE);
        setSheetUrl(null);
        setLastSyncTime(null);
        setSyncConflictNotice(null);
        setSyncError(null);
        setIsGuestMode(true);
        loadUserPartition();
      },
    });

    return () => {
      mounted = false;
      unsubscribe();
    };
  }, [loadUserPartition]);

  const signOut = () => {
    if (debounceTimer.current) {
      clearTimeout(debounceTimer.current);
    }
    hasPerformedStartupSync.current = false;
    signOutUser();
    setUser(null);
    setSheetId(null);
    setSheetTitle(DEFAULT_SPREADSHEET_TITLE);
    setSheetUrl(null);
    setLastSyncTime(null);
    setSyncConflictNotice(null);
    setSyncError(null);
    setIsGuestMode(true);
    localStorage.setItem('gtd_guest_mode', 'true');
    loadUserPartition(); // Load guest cache
  };

  const continueAsGuest = () => {
    setIsGuestMode(true);
    localStorage.setItem('gtd_guest_mode', 'true');
    setAuthModalOpen(false);
    loadUserPartition();
  };

  // Horizon Actions
  const addHorizonItem = (item: Omit<HorizonItem, 'id' | 'createdAt'>): string => {
    const id = `h${item.level}-${Date.now()}`;
    const now = new Date().toISOString();
    const newItem: HorizonItem = {
      ...item,
      id,
      createdAt: now.split('T')[0],
      updatedAt: now,
      status: item.status || 'active',
    };
    setHorizonItems((prev) => {
      const next = [newItem, ...prev];
      syncImmediateLocalChange({ horizons: next });
      return next;
    });
    return id;
  };

  const updateHorizonItem = (id: string, updates: Partial<HorizonItem>) => {
    setHorizonItems((prev) => {
      const next = prev.map((item) =>
        item.id === id ? { ...item, ...updates, updatedAt: new Date().toISOString() } : item
      );
      syncImmediateLocalChange({ horizons: next });
      return next;
    });
  };

  const deleteHorizonItem = (id: string) => {
    recordTombstone(id);
    let nextHorizons: HorizonItem[] = [];
    setHorizonItems((prev) => {
      // Also unlink child horizon items that pointed to this id
      nextHorizons = prev
        .filter((item) => item.id !== id)
        .map((item) => (item.parentId === id ? { ...item, parentId: undefined, updatedAt: new Date().toISOString() } : item));
      return nextHorizons;
    });
    // Also unlink projects that were linked to this horizon goal/area
    setProjects((prev) => {
      const nextProjects = prev.map((p) => {
        if (p.goalId === id || p.areaId === id) {
          return {
            ...p,
            goalId: p.goalId === id ? undefined : p.goalId,
            areaId: p.areaId === id ? undefined : p.areaId,
            updatedAt: new Date().toISOString(),
          };
        }
        return p;
      });
      syncImmediateLocalChange({ horizons: nextHorizons, projects: nextProjects });
      return nextProjects;
    });
  };

  // Project Actions
  const addProject = (project: Omit<GTDProject, 'id' | 'createdAt'>, initialActionTitle?: string): string => {
    const id = `proj-${Date.now()}`;
    const now = new Date().toISOString();
    const newProject: GTDProject = {
      ...project,
      id,
      createdAt: now.split('T')[0],
      updatedAt: now,
      status: project.status || 'active',
      priority: project.priority || 'medium',
    };

    let nextActionsSnapshot: GTDAction[] | undefined;
    if (initialActionTitle && initialActionTitle.trim()) {
      const newAction: GTDAction = {
        id: `act-${Date.now()}`,
        title: initialActionTitle.trim(),
        projectId: id,
        tags: [],
        type: 'action',
        completed: false,
        priority: project.priority || 'medium',
        createdAt: now.split('T')[0],
        updatedAt: now,
      };
      setActions((prev) => {
        const next = [newAction, ...prev];
        nextActionsSnapshot = next;
        return next;
      });
    }

    setProjects((prev) => {
      const next = [newProject, ...prev];
      syncImmediateLocalChange({
        projects: next,
        ...(nextActionsSnapshot ? { actions: nextActionsSnapshot } : {}),
      });
      return next;
    });

    if (!user?.email) {
      let alreadySeen = false;
      try {
        alreadySeen = localStorage.getItem('gtd_backup_nudge_seen') === 'true';
      } catch {
        // Ignore storage access errors
      }
      if (!alreadySeen) {
        setShowFirstProjectBackupNudge(true);
      }
    }

    return id;
  };

  const updateProject = (id: string, updates: Partial<GTDProject>) => {
    const now = new Date().toISOString();
    const mapProjects = (list: GTDProject[]) =>
      list.map((proj) => {
        if (proj.id === id) {
          const updated = { ...proj, ...updates, updatedAt: now };
          if (updates.status === 'completed' && proj.status !== 'completed') {
            updated.completedAt = now;
          }
          return updated;
        }
        return proj;
      });

    const nextProjects = mapProjects(projectsRef.current);
    setProjects((prev) => mapProjects(prev));

    if (updates.status === 'completed') {
      const mapActions = (list: GTDAction[]) =>
        list.map((act) =>
          act.projectId === id && !act.completed
            ? { ...act, completed: true, completedAt: now, updatedAt: now }
            : act
        );
      const nextActions = mapActions(actionsRef.current);
      setActions((prev) => mapActions(prev));
      syncImmediateLocalChange({ projects: nextProjects, actions: nextActions });
    } else {
      syncImmediateLocalChange({ projects: nextProjects });
    }
  };

  const deleteProject = (id: string) => {
    recordTombstone(id);
    let nextProjects: GTDProject[] = [];
    setProjects((prev) => {
      nextProjects = prev.filter((proj) => proj.id !== id);
      return nextProjects;
    });
    // Also unlink actions attached to this project (or keep them as standalone next actions)
    setActions((prev) => {
      const nextActions = prev.map((act) =>
        act.projectId === id ? { ...act, projectId: undefined, updatedAt: new Date().toISOString() } : act
      );
      syncImmediateLocalChange({ projects: nextProjects, actions: nextActions });
      return nextActions;
    });
  };

  const restoreProject = (project: GTDProject, linkedActionIds: string[] = []) => {
    let nextProjects: GTDProject[] = [];
    setProjects((prev) => {
      nextProjects = [project, ...prev.filter((p) => p.id !== project.id)];
      return nextProjects;
    });
    if (linkedActionIds.length > 0) {
      setActions((prev) => {
        const nextActions = prev.map((act) =>
          linkedActionIds.includes(act.id) ? { ...act, projectId: project.id, updatedAt: new Date().toISOString() } : act
        );
        syncImmediateLocalChange({ projects: nextProjects, actions: nextActions });
        return nextActions;
      });
    } else {
      syncImmediateLocalChange({ projects: nextProjects });
    }
  };

  const toggleProjectStatus = (id: string, status: GTDProject['status']) => {
    updateProject(id, { status });
  };

  // Action Actions
  const addAction = (action: Omit<GTDAction, 'id' | 'createdAt' | 'completed'>): string => {
    const id = `act-${Date.now()}`;
    const now = new Date().toISOString();
    const newAction: GTDAction = {
      ...action,
      tags: action.tags || [],
      id,
      completed: false,
      createdAt: now.split('T')[0],
      updatedAt: now,
    };
    setActions((prev) => {
      const next = [newAction, ...prev];
      syncImmediateLocalChange({ actions: next });
      return next;
    });
    return id;
  };

  const updateAction = (id: string, updates: Partial<GTDAction>) => {
    const now = new Date().toISOString();
    setActions((prev) => {
      const next = prev.map((act) => {
        if (act.id === id) {
          const updated = { ...act, ...updates, updatedAt: now };
          if (updates.completed === true && !act.completed) {
            updated.completedAt = now;
          } else if (updates.completed === false) {
            updated.completedAt = undefined;
          }
          return updated;
        }
        return act;
      });
      syncImmediateLocalChange({ actions: next });
      return next;
    });
  };

  const deleteAction = (id: string) => {
    recordTombstone(id);
    setActions((prev) => {
      const next = prev.filter((act) => act.id !== id);
      syncImmediateLocalChange({ actions: next });
      return next;
    });
  };

  const dismissCompletedToast = useCallback(() => {
    if (completedToastTimerRef.current !== null) {
      window.clearTimeout(completedToastTimerRef.current);
      completedToastTimerRef.current = null;
    }
    setCompletedToast(null);
  }, []);

  const showCompletedToast = useCallback((toast: CompletedActionToast) => {
    if (completedToastTimerRef.current !== null) {
      window.clearTimeout(completedToastTimerRef.current);
    }
    setCompletedToast(toast);
    completedToastTimerRef.current = window.setTimeout(() => {
      setCompletedToast(null);
      completedToastTimerRef.current = null;
    }, 5500);
  }, []);

  const toggleActionComplete = (id: string) => {
    const now = new Date().toISOString();
    const todayStr = formatDateKey(new Date());
    const target = actionsRef.current.find((a) => a.id === id);

    let toastAction: CompletedActionToast | null = null;
    let shouldDismissToast = false;

    setActions((prev) => {
      const next = prev.map((act) => {
        if (act.id === id) {
          if (act.isRecurring && act.recurrence) {
            const currentHistory = act.completionHistory || [];
            const prevInfo = getActionStreakInfo(act);
            const isMultiDaily =
              act.recurrence.period === 'day' && (act.recurrence.targetCount || 1) > 1;
            let newHistory: string[];

            if (isMultiDaily) {
              if (prevInfo.isPeriodTargetMet) {
                // Undo the latest completion logged today (e.g. 3/3 -> 2/3)
                newHistory = removeOneDateOccurrence(currentHistory, todayStr);
                shouldDismissToast = true;
              } else {
                // Log one more completion today (allows multiple entries for the same date)
                newHistory = [...currentHistory, todayStr];
              }
            } else if (prevInfo.isPeriodTargetMet) {
              // Unchecking a completed target: undo today if present, otherwise undo the latest completion in the active window
              const dateToRemove = prevInfo.completedToday
                ? todayStr
                : prevInfo.currentPeriodDates[0];
              newHistory = dateToRemove
                ? removeOneDateOccurrence(currentHistory, dateToRemove)
                : removeOneDateOccurrence(currentHistory, todayStr);
              shouldDismissToast = true;
            } else {
              // Target not yet met: log today
              newHistory = currentHistory.includes(todayStr)
                ? currentHistory
                : [...currentHistory, todayStr];
            }

            const streakInfo = getActionStreakInfo({ ...act, completionHistory: newHistory });
            if (!shouldDismissToast) {
              const targetCount = streakInfo.targetCount;
              const doneCount = streakInfo.currentPeriodCompletions;
              const progressLabel =
                targetCount > 1
                  ? streakInfo.isPeriodTargetMet
                    ? `Completed (${doneCount}/${targetCount}${isMultiDaily ? ' today' : ''}):`
                    : `Logged (${doneCount}/${targetCount}${isMultiDaily ? ' today' : ''}):`
                  : streakInfo.isPeriodTargetMet
                  ? 'Completed:'
                  : 'Logged today:';
              toastAction = {
                id: act.id,
                title: act.title,
                isRecurring: true,
                progressLabel,
                completedDateKey: todayStr,
              };
            }

            return {
              ...act,
              completionHistory: newHistory,
              streakCount: streakInfo.currentStreak,
              bestStreak: Math.max(act.bestStreak || 0, streakInfo.bestStreak),
              completed: streakInfo.isPeriodTargetMet,
              completedAt: !shouldDismissToast ? now : streakInfo.isPeriodTargetMet ? act.completedAt : undefined,
              updatedAt: now,
            };
          }

          const nextCompleted = !act.completed;
          if (nextCompleted) {
            toastAction = {
              id: act.id,
              title: act.title,
              isRecurring: false,
              prevCompletedAt: act.completedAt,
            };
          } else {
            shouldDismissToast = true;
          }
          return {
            ...act,
            completed: nextCompleted,
            completedAt: nextCompleted ? now : undefined,
            updatedAt: now,
          };
        }
        return act;
      });
      syncImmediateLocalChange({ actions: next });
      return next;
    });

    if (toastAction) {
      showCompletedToast(toastAction);
    } else if (shouldDismissToast && target && completedToast?.id === target.id) {
      dismissCompletedToast();
    }
  };

  const undoCompletedAction = useCallback(() => {
    if (!completedToast) return;
    const { id, isRecurring, prevCompletedAt, completedDateKey } = completedToast;
    const now = new Date().toISOString();

    setActions((prev) => {
      const next = prev.map((act) => {
        if (act.id !== id) return act;
        if (isRecurring && act.recurrence && completedDateKey) {
          const newHistory = removeOneDateOccurrence(act.completionHistory || [], completedDateKey);
          const streakInfo = getActionStreakInfo({ ...act, completionHistory: newHistory });
          return {
            ...act,
            completionHistory: newHistory,
            streakCount: streakInfo.currentStreak,
            bestStreak: Math.max(act.bestStreak || 0, streakInfo.bestStreak),
            completed: streakInfo.isPeriodTargetMet,
            completedAt: streakInfo.isPeriodTargetMet ? act.completedAt : undefined,
            updatedAt: now,
          };
        }
        return {
          ...act,
          completed: false,
          completedAt: prevCompletedAt,
          updatedAt: now,
        };
      });
      syncImmediateLocalChange({ actions: next });
      return next;
    });

    dismissCompletedToast();
  }, [completedToast, dismissCompletedToast, syncImmediateLocalChange]);

  const logRecurringCompletion = (
    id: string,
    dateStr?: string,
    mode: 'add' | 'remove' | 'toggle' = 'toggle'
  ) => {
    const now = new Date().toISOString();
    const targetDateStr = dateStr || formatDateKey(new Date());

    setActions((prev) => {
      const next = prev.map((act) => {
        if (act.id === id && act.isRecurring && act.recurrence) {
          const currentHistory = act.completionHistory || [];
          const targetCount = act.recurrence.targetCount || 1;
          const isMultiDaily = act.recurrence.period === 'day' && targetCount > 1;
          let newHistory: string[];
          let didAdd = false;

          if (isMultiDaily) {
            const countForDate = currentHistory.filter((d) => d === targetDateStr).length;
            if (mode === 'add') {
              newHistory = [...currentHistory, targetDateStr];
              didAdd = true;
            } else if (mode === 'remove') {
              newHistory = removeOneDateOccurrence(currentHistory, targetDateStr);
            } else if (countForDate < targetCount) {
              newHistory = [...currentHistory, targetDateStr];
              didAdd = true;
            } else {
              newHistory = removeOneDateOccurrence(currentHistory, targetDateStr);
            }
          } else {
            const isDone = currentHistory.includes(targetDateStr);
            if (mode === 'add') {
              newHistory = isDone ? currentHistory : [...currentHistory, targetDateStr];
              didAdd = !isDone;
            } else if (mode === 'remove') {
              newHistory = currentHistory.filter((d) => d !== targetDateStr);
            } else {
              newHistory = isDone
                ? currentHistory.filter((d) => d !== targetDateStr)
                : [...currentHistory, targetDateStr];
              didAdd = !isDone;
            }
          }

          const streakInfo = getActionStreakInfo({ ...act, completionHistory: newHistory });
          return {
            ...act,
            completionHistory: newHistory,
            streakCount: streakInfo.currentStreak,
            bestStreak: Math.max(act.bestStreak || 0, streakInfo.bestStreak),
            completed: streakInfo.isPeriodTargetMet,
            completedAt: didAdd ? now : streakInfo.isPeriodTargetMet ? act.completedAt : undefined,
            updatedAt: now,
          };
        }
        return act;
      });
      syncImmediateLocalChange({ actions: next });
      return next;
    });
  };

  const convertInboxItem = (
    inboxId: string,
    conversion: {
      type: ActionType;
      title?: string;
      projectId?: string;
      tags?: string[];
      context?: string;
      energy?: GTDAction['energy'];
      timeEstimate?: GTDAction['timeEstimate'];
      delegatedTo?: string;
      delegatedDate?: string;
      followUpDate?: string;
      newProjectData?: {
        title: string;
        desiredOutcome: string;
        areaId?: string;
        goalId?: string;
      };
    }
  ) => {
    let targetProjectId = conversion.projectId;

    if (conversion.newProjectData) {
      targetProjectId = addProject({
        title: conversion.newProjectData.title,
        desiredOutcome: conversion.newProjectData.desiredOutcome,
        areaId: conversion.newProjectData.areaId,
        goalId: conversion.newProjectData.goalId,
        status: 'active',
        priority: 'medium',
      });
    }

    const now = new Date().toISOString();
    setActions((prev) => {
      const next = prev.map((act) => {
        if (act.id === inboxId) {
          return {
            ...act,
            type: conversion.type,
            title: conversion.title || act.title,
            projectId: targetProjectId,
            tags: conversion.tags !== undefined ? conversion.tags : act.tags,
            context: conversion.context || act.context,
            energy: conversion.energy || act.energy,
            timeEstimate: conversion.timeEstimate || act.timeEstimate,
            delegatedTo: conversion.delegatedTo,
            delegatedDate: conversion.delegatedDate,
            followUpDate: conversion.followUpDate,
            updatedAt: now,
          };
        }
        return act;
      });
      syncImmediateLocalChange({ actions: next });
      return next;
    });
  };

  // Review Actions
  const recordWeeklyReview = (record: Omit<WeeklyReviewRecord, 'id'>) => {
    const id = `rev-${Date.now()}`;
    const newRecord: WeeklyReviewRecord = {
      ...record,
      id,
    };
    setReviews((prev) => {
      const next = [newRecord, ...prev];
      syncImmediateLocalChange({ reviews: next });
      return next;
    });
  };

  const deleteReview = (id: string) => {
    recordTombstone(id);
    setReviews((prev) => {
      const next = prev.filter((r) => r.id !== id);
      syncImmediateLocalChange({ reviews: next });
      return next;
    });
  };

  const dismissDemoBanner = useCallback(() => {
    setDemoBannerDismissed(true);
    try {
      localStorage.setItem('gtd_demo_banner_dismissed', 'true');
    } catch {
      // Ignore storage access errors
    }
  }, []);

  const dismissFirstProjectBackupNudge = useCallback(() => {
    setShowFirstProjectBackupNudge(false);
    try {
      localStorage.setItem('gtd_backup_nudge_seen', 'true');
    } catch {
      // Ignore storage access errors
    }
  }, []);

  // Reset to defaults
  const resetToDefaults = () => {
    INITIAL_HORIZON_ITEMS.forEach((h) => tombstonesRef.current.delete(h.id));
    INITIAL_PROJECTS.forEach((p) => tombstonesRef.current.delete(p.id));
    INITIAL_ACTIONS.forEach((a) => tombstonesRef.current.delete(a.id));
    INITIAL_REVIEWS.forEach((r) => tombstonesRef.current.delete(r.id));
    saveTombstones(user?.email);

    setHorizonItems(INITIAL_HORIZON_ITEMS);
    setProjects(INITIAL_PROJECTS);
    setActions(INITIAL_ACTIONS);
    setReviews(INITIAL_REVIEWS);
    setSelectedProjectId(null);
    setSelectedHorizonId(null);
    setDemoBannerDismissed(false);
    try {
      localStorage.removeItem('gtd_demo_banner_dismissed');
    } catch {
      // Ignore storage access errors
    }
    localStorage.removeItem(`${storageKey}_horizons`);
    localStorage.removeItem(`${storageKey}_projects`);
    localStorage.removeItem(`${storageKey}_actions`);
    localStorage.removeItem(`${storageKey}_reviews`);
    localStorage.setItem(`${storageKey}_template_v`, SAMPLE_TEMPLATE_VERSION);
    syncImmediateLocalChange({
      horizons: INITIAL_HORIZON_ITEMS,
      projects: INITIAL_PROJECTS,
      actions: INITIAL_ACTIONS,
      reviews: INITIAL_REVIEWS,
    });
  };

  // Clear all data (start with an empty workspace)
  const clearAllData = () => {
    const now = Date.now();
    horizonItemsRef.current.forEach((h) => tombstonesRef.current.set(h.id, now));
    projectsRef.current.forEach((p) => tombstonesRef.current.set(p.id, now));
    actionsRef.current.forEach((a) => tombstonesRef.current.set(a.id, now));
    reviewsRef.current.forEach((r) => tombstonesRef.current.set(r.id, now));
    saveTombstones(user?.email);

    setHorizonItems([]);
    setProjects([]);
    setActions([]);
    setReviews([]);
    setSelectedProjectId(null);
    setSelectedHorizonId(null);
    setDemoBannerDismissed(true);
    try {
      localStorage.setItem('gtd_demo_banner_dismissed', 'true');
    } catch {
      // Ignore storage access errors
    }
    localStorage.setItem(`${storageKey}_template_v`, SAMPLE_TEMPLATE_VERSION);
    syncImmediateLocalChange({
      horizons: [],
      projects: [],
      actions: [],
      reviews: [],
    });
  };

  const isUsingSampleData = useMemo(() => {
    return isInitialSampleDataset({
      horizons: horizonItems,
      projects,
      actions,
      reviews,
    });
  }, [horizonItems, projects, actions, reviews]);

  // Export Data
  const exportData = () => {
    const data = {
      version: '2.0',
      userEmail: user?.email || 'guest',
      exportedAt: new Date().toISOString(),
      horizonItems,
      projects,
      actions,
      reviews,
    };
    const jsonString = `data:text/json;charset=utf-8,${encodeURIComponent(JSON.stringify(data, null, 2))}`;
    const downloadAnchor = document.createElement('a');
    downloadAnchor.setAttribute('href', jsonString);
    downloadAnchor.setAttribute('download', `gtd_backup_${user?.email ? user.email.split('@')[0] + '_' : ''}${new Date().toISOString().split('T')[0]}.json`);
    document.body.appendChild(downloadAnchor);
    downloadAnchor.click();
    downloadAnchor.remove();
  };

  // Import Data
  const importData = (jsonString: string): boolean => {
    try {
      const parsed = JSON.parse(jsonString);
      if (parsed.horizonItems && parsed.projects && parsed.actions) {
        const nextActions = normalizeActions(parsed.actions);
        setHorizonItems(parsed.horizonItems);
        setProjects(parsed.projects);
        setActions(nextActions);
        if (parsed.reviews) setReviews(parsed.reviews);
        syncImmediateLocalChange({
          horizons: parsed.horizonItems,
          projects: parsed.projects,
          actions: nextActions,
          reviews: parsed.reviews || reviews,
        });
        return true;
      }
      return false;
    } catch {
      return false;
    }
  };

  // All Unique Tags across actions and suggestions
  const allTags = useMemo(() => {
    const set = new Set<string>();
    actions.forEach((a) => {
      a.tags?.forEach((t) => {
        if (t && t.trim()) set.add(t.trim());
      });
    });
    DEFAULT_SUGGESTED_TAGS.forEach((t) => set.add(t));
    return Array.from(set);
  }, [actions]);

  // Metrics and Computed values
  const getProjectActions = (projectId: string) => {
    return actions.filter((act) => act.projectId === projectId);
  };

  const stalledProjects = useMemo(() => {
    return projects.filter((proj) => {
      if (proj.status !== 'active') return false;
      const projActions = actions.filter((act) => act.projectId === proj.id);
      return isProjectStalled(proj, projActions);
    });
  }, [projects, actions]);

  const nextActionsCount = useMemo(() => {
    return actions.filter((act) => (act.type === 'action' || act.isRecurring) && (!act.completed || act.isRecurring)).length;
  }, [actions]);

  const inboxCount = useMemo(() => {
    return actions.filter((act) => act.type === 'inbox' && !act.completed).length;
  }, [actions]);

  const waitingForCount = useMemo(() => {
    return actions.filter((act) => act.type === 'waiting-for' && !act.completed).length;
  }, [actions]);

  const somedayCount = useMemo(() => {
    return actions.filter((act) => act.type === 'someday-maybe' && !act.completed).length;
  }, [actions]);

  const lastReviewDate = useMemo(() => {
    if (reviews.length === 0) return null;
    const sorted = [...reviews].sort((a, b) => new Date(b.completedAt).getTime() - new Date(a.completedAt).getTime());
    return new Date(sorted[0].completedAt);
  }, [reviews]);

  const daysSinceLastReview = useMemo(() => {
    if (!lastReviewDate) return 999;
    const now = new Date();
    const diffTime = Math.abs(now.getTime() - lastReviewDate.getTime());
    return Math.floor(diffTime / (1000 * 60 * 60 * 24));
  }, [lastReviewDate]);

  const isReviewDue = daysSinceLastReview >= 7;

  const getHorizonChildren = (horizonId: string) => {
    const subHorizons = horizonItems.filter((item) => item.parentId === horizonId);
    const linkedProjects = projects.filter((proj) => proj.goalId === horizonId || proj.areaId === horizonId);
    return { subHorizons, projects: linkedProjects };
  };

  return (
    <GTDContext.Provider
      value={{
        user,
        isAuthLoading,
        isAuthHydrating,
        authError,
        isGuestMode,
        isSyncing,
        lastSyncTime,
        sheetUrl,
        sheetId,
        sheetTitle,
        syncError,
        availableSheets,
        isFetchingSheets,
        autoSyncEnabled,
        syncConflictNotice,
        signInWithGoogle,
        reconnectGoogle,
        signOut,
        continueAsGuest,
        syncNow,
        reloadFromSheet,
        refreshAvailableSheets,
        switchSpreadsheet,
        createNewSpreadsheet,
        connectExistingSpreadsheet,
        setAutoSyncEnabled,
        dismissSyncConflict,
        syncMode,
        setSyncMode,
        lastOfflineSyncTime,
        linkedFileName,
        isFileSystemSupported,
        linkLocalFile,
        unlinkLocalFile,
        syncToOfflineNow,
        exportCSV,
        importCSV,
        horizonItems,
        projects,
        actions,
        reviews,
        activeTab,
        searchQuery,
        searchModalOpen,
        quickCaptureOpen,
        weeklyReviewOpen,
        mindSweepOpen,
        authModalOpen,
        installModalOpen,
        clarifyModalItem,
        selectedProjectId,
        selectedHorizonId,
        setActiveTab,
        setSearchQuery,
        setSearchModalOpen,
        setQuickCaptureOpen,
        setWeeklyReviewOpen,
        setMindSweepOpen,
        setAuthModalOpen,
        setInstallModalOpen,
        setClarifyModalItem,
        setSelectedProjectId,
        setSelectedHorizonId,
        addHorizonItem,
        updateHorizonItem,
        deleteHorizonItem,
        addProject,
        updateProject,
        deleteProject,
        restoreProject,
        toggleProjectStatus,
        addAction,
        updateAction,
        deleteAction,
        toggleActionComplete,
        logRecurringCompletion,
        convertInboxItem,
        recordWeeklyReview,
        deleteReview,
        resetToDefaults,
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
        importData,
        allTags,
        stalledProjects,
        nextActionsCount,
        inboxCount,
        waitingForCount,
        somedayCount,
        lastReviewDate,
        daysSinceLastReview,
        isReviewDue,
        getProjectActions,
        getHorizonChildren,
      }}
    >
      {children}
    </GTDContext.Provider>
  );
};

export const useGTD = () => {
  const context = useContext(GTDContext);
  if (!context) {
    throw new Error('useGTD must be used within a GTDProvider');
  }
  return context;
};
