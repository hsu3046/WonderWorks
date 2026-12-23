// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Keep unfinished work in this browser. Nothing here is uploaded.

export interface Draft<T> {
  /** The last saved state, or null when there is none or it no longer validates. */
  load(): T | null;
  /** Save soon. Calls made while a slider moves share one write. */
  save(): void;
  /** Forget the saved state. Later changes are saved again. */
  clear(): void;
  /** Leave the saved state and its picture alone from now on, as on a page opened from a shared link. */
  stop(): void;
  /**
   * Keep one original picture for the work. Store the returned id in the draft to
   * match them later. Resolves to null when this page leaves the saved work alone.
   */
  keepPicture(blob: Blob): Promise<string | null>;
  /** The kept picture, or null when it was replaced after the draft was written. */
  keptPicture(id: string): Promise<Blob | null>;
  forgetPicture(): Promise<void>;
}

export interface DraftOptions<T> {
  work: string;
  /** Called when the write happens, so it always stores the latest state. */
  read(): unknown;
  /** Stored content is untrusted. Return clean state or throw. */
  validate(value: unknown): T;
  /** Called once when the browser refuses to save, until a later save succeeds. */
  onError?(message: string): void;
  storage?: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;
  delay?: number;
}

export const draftKey = (work: string): string => `wonderworks.${work}.draft.v1`;

export function createDraft<T>({ work, read, validate, onError, storage, delay = 400 }: DraftOptions<T>): Draft<T> {
  const key = draftKey(work), root = globalThis.document?.documentElement;
  // Reading localStorage itself throws when a browser blocks site data.
  const store = () => storage ?? localStorage;
  let timer: ReturnType<typeof setTimeout> | undefined, refused = false;
  let stopped = !!globalThis.location && new URLSearchParams(location.search).has('preview');
  // The gallery offers Start over only while there is something to forget.
  const mark = (kept: boolean) => root?.toggleAttribute('data-ww-draft', kept);

  function write(): void {
    if (timer === undefined) return;
    clearTimeout(timer); timer = undefined;
    try {
      store().setItem(key, JSON.stringify(read()));
      refused = false; mark(true);
    } catch {
      if (!refused) onError?.('This browser could not save your changes. Keep this page open until you finish.');
      refused = true;
    }
  }
  function clear(): void {
    clearTimeout(timer); timer = undefined;
    try { store().removeItem(key); } catch { /* Nothing was stored. */ }
    mark(false);
  }
  const draft: Draft<T> = {
    load() {
      if (stopped) return null;
      try {
        const raw = store().getItem(key);
        if (raw === null) return null;
        const state = validate(JSON.parse(raw) as unknown);
        mark(true); return state;
      } catch { return null; }
    },
    // The first change starts the clock and the rest join it. Restarting it each
    // time would never save a work that keeps moving.
    save() { if (!stopped) timer ??= setTimeout(write, delay); },
    clear() { if (!stopped) clear(); },
    stop() { clearTimeout(timer); timer = undefined; stopped = true; mark(false); },
    async keepPicture(blob) {
      if (stopped) return null;
      const id = crypto.randomUUID();
      await pictures('readwrite', pile => pile.put({ id, blob } satisfies Picture, work));
      return id;
    },
    async keptPicture(id) {
      if (stopped) return null;
      const found = await pictures('readonly', pile => pile.get(work) as IDBRequest<Picture | undefined>);
      return found?.id === id && found.blob instanceof Blob ? found.blob : null;
    },
    async forgetPicture() { if (!stopped) await removePicture(work); },
  };
  globalThis.addEventListener?.('pagehide', write);
  globalThis.document?.addEventListener('visibilitychange', () => { if (document.hidden) write(); });
  globalThis.document?.addEventListener('ww-draft-clear', () => {
    clear(); stopped = true;
    void removePicture(work).catch(() => undefined).then(() => location.reload());
  });
  return draft;
}

// Pictures exceed the few megabytes localStorage allows, so the originals go to IndexedDB.
// Reach them only through a draft, which knows whether this page may touch the saved work.
interface Picture { id: string; blob: Blob }
function pictures<R>(mode: IDBTransactionMode, run: (store: IDBObjectStore) => IDBRequest<R>): Promise<R> {
  return new Promise((resolve, reject) => {
    const open = indexedDB.open('wonderworks.drafts', 1);
    open.onupgradeneeded = () => open.result.createObjectStore('pictures');
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const database = open.result;
      const transaction = database.transaction('pictures', mode);
      const request = run(transaction.objectStore('pictures'));
      // A write counts only once its transaction completes.
      transaction.oncomplete = () => { database.close(); resolve(request.result); };
      transaction.onabort = transaction.onerror = () => { database.close(); reject(transaction.error); };
    };
  });
}
async function removePicture(work: string): Promise<void> {
  await pictures('readwrite', store => store.delete(work));
}
