// Google Picker API integration for selecting individual spreadsheets under drive.file scope

export interface PickedSpreadsheet {
  id: string;
  name: string;
  url: string;
}

const GAPI_SCRIPT_URL = 'https://apis.google.com/js/api.js';
let gapiLoadPromise: Promise<void> | null = null;

function ensureGooglePickerLoaded(): Promise<void> {
  if (typeof window !== 'undefined' && (window as any).google?.picker) {
    return Promise.resolve();
  }
  if (gapiLoadPromise) {
    return gapiLoadPromise;
  }

  gapiLoadPromise = new Promise<void>((resolve, reject) => {
    const loadPickerModule = () => {
      const gapi = (window as any).gapi;
      if (!gapi || !gapi.load) {
        gapiLoadPromise = null;
        reject(new Error('Google API loader is unavailable in this browser.'));
        return;
      }
      gapi.load('picker', {
        callback: () => {
          if ((window as any).google?.picker) {
            resolve();
          } else {
            gapiLoadPromise = null;
            reject(new Error('Google Picker failed to initialize.'));
          }
        },
        onerror: () => {
          gapiLoadPromise = null;
          reject(new Error('Failed to load Google Picker API module.'));
        },
      });
    };

    if ((window as any).gapi?.load) {
      loadPickerModule();
      return;
    }

    const existingScript = document.querySelector(
      `script[src="${GAPI_SCRIPT_URL}"]`
    ) as HTMLScriptElement | null;

    if (existingScript) {
      existingScript.addEventListener('load', loadPickerModule, { once: true });
      existingScript.addEventListener(
        'error',
        () => {
          gapiLoadPromise = null;
          reject(new Error('Failed to load Google API script.'));
        },
        { once: true }
      );
      return;
    }

    const script = document.createElement('script');
    script.src = GAPI_SCRIPT_URL;
    script.async = true;
    script.defer = true;
    script.onload = loadPickerModule;
    script.onerror = () => {
      gapiLoadPromise = null;
      reject(new Error('Failed to load Google API script. Check network or content blockers.'));
    };
    document.head.appendChild(script);
  });

  return gapiLoadPromise;
}

export async function openSpreadsheetPicker(
  accessToken: string,
  appId?: string
): Promise<PickedSpreadsheet | null> {
  await ensureGooglePickerLoaded();

  const googlePicker = (window as any).google?.picker;
  if (!googlePicker) {
    throw new Error('Google Picker is unavailable.');
  }

  const pickerOrigin =
    window.location.ancestorOrigins && window.location.ancestorOrigins.length > 0
      ? window.location.ancestorOrigins[window.location.ancestorOrigins.length - 1]
      : window.location.origin;

  return new Promise<PickedSpreadsheet | null>((resolve) => {
    const spreadsheetsView = new googlePicker.DocsView(googlePicker.ViewId.SPREADSHEETS)
      .setIncludeFolders(true)
      .setMimeTypes('application/vnd.google-apps.spreadsheet');

    const builder = new googlePicker.PickerBuilder()
      .addView(spreadsheetsView)
      .setOAuthToken(accessToken)
      .setOrigin(pickerOrigin)
      .setTitle('Select a Google Sheet for GTD Sync')
      .setCallback((data: any) => {
        if (data.action === googlePicker.Action.PICKED && data.docs?.[0]) {
          const doc = data.docs[0];
          resolve({
            id: doc.id,
            name: doc.name || 'GTD Spreadsheet',
            url: doc.url || `https://docs.google.com/spreadsheets/d/${doc.id}/edit`,
          });
        } else if (data.action === googlePicker.Action.CANCEL) {
          resolve(null);
        }
      });

    if (appId) {
      builder.setAppId(appId);
    }

    const picker = builder.build();
    picker.setVisible(true);
  });
}
