import { ActiveTab } from '../types/gtd';

const TAB_TO_HASH: Record<ActiveTab, string> = {
  dashboard: '#/cockpit',
  horizons: '#/horizons',
  projects: '#/projects',
  actions: '#/actions',
  inbox: '#/inbox',
  waiting: '#/waiting',
  someday: '#/someday',
  done: '#/done',
  reviews: '#/review',
  privacy: '#/privacy',
  terms: '#/terms',
};

const TAB_TITLES: Record<ActiveTab, string> = {
  dashboard: 'GTD App',
  horizons: 'Horizons of Focus | GTD App',
  projects: 'Projects | GTD App',
  actions: 'Actions & Lists | GTD App',
  inbox: 'Inbox | GTD App',
  waiting: 'Waiting For | GTD App',
  someday: 'Someday / Maybe | GTD App',
  done: 'Done | GTD App',
  reviews: 'Weekly Review | GTD App',
  privacy: 'Privacy Policy | GTD App',
  terms: 'Terms of Service | GTD App',
};

function normalizeRouteToken(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/^#/, '')
    .replace(/^\/+/, '')
    .replace(/\/+$/, '');
}

function tokenToTab(token: string): ActiveTab | null {
  switch (token) {
    case 'cockpit':
    case 'dashboard':
    case 'home':
      return 'dashboard';
    case 'horizons':
    case 'horizon':
      return 'horizons';
    case 'projects':
    case 'project':
      return 'projects';
    case 'actions':
    case 'action':
    case 'next-actions':
      return 'actions';
    case 'inbox':
      return 'inbox';
    case 'waiting':
    case 'waiting-for':
      return 'waiting';
    case 'someday':
    case 'someday-maybe':
      return 'someday';
    case 'done':
    case 'completed':
      return 'done';
    case 'review':
    case 'reviews':
    case 'weekly-review':
      return 'reviews';
    case 'privacy':
      return 'privacy';
    case 'terms':
      return 'terms';
    default:
      return null;
  }
}

export function tabToHash(tab: ActiveTab): string {
  return TAB_TO_HASH[tab] || '#/cockpit';
}

export function getTabTitle(tab: ActiveTab): string {
  return TAB_TITLES[tab] || 'GTD App';
}

export function parseRouteFromLocation(): ActiveTab {
  if (typeof window === 'undefined') return 'dashboard';

  const hashToken = normalizeRouteToken(window.location.hash || '');
  if (hashToken) {
    const matched = tokenToTab(hashToken);
    if (matched) return matched;
  }

  const params = new URLSearchParams(window.location.search || '');
  const tabParam = params.get('tab');
  if (tabParam) {
    const matched = tokenToTab(normalizeRouteToken(tabParam));
    if (matched) return matched;
  }

  const pathname = (window.location.pathname || '').toLowerCase().replace(/\/+$/, '');
  if (pathname === '/privacy') return 'privacy';
  if (pathname === '/terms') return 'terms';

  return 'dashboard';
}
