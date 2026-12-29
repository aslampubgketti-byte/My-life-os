const VALID_UID_REGEX = /^[a-zA-Z0-9_-]{1,128}$/;
const LOCK_PREFIX = 'my_life_os_sync_lock_v1';
const EVENT_PREFIX = 'my_life_os_sync_event_v1';
const CHANNEL_PREFIX = 'my_life_os_sync_v1';
const DEFAULT_LOCK_TTL_MS = 30_000;

export type SyncLockName = 'sync_op';

export type CrossTabSyncEventType =
  | 'state_updated'
  | 'pending_changed'
  | 'conflicts_updated'
  | 'sync_completed'
  | 'migration_updated'
  | 'account_deleted';

export interface CrossTabSyncEvent {
  uid: string;
  tabId: string;
  type: CrossTabSyncEventType;
  ts: number;
  revision?: number;
}

export class SyncLockBusyError extends Error {
  public readonly uid: string;
  public readonly lockName: SyncLockName;
  public readonly scope: 'in_tab' | 'cross_tab';

  constructor(uid: string, lockName: SyncLockName, scope: 'in_tab' | 'cross_tab') {
    super(`Sync operation lock (${lockName}) is busy (${scope}).`);
    this.name = 'SyncLockBusyError';
    this.uid = uid;
    this.lockName = lockName;
    this.scope = scope;
  }
}

interface StorageLease {
  ownerTabId: string;
  token: string;
  acquiredAt: number;
  expiresAt: number;
}

interface WebLockLike {
  request<T>(
    name: string,
    options: {mode: 'exclusive'; ifAvailable: true},
    callback: (lock: unknown | null) => Promise<T>,
  ): Promise<T>;
}

interface BroadcastChannelLike {
  postMessage(data: unknown): void;
  close(): void;
  onmessage: ((event: {data: unknown}) => void) | null;
}

export interface SyncCoordinatorEnv {
  tabId?: string;
  locks?: WebLockLike | null;
  storage?: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'> | null;
  createChannel?: ((name: string) => BroadcastChannelLike | null) | null;
  addStorageListener?: (handler: (ev: {key: string | null; newValue: string | null}) => void) => () => void;
  now?: () => number;
  lockTtlMs?: number;
}

function assertValidCoordUid(uid: string): string {
  if (typeof uid !== 'string' || !VALID_UID_REGEX.test(uid)) {
    throw new Error('Invalid authenticated UID for sync coordination.');
  }
  return uid;
}

function generateId(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
}

function getDefaultStorage(): Pick<Storage, 'getItem' | 'setItem' | 'removeItem'> | null {
  try {
    return typeof localStorage !== 'undefined' ? localStorage : null;
  } catch {
    return null;
  }
}

function getDefaultLocks(): WebLockLike | null {
  try {
    if (typeof navigator !== 'undefined' && navigator && 'locks' in navigator) {
      const locks = (navigator as {locks?: WebLockLike}).locks;
      if (locks && typeof locks.request === 'function') {
        return locks;
      }
    }
  } catch {
    // Web Locks unavailable
  }
  return null;
}

function defaultCreateChannel(name: string): BroadcastChannelLike | null {
  try {
    if (typeof BroadcastChannel !== 'undefined') {
      return new BroadcastChannel(name) as unknown as BroadcastChannelLike;
    }
  } catch {
    // BroadcastChannel unavailable or blocked in sandbox
  }
  return null;
}

function defaultAddStorageListener(
  handler: (ev: {key: string | null; newValue: string | null}) => void,
): () => void {
  if (typeof window === 'undefined' || typeof window.addEventListener !== 'function') {
    return () => {};
  }
  const listener = (ev: StorageEvent) => {
    handler({key: ev.key, newValue: ev.newValue});
  };
  window.addEventListener('storage', listener);
  return () => {
    window.removeEventListener('storage', listener);
  };
}

function parseLease(raw: string | null): StorageLease | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<StorageLease>;
    if (
      parsed &&
      typeof parsed.ownerTabId === 'string' &&
      typeof parsed.token === 'string' &&
      typeof parsed.acquiredAt === 'number' &&
      typeof parsed.expiresAt === 'number'
    ) {
      return parsed as StorageLease;
    }
  } catch {
    // Corrupt lease treated as expired/absent
  }
  return null;
}

