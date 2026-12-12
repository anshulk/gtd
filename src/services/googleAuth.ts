// Direct Google Identity Services (GIS) OAuth 2.0 Token Client
import firebaseConfig from '@/firebase-applet-config.json';

export interface GoogleUser {
  id: string;
  email: string;
  name: string;
  picture?: string;
  accessToken: string;
  expiresAt: number;
  isExpired?: boolean;
}

export interface AuthErrorDetails extends Error {
  type?: string;
  isCancellation?: boolean;
  isExpired?: boolean;
}

declare global {
  interface Window {
    google?: {
      accounts?: {
        oauth2?: {
          initTokenClient: (config: {
            client_id: string;
            scope: string;
            prompt?: string;
            hint?: string;
            callback: (response: {
              access_token?: string;
              expires_in?: number;
              error?: string;
              error_description?: string;
            }) => void;
            error_callback?: (error: {
              type?: string;
              message?: string;
            }) => void;
          }) => {
            requestAccessToken: (overrideConfig?: {
              prompt?: string;
              hint?: string;
            }) => void;
          };
          revoke: (token: string, done?: () => void) => void;
        };
      };
    };
  }
}

const STORAGE_KEY = 'gtd_google_auth_session';
const GSI_SCRIPT_URL = 'https://accounts.google.com/gsi/client';

export const GOOGLE_CLIENT_ID =
  import.meta.env.VITE_GOOGLE_CLIENT_ID || firebaseConfig.oAuthClientId || '';

export const GOOGLE_APP_ID = firebaseConfig.messagingSenderId || '';

export const OAUTH_SCOPES = [
  'https://www.googleapis.com/auth/drive.file',
  'https://www.googleapis.com/auth/userinfo.profile',
  'https://www.googleapis.com/auth/userinfo.email',
].join(' ');

// In-memory access token cache (never persist raw OAuth tokens in localStorage)
let cachedAccessToken: string | null = null;
let cachedTokenExpiry: number = 0;
let gsiLoadPromise: Promise<void> | null = null;

const ensureGsiLoaded = (): Promise<void> => {
  if (typeof window !== 'undefined' && window.google?.accounts?.oauth2) {
    return Promise.resolve();
  }
  if (gsiLoadPromise) {
    return gsiLoadPromise;
  }

  gsiLoadPromise = new Promise<void>((resolve, reject) => {
    const existingScript = document.querySelector(
      `script[src="${GSI_SCRIPT_URL}"]`
    ) as HTMLScriptElement | null;

    const timeout = window.setTimeout(() => {
      gsiLoadPromise = null;
      reject(new Error('Google Identity Services timed out while loading. Please refresh and try again.'));
    }, 10000);

    const checkReady = () => {
      if (window.google?.accounts?.oauth2) {
        window.clearTimeout(timeout);
        resolve();
        return true;
      }
      return false;
    };

    if (checkReady()) return;

    if (existingScript) {
      const interval = window.setInterval(() => {
        if (checkReady()) {
          window.clearInterval(interval);
        }
      }, 100);
      existingScript.addEventListener('error', () => {
        window.clearInterval(interval);
        window.clearTimeout(timeout);
        gsiLoadPromise = null;
        reject(new Error('Failed to load Google Identity Services script.'));
      });
      return;
    }

    const script = document.createElement('script');
    script.src = GSI_SCRIPT_URL;
    script.async = true;
    script.defer = true;
    script.onload = () => {
      if (!checkReady()) {
        window.clearTimeout(timeout);
        gsiLoadPromise = null;
        reject(new Error('Google Identity Services initialized unexpectedly.'));
      }
    };
    script.onerror = () => {
      window.clearTimeout(timeout);
      gsiLoadPromise = null;
      reject(new Error('Failed to load Google Identity Services. Check network or content blockers.'));
    };
    document.head.appendChild(script);
  });

  return gsiLoadPromise;
};

export const isTokenValid = (user: GoogleUser | null): boolean => {
  if (!user || !user.accessToken || !user.expiresAt) return false;
  // Valid if remaining time is greater than 60 seconds
  return Date.now() < user.expiresAt - 60000;
};

export const getCachedAccessToken = (): string | null => {
  if (cachedAccessToken && Date.now() < cachedTokenExpiry - 60000) {
    return cachedAccessToken;
  }
  return null;
};

export const getStoredGoogleUser = (): GoogleUser | null => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);

    const token = cachedAccessToken || '';
    const user: GoogleUser = {
      id: parsed.id || '',
      email: parsed.email || '',
      name: parsed.name || '',
      picture: parsed.picture,
      accessToken: token,
      expiresAt: token ? cachedTokenExpiry : parsed.expiresAt || 0,
    };
    user.isExpired = !isTokenValid(user);
    return user;
  } catch (e) {
    console.warn('Error reading stored Google User session:', e);
    return null;
  }
};

