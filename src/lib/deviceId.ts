import { STORAGE_KEYS } from './constants';

let ephemeralDeviceId: string | null = null;

function generateDeviceId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `dev-${crypto.randomUUID()}`;
  }
  return `dev-${Date.now()}-${Math.random().toString(36).slice(2, 12)}`;
}

/**
 * Returns an opaque, randomly generated device identifier persisted in local
 * browser storage. Contains no personally identifiable information and helps
 * enforce the per-gadget active prayer request limit (max 5 active requests).
 */
export function getDeviceId(storage?: Storage): string {
  const targetStorage =
    storage ?? (typeof window !== 'undefined' ? window.localStorage : undefined);

  if (targetStorage && typeof targetStorage.getItem === 'function') {
    try {
      const existing = targetStorage.getItem(STORAGE_KEYS.deviceId);
      if (existing && existing.trim().length >= 8) {
        return existing;
      }
      const next = generateDeviceId();
      targetStorage.setItem(STORAGE_KEYS.deviceId, next);
      return next;
    } catch {
      // Fall through to ephemeral in-memory ID if storage is blocked.
    }
  }

  if (!ephemeralDeviceId) {
    ephemeralDeviceId = generateDeviceId();
  }
  return ephemeralDeviceId;
}