function parseCrossTabEvent(raw: unknown, expectedUid: string): CrossTabSyncEvent | null {
  if (!raw || typeof raw !== 'object') return null;
  const ev = raw as Partial<CrossTabSyncEvent>;
  if (
    ev.uid !== expectedUid ||
    typeof ev.tabId !== 'string' ||
    typeof ev.type !== 'string' ||
    typeof ev.ts !== 'number'
  ) {
    return null;
  }
  const validTypes: CrossTabSyncEventType[] = [
    'state_updated',
    'pending_changed',
    'conflicts_updated',
    'sync_completed',
    'migration_updated',
    'account_deleted',
  ];
  if (!validTypes.includes(ev.type as CrossTabSyncEventType)) return null;
  return {
    uid: expectedUid,
    tabId: ev.tabId,
    type: ev.type as CrossTabSyncEventType,
    ts: ev.ts,
    revision: typeof ev.revision === 'number' ? ev.revision : undefined,
  };
}

export interface SyncCoordinator {
  readonly tabId: string;
  runExclusive<T>(uid: string, lockName: SyncLockName, task: () => Promise<T>): Promise<T>;
  publishEvent(uid: string, type: CrossTabSyncEventType, extra?: {revision?: number}): void;
  subscribe(uid: string, listener: (event: CrossTabSyncEvent) => void): () => void;
  isLockedInTab(uid: string, lockName: SyncLockName): boolean;
}

/**
 * Creates a strictly UID-scoped multi-tab sync coordinator:
 * - In-tab exclusive guard prevents duplicate actions from rapid clicks.
 * - Cross-tab mutual exclusion uses Web Locks API when supported (auto-released by
 *   the browser on tab crash/close/exception), falling back to a lease-based
 *   localStorage lock with heartbeat renewal and stale-lease recovery.
 * - Always non-blocking (`ifAvailable: true` / instant fail with SyncLockBusyError)
 *   to eliminate deadlocks and indefinite waits.
 * - Cross-tab notifications use UID-scoped BroadcastChannel plus storage-event fallback,
 *   carrying only non-sensitive metadata (no emails, tokens, or payloads).
 */