export const saveGoogleUser = (user: GoogleUser | null): void => {
  if (!user) {
    cachedAccessToken = null;
    cachedTokenExpiry = 0;
    localStorage.removeItem(STORAGE_KEY);
  } else {
    if (user.accessToken) {
      cachedAccessToken = user.accessToken;
      cachedTokenExpiry = user.expiresAt || Date.now() + 3600 * 1000;
    }
    const safeSession = {
      id: user.id,
      email: user.email,
      name: user.name,
      picture: user.picture,
      expiresAt: user.expiresAt,
    };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(safeSession));
  }
};

export const requestGoogleLogin = async (
  promptConsent = false
): Promise<GoogleUser> => {
  if (!GOOGLE_CLIENT_ID) {
    throw new Error('Missing Google OAuth Client ID configuration.');
  }

  await ensureGsiLoaded();

  const oauth2 = window.google?.accounts?.oauth2;
  if (!oauth2) {
    throw new Error('Google OAuth client is unavailable in this browser.');
  }

  const stored = getStoredGoogleUser();
  const effectivePrompt = promptConsent
    ? 'select_account consent'
    : stored?.email
      ? ''
      : 'select_account';

  return new Promise<GoogleUser>((resolve, reject) => {
    try {
      const client = oauth2.initTokenClient({
        client_id: GOOGLE_CLIENT_ID,
        scope: OAUTH_SCOPES,
        prompt: effectivePrompt,
        hint: !promptConsent && stored?.email ? stored.email : undefined,
        callback: async (response) => {
          if (response.error || !response.access_token) {
            const errMsg =
              response.error_description ||
              response.error ||
              'Failed to obtain Google access token.';
            const err: AuthErrorDetails = new Error(errMsg);
            err.type = response.error || 'auth_error';
            err.isCancellation = response.error === 'access_denied';
            reject(err);
            return;
          }

          try {
            const accessToken = response.access_token;
            const expiresInMs = (response.expires_in || 3600) * 1000;
            const expiresAt = Date.now() + expiresInMs;

            const profileRes = await fetch(
              'https://www.googleapis.com/oauth2/v3/userinfo',
              {
                headers: { Authorization: `Bearer ${accessToken}` },
              }
            );
            if (!profileRes.ok) {
              throw new Error('Failed to fetch Google user profile.');
            }
            const profile = await profileRes.json();

            cachedAccessToken = accessToken;
            cachedTokenExpiry = expiresAt;

            const user: GoogleUser = {
              id: profile.sub || profile.email || 'google-user',
              email: profile.email || '',
              name:
                profile.name ||
                (profile.email ? profile.email.split('@')[0] : 'GTD User'),
              picture: profile.picture || undefined,
              accessToken,
              expiresAt,
              isExpired: false,
            };

            saveGoogleUser(user);
            resolve(user);
          } catch (profileErr: any) {
            const err: AuthErrorDetails = new Error(
              profileErr?.message || 'Unable to complete Google sign-in.'
            );
            err.type = 'profile_error';
            reject(err);
          }
        },
        error_callback: (error) => {
          const type = error?.type || 'auth_error';
          const isDismiss = type === 'popup_closed';
          const isBlocked = type === 'popup_failed_to_open';

          let message = error?.message || 'Google login was not completed.';
          if (isDismiss) {
            message = 'Sign-in popup was closed before completing.';
          } else if (isBlocked) {
            message =
              'Pop-up window was blocked by your browser. Please allow popups for this site.';
          }

          const err: AuthErrorDetails = new Error(message);
          err.type = type;
          err.isCancellation = isDismiss;
          reject(err);
        },
      });

      client.requestAccessToken({
        prompt: effectivePrompt,
      });
    } catch (err: any) {
      const errorDetails: AuthErrorDetails = new Error(
        err?.message || 'Unable to initialize Google Sign-In.'
      );
      errorDetails.type = 'init_error';
      reject(errorDetails);
    }
  });
};

export const signOutUser = async (): Promise<void> => {
  const tokenToRevoke = cachedAccessToken;
  cachedAccessToken = null;
  cachedTokenExpiry = 0;
  saveGoogleUser(null);
  try {
    if (tokenToRevoke && window.google?.accounts?.oauth2?.revoke) {
      window.google.accounts.oauth2.revoke(tokenToRevoke, () => {});
    }
  } catch (e) {
    console.warn('Error revoking Google token:', e);
  }
};
