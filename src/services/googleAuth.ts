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
const AUTH_BROADCAST_CHANNEL = 'gtd_auth_channel';
const GSI_SCRIPT_URL = 'https://accounts.google.com/gsi/client';

export const GOOGLE_CLIENT_ID =
  import.meta.env.VITE_GOOGLE_CLIENT_ID || firebaseConfig.oAuthClientId || '';

export const GOOGLE_APP_ID = firebaseConfig.messagingSenderId || '';

export const OAUTH_SCOPES = [
  'https://www.googleapis.com/auth/drive.file',
  'https://www.googleapis.com/auth/userinfo.profile',
  'https://www.googleapis.com/auth/userinfo.email',
].join(' ');

// In-memory access token cache (never persist raw OAuth tokens in localStorage or sessionStorage)
let cachedAccessToken: string | null = null;
let cachedTokenExpiry: number = 0;
let cachedTokenEmail: string | null = null;
let gsiLoadPromise: Promise<void> | null = null;
let loginInFlightPromise: Promise<GoogleUser> | null = null;
let authBroadcastChannel: BroadcastChannel | null = null;

const isTokenTimestampValid = (token: string | null | undefined, expiresAt: number): boolean => {
  return Boolean(token) && expiresAt > 0 && Date.now() < expiresAt - 60000;
};

const getAuthBroadcastChannel = (): BroadcastChannel | null => {
  if (typeof window === 'undefined' || !('BroadcastChannel' in window)) {
    return null;
  }
  if (!authBroadcastChannel) {
    authBroadcastChannel = new BroadcastChannel(AUTH_BROADCAST_CHANNEL);
  }
  return authBroadcastChannel;
};

const postAuthMessageToSw = async (message: Record<string, any>): Promise<void> => {
  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return;
  try {
    const controller = navigator.serviceWorker.controller;
    if (controller) {
      controller.postMessage(message);
      return;
    }
    const reg = await Promise.race([
      navigator.serviceWorker.ready,
      new Promise<null>((resolve) => setTimeout(() => resolve(null), 400)),
    ]);
    if (reg && reg.active) {
      reg.active.postMessage(message);
    }
  } catch {
    // Ignore SW communication failures (e.g. restricted iframe contexts)
  }
};

const requestTokenFromSw = async (
  emailHint?: string
): Promise<{ email: string; accessToken: string; expiresAt: number } | null> => {
  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return null;
  try {
    let target: ServiceWorker | null = navigator.serviceWorker.controller;
    if (!target) {
      const reg = await Promise.race([
        navigator.serviceWorker.ready,
        new Promise<null>((resolve) => setTimeout(() => resolve(null), 450)),
      ]);
      target = reg?.active || null;
    }
    if (!target) return null;

    return await new Promise((resolve) => {
      const channel = new MessageChannel();
      const timeout = window.setTimeout(() => resolve(null), 400);

      channel.port1.onmessage = (event) => {
        window.clearTimeout(timeout);
        const data = event.data;
        if (
          data?.type === 'AUTH_TOKEN_RESULT' &&
          data.accessToken &&
          isTokenTimestampValid(data.accessToken, Number(data.expiresAt) || 0)
        ) {
          resolve({
            email: data.email || emailHint || '',
            accessToken: data.accessToken,
            expiresAt: Number(data.expiresAt),
          });
        } else {
          resolve(null);
        }
      };

      target!.postMessage({ type: 'GET_AUTH_TOKEN', email: emailHint || undefined }, [
        channel.port2,
      ]);
    });
  } catch {
    return null;
  }
};

