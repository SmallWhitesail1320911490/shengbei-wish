import type { InputMode, WishRecord } from './types';

export const HISTORY_STORAGE_KEY = 'shengbei:wish-history:v1';

type NewWishRecord = Omit<WishRecord, 'id'>;

export function readWishHistory(storage: Storage = localStorage): WishRecord[] {
  const raw = storage.getItem(HISTORY_STORAGE_KEY);

  if (!raw) {
    return [];
  }

  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter(isWishRecord) : [];
  } catch {
    return [];
  }
}

export function addWishRecord(record: NewWishRecord, storage: Storage = localStorage): WishRecord {
  const next: WishRecord = {
    ...record,
    id: createRecordId(),
    inputMode: normalizeInputMode(record.inputMode),
  };
  const history = [next, ...readWishHistory(storage)].slice(0, 18);
  storage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(history));

  return next;
}

export function clearWishHistory(storage: Storage = localStorage): void {
  storage.removeItem(HISTORY_STORAGE_KEY);
}

function createRecordId(): string {
  if (globalThis.crypto?.randomUUID) {
    return globalThis.crypto.randomUUID();
  }

  return `${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function normalizeInputMode(inputMode: InputMode): InputMode {
  return inputMode === 'gesture' ? 'gesture' : inputMode;
}

function isWishRecord(value: unknown): value is WishRecord {
  if (!value || typeof value !== 'object') {
    return false;
  }

  const candidate = value as WishRecord;
  return (
    typeof candidate.id === 'string' &&
    typeof candidate.wishText === 'string' &&
    typeof candidate.createdAt === 'string' &&
    ['sheng', 'xiao', 'yin'].includes(candidate.result) &&
    Array.isArray(candidate.cupSides) &&
    candidate.cupSides.length === 2
  );
}
