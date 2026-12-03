import { useEffect, useCallback, useRef, useCallback as useCallbackAlias } from 'react';

const SERVER_API = '/api';

export function useServerStatusCheck(protocol: string) {
  const checkStatus = useCallback(async (): Promise<boolean> => {
    try {
      const endpoint = `${SERVER_API}/${protocol}-server/status`;
      const res = await fetch(endpoint);
      const data = await res.json();
      return data.running === true;
    } catch {
      return false;
    }
  }, [protocol]);

  const stopServer = useCallback(async () => {
    try {
      await fetch(`${SERVER_API}/${protocol}-server/stop`, { method: 'POST' });
    } catch {}
  }, [protocol]);

  return { checkStatus, stopServer };
}

// Debounced save to localStorage
export function useSaveOnChange(key: string, data: any, delay = 500) {
  const timerRef = useRef<ReturnType<typeof setTimeout>>();
  
  useEffect(() => {
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => {
      saveConfig(key, data);
    }, delay);
    return () => { if (timerRef.current) clearTimeout(timerRef.current); };
  }, [key, data, delay]);
}

// Load from localStorage
export function loadSavedConfig(key: string) {
  try {
    const raw = localStorage.getItem(`esb_${key}`);
    return raw ? JSON.parse(raw) : null;
  } catch { return null; }
}

// Save to localStorage only
export function saveConfig(key: string, data: any) {
  try {
    localStorage.setItem(`esb_${key}`, JSON.stringify(data));
  } catch {}
}

// Save to backend file storage (explicit, returns success status)
export async function saveToBackend(key: string, data: any): Promise<boolean> {
  try {
    const res = await fetch(`${SERVER_API}/storage/esb/${key}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
    const result = await res.json();
    if (result.success) {
      // Also update localStorage as cache
      saveConfig(key, data);
      return true;
    }
    return false;
  } catch {
    return false;
  }
}

// Load from backend file storage (with localStorage fallback)
export async function loadFromBackend(key: string): Promise<any> {
  try {
    const res = await fetch(`${SERVER_API}/storage/esb/${key}`);
    const data = await res.json();
    if (data.success && data.data != null) {
      // Also update localStorage as cache
      saveConfig(key, data.data);
      return data.data;
    }
  } catch {}
  // Fallback to localStorage
  return loadSavedConfig(key);
}

// Remove config from both localStorage and backend
export function removeConfig(key: string) {
  try { localStorage.removeItem(`esb_${key}`); } catch {}
  try {
    fetch(`${SERVER_API}/storage/esb/${key}`, { method: 'DELETE' }).catch(() => {});
  } catch {}
}

export function getSavedKey(protocol: string, type: string): string {
  return `${protocol}_${type}_config`;
}