const requestTokenFromTabs = async (
  emailHint?: string
): Promise<{ user?: Partial<GoogleUser>; accessToken: string; expiresAt: number } | null> => {
  const channel = getAuthBroadcastChannel();
  if (!channel) return null;

  return new Promise((resolve) => {
    let settled = false;
    const timeout = window.setTimeout(() => {
      if (!settled) {
        settled = true;
        channel.removeEventListener('message', handleMsg);
        resolve(null);
      }
    }, 150);

    const handleMsg = (event: MessageEvent) => {
      const msg = event.data;
      if (
        !settled &&
        msg?.type === 'AUTH_TOKEN_RESPONSE' &&
        msg.accessToken &&
        isTokenTimestampValid(msg.accessToken, Number(msg.expiresAt) || 0) &&
        (!emailHint || !msg.email || msg.email === emailHint)
      ) {
        settled = true;
        window.clearTimeout(timeout);
        channel.removeEventListener('message', handleMsg);
        resolve({
          user: msg.user,
          accessToken: msg.accessToken,
          expiresAt: Number(msg.expiresAt),
        });
      }
    };

    channel.addEventListener('message', handleMsg);
    channel.postMessage({ type: 'AUTH_TOKEN_REQUEST', email: emailHint || undefined });
  });
};

export const subscribeToAuthBroadcast = (callbacks: {
  onTokenUpdated: (user: GoogleUser) => void;
  onSignedOut: () => void;
}): (() => void) => {
  const channel = getAuthBroadcastChannel();
  if (!channel) return () => {};

  const handleMessage = (event: MessageEvent) => {
    const msg = event.data;
    if (!msg || typeof msg !== 'object') return;

    if (msg.type === 'AUTH_TOKEN_REQUEST') {
      const stored = getStoredGoogleUser();
      const targetEmail = msg.email || stored?.email || cachedTokenEmail;
      if (
        cachedAccessToken &&
        isTokenTimestampValid(cachedAccessToken, cachedTokenExpiry) &&
        (!msg.email || !cachedTokenEmail || msg.email === cachedTokenEmail)
      ) {
        channel.postMessage({
          type: 'AUTH_TOKEN_RESPONSE',
          email: cachedTokenEmail || targetEmail,
          accessToken: cachedAccessToken,
          expiresAt: cachedTokenExpiry,
          user: stored
            ? {
                id: stored.id,
                email: stored.email,
                name: stored.name,
                picture: stored.picture,
              }
            : undefined,
        });
      }
      return;
    }

    if (
      msg.type === 'AUTH_TOKEN_UPDATED' &&
      msg.user?.accessToken &&
      isTokenTimestampValid(msg.user.accessToken, Number(msg.user.expiresAt) || 0)
    ) {
      cachedAccessToken = msg.user.accessToken;
      cachedTokenExpiry = Number(msg.user.expiresAt);
      cachedTokenEmail = msg.user.email || null;
      callbacks.onTokenUpdated({
        ...msg.user,
        isExpired: false,
      });
      return;
    }

    if (msg.type === 'AUTH_SIGNED_OUT') {
      cachedAccessToken = null;
      cachedTokenExpiry = 0;
      cachedTokenEmail = null;
      callbacks.onSignedOut();
    }
  };

  channel.addEventListener('message', handleMessage);
  return () => {
    channel.removeEventListener('message', handleMessage);
  };
};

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

    const email = parsed.email || '';
    const token =
      cachedAccessToken && (!cachedTokenEmail || !email || cachedTokenEmail === email)
        ? cachedAccessToken
        : '';
    const user: GoogleUser = {
      id: parsed.id || '',
      email,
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

export const clearCachedAuthToken = (): void => {
  cachedAccessToken = null;
  cachedTokenExpiry = 0;
  cachedTokenEmail = null;
  void postAuthMessageToSw({ type: 'CLEAR_AUTH_TOKEN' });
};

export const saveGoogleUser = (user: GoogleUser | null): void => {
  if (!user) {
    clearCachedAuthToken();
    localStorage.removeItem(STORAGE_KEY);
    return;
  }

  if (user.isExpired || !user.accessToken || !isTokenTimestampValid(user.accessToken, user.expiresAt)) {
    clearCachedAuthToken();
  } else {
    cachedAccessToken = user.accessToken;
    cachedTokenExpiry = user.expiresAt || Date.now() + 3600 * 1000;
    cachedTokenEmail = user.email || null;
    void postAuthMessageToSw({
      type: 'CACHE_AUTH_TOKEN',
      email: user.email,
      accessToken: cachedAccessToken,
      expiresAt: cachedTokenExpiry,
    });
    const channel = getAuthBroadcastChannel();
    channel?.postMessage({
      type: 'AUTH_TOKEN_UPDATED',
      user: {
        ...user,
        accessToken: cachedAccessToken,
        expiresAt: cachedTokenExpiry,
        isExpired: false,
      },
    });
  }

  const safeSession = {
    id: user.id,
    email: user.email,
    name: user.name,
    picture: user.picture,
    expiresAt: user.expiresAt,
  };
  localStorage.setItem(STORAGE_KEY, JSON.stringify(safeSession));
};

/**
 * Attempts to restore an active in-memory token from open tabs (BroadcastChannel)
 * or the Service Worker RAM cache after page reload without any popup or disk storage.
 */
export const hydrateGoogleSession = async (): Promise<GoogleUser | null> => {
  const stored = getStoredGoogleUser();
  if (!stored) return null;

  if (!stored.isExpired && isTokenValid(stored)) {
    return stored;
  }

  const [tabResult, swResult] = await Promise.all([
    requestTokenFromTabs(stored.email),
    requestTokenFromSw(stored.email),
  ]);

  const resolved = tabResult || swResult;
  if (!resolved) {
    return stored;
  }

  cachedAccessToken = resolved.accessToken;
  cachedTokenExpiry = resolved.expiresAt;
  cachedTokenEmail = stored.email || null;

  if (tabResult && !swResult) {
    void postAuthMessageToSw({
      type: 'CACHE_AUTH_TOKEN',
      email: stored.email,
      accessToken: resolved.accessToken,
      expiresAt: resolved.expiresAt,
    });
  }

  const hydratedUser: GoogleUser = {
    ...stored,
    accessToken: resolved.accessToken,
    expiresAt: resolved.expiresAt,
    isExpired: false,
  };

  localStorage.setItem(
    STORAGE_KEY,
    JSON.stringify({
      id: hydratedUser.id,
      email: hydratedUser.email,
      name: hydratedUser.name,
      picture: hydratedUser.picture,
      expiresAt: hydratedUser.expiresAt,
    })
  );

  return hydratedUser;
};

export const requestGoogleLogin = async (
  promptConsent = false
): Promise<GoogleUser> => {
  if (loginInFlightPromise) {
    return loginInFlightPromise;
  }

  if (!GOOGLE_CLIENT_ID) {
    throw new Error('Missing Google OAuth Client ID configuration.');
  }

  const stored = getStoredGoogleUser();
  const effectivePrompt = promptConsent
    ? 'select_account consent'
    : stored?.email
      ? ''
      : 'select_account';

  loginInFlightPromise = (async () => {
    await ensureGsiLoaded();

    const oauth2 = window.google?.accounts?.oauth2;
    if (!oauth2) {
      throw new Error('Google OAuth client is unavailable in this browser.');
    }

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
  })();

  try {
    return await loginInFlightPromise;
  } finally {
    loginInFlightPromise = null;
  }
};

/**
 * Ensures a valid Google access token is available:
 * 1) Uses live in-memory token if valid
 * 2) In background mode (interactive = false), checks open tabs & Service Worker RAM cache (0 popups)
 * 3) In interactive mode (interactive = true), immediately invokes single-gesture GIS token renewal
 *    without waiting on async timeouts that could consume browser user activation
 */
export const ensureValidGoogleSession = async (
  interactive = false
): Promise<GoogleUser | null> => {
  const current = getStoredGoogleUser();
  if (current && !current.isExpired && isTokenValid(current)) {
    return current;
  }
  if (!interactive) {
    return await hydrateGoogleSession();
  }
  return await requestGoogleLogin(false);
};

export const signOutUser = async (): Promise<void> => {
  const tokenToRevoke = cachedAccessToken;
  saveGoogleUser(null);
  const channel = getAuthBroadcastChannel();
  channel?.postMessage({ type: 'AUTH_SIGNED_OUT' });

  try {
    if (tokenToRevoke && window.google?.accounts?.oauth2?.revoke) {
      window.google.accounts.oauth2.revoke(tokenToRevoke, () => {});
    }
  } catch (e) {
    console.warn('Error revoking Google token:', e);
  }
};