export function createSyncCoordinator(env: SyncCoordinatorEnv = {}): SyncCoordinator {
  const tabId = env.tabId || generateId('tab');
  const nowFn = env.now ?? (() => Date.now());
  const lockTtlMs = Math.max(100, env.lockTtlMs ?? DEFAULT_LOCK_TTL_MS);
  const inTabLocks = new Set<string>();

  const getLocks = () => (env.locks === undefined ? getDefaultLocks() : env.locks);
  const getStorage = () => (env.storage === undefined ? getDefaultStorage() : env.storage);
  const createChannel =
    env.createChannel === undefined ? defaultCreateChannel : env.createChannel;
  const addStorageListener = env.addStorageListener ?? defaultAddStorageListener;

  const leaseKey = (uid: string, lockName: SyncLockName) => `${LOCK_PREFIX}:${uid}:${lockName}`;
  const eventKey = (uid: string) => `${EVENT_PREFIX}:${uid}`;
  const channelName = (uid: string) => `${CHANNEL_PREFIX}:${uid}`;

  const tryAcquireStorageLease = (
    storage: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>,
    key: string,
  ): StorageLease | null => {
    const ts = nowFn();
    const existing = parseLease(storage.getItem(key));
    if (existing && existing.expiresAt > ts && existing.ownerTabId !== tabId) {
      return null;
    }
    const candidate: StorageLease = {
      ownerTabId: tabId,
      token: generateId('lk'),
      acquiredAt: ts,
      expiresAt: ts + lockTtlMs,
    };
    try {
      storage.setItem(key, JSON.stringify(candidate));
      // Re-read to reduce race window between simultaneous tabs without Web Locks
      const confirmed = parseLease(storage.getItem(key));
      if (!confirmed || confirmed.token !== candidate.token) {
        return null;
      }
      return candidate;
    } catch {
      // If storage is full/unavailable, degrade gracefully to in-tab lock only
      return {
        ownerTabId: tabId,
        token: '',
        acquiredAt: ts,
        expiresAt: ts + lockTtlMs,
      };
    }
  };

  const releaseStorageLease = (
    storage: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>,
    key: string,
    token: string,
  ) => {
    if (!token) return;
    try {
      const current = parseLease(storage.getItem(key));
      if (current && current.token === token) {
        storage.removeItem(key);
      }
    } catch {
      // Non-fatal
    }
  };

  const runExclusive = async <T>(
    rawUid: string,
    lockName: SyncLockName,
    task: () => Promise<T>,
  ): Promise<T> => {
    const uid = assertValidCoordUid(rawUid);
    const inTabKey = `${uid}:${lockName}`;
    if (inTabLocks.has(inTabKey)) {
      throw new SyncLockBusyError(uid, lockName, 'in_tab');
    }

    inTabLocks.add(inTabKey);
    try {
      const locks = getLocks();
      if (locks) {
        return await locks.request(
          `${CHANNEL_PREFIX}:${uid}:${lockName}`,
          {mode: 'exclusive', ifAvailable: true},
          async (lock) => {
            if (!lock) {
              throw new SyncLockBusyError(uid, lockName, 'cross_tab');
            }
            return await task();
          },
        );
      }

      const storage = getStorage();
      if (!storage) {
        return await task();
      }

      const key = leaseKey(uid, lockName);
      const lease = tryAcquireStorageLease(storage, key);
      if (!lease) {
        throw new SyncLockBusyError(uid, lockName, 'cross_tab');
      }

      const renewEvery = Math.max(50, Math.floor(lockTtlMs / 3));
      const heartbeat =
        lease.token && typeof setInterval === 'function'
          ? setInterval(() => {
              try {
                const current = parseLease(storage.getItem(key));
                if (current && current.token === lease.token) {
                  const renewed: StorageLease = {
                    ...current,
                    expiresAt: nowFn() + lockTtlMs,
                  };
                  storage.setItem(key, JSON.stringify(renewed));
                }
              } catch {
                // Non-fatal heartbeat failure
              }
            }, renewEvery)
          : null;

      try {
        return await task();
      } finally {
        if (heartbeat !== null && typeof clearInterval === 'function') {
          clearInterval(heartbeat);
        }
        releaseStorageLease(storage, key, lease.token);
      }
    } finally {
      inTabLocks.delete(inTabKey);
    }
  };

  const publishEvent = (
    rawUid: string,
    type: CrossTabSyncEventType,
    extra?: {revision?: number},
  ) => {
    const uid = assertValidCoordUid(rawUid);
    const payload: CrossTabSyncEvent = {
      uid,
      tabId,
      type,
      ts: nowFn(),
      ...(typeof extra?.revision === 'number' ? {revision: extra.revision} : {}),
    };

    const ch = createChannel ? createChannel(channelName(uid)) : null;
    if (ch) {
      try {
        ch.postMessage(payload);
      } catch {
        // Ignore channel failure and rely on storage event fallback
      } finally {
        try {
          ch.close();
        } catch {
          // Ignore
        }
      }
    }

    const storage = getStorage();
    if (storage) {
      try {
        storage.setItem(eventKey(uid), JSON.stringify(payload));
      } catch {
        // Non-fatal storage error
      }
    }
  };

  const subscribe = (
    rawUid: string,
    listener: (event: CrossTabSyncEvent) => void,
  ): (() => void) => {
    const uid = assertValidCoordUid(rawUid);
    let lastSeenKey = '';

    const emit = (raw: unknown) => {
      const parsed = parseCrossTabEvent(raw, uid);
      if (!parsed || parsed.tabId === tabId) return;
      const dedupeKey = `${parsed.tabId}:${parsed.type}:${parsed.ts}:${parsed.revision ?? ''}`;
      if (dedupeKey === lastSeenKey) return;
      lastSeenKey = dedupeKey;
      listener(parsed);
    };

    const ch = createChannel ? createChannel(channelName(uid)) : null;
    if (ch) {
      ch.onmessage = (ev) => {
        emit(ev.data);
      };
    }

    const unsubStorage = addStorageListener((ev) => {
      if (ev.key !== eventKey(uid) || !ev.newValue) return;
      try {
        emit(JSON.parse(ev.newValue));
      } catch {
        // Ignore malformed event
      }
    });

    return () => {
      unsubStorage();
      if (ch) {
        try {
          ch.onmessage = null;
          ch.close();
        } catch {
          // Ignore
        }
      }
    };
  };

  const isLockedInTab = (rawUid: string, lockName: SyncLockName): boolean => {
    if (!rawUid || !VALID_UID_REGEX.test(rawUid)) return false;
    return inTabLocks.has(`${rawUid}:${lockName}`);
  };

  return {
    tabId,
    runExclusive,
    publishEvent,
    subscribe,
    isLockedInTab,
  };
}

let defaultCoordinator: SyncCoordinator = createSyncCoordinator();

export function getSyncCoordinator(): SyncCoordinator {
  return defaultCoordinator;
}

export function setSyncCoordinatorForTests(coordinator: SyncCoordinator | null): void {
  defaultCoordinator = coordinator ?? createSyncCoordinator();
}

export function clearCoordinatorStorageKeys(uid: string): void {
  const safeUid = assertValidCoordUid(uid);
  const storage = getDefaultStorage();
  if (!storage) return;
  try {
    storage.removeItem(`${LOCK_PREFIX}:${safeUid}:sync_op`);
    storage.removeItem(`${EVENT_PREFIX}:${safeUid}`);
  } catch {
    // Non-fatal
  }
}
