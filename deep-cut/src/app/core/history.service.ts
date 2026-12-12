import { Injectable, signal } from '@angular/core';
import { GameRecord } from './models';

const DB_NAME = 'deep-cut';
const STORE = 'games';

/** Saves every finished game to an IndexedDB object store so history and stats survive refreshes. */
@Injectable({ providedIn: 'root' })
export class HistoryService {
  private dbPromise: Promise<IDBDatabase> | null = null;
  /** Reactive copy of all games, newest first. */
  readonly games = signal<GameRecord[]>([]);

  constructor() {
    this.refresh();
  }

  private db(): Promise<IDBDatabase> {
    this.dbPromise ??= new Promise((resolve, reject) => {
      const req = indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = () => {
        const store = req.result.createObjectStore(STORE, { keyPath: 'id' });
        store.createIndex('playedAt', 'playedAt');
        store.createIndex('dayKey', 'dayKey');
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
    return this.dbPromise;
  }

  private async run<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
    const db = await this.db();
    return new Promise((resolve, reject) => {
      const req = fn(db.transaction(STORE, mode).objectStore(STORE));
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }

  async refresh(): Promise<void> {
    const all = await this.run<GameRecord[]>('readonly', (s) => s.getAll());
    this.games.set(all.sort((a, b) => b.playedAt - a.playedAt));
  }

  async save(game: GameRecord): Promise<void> {
    await this.run('readwrite', (s) => s.put(game));
    await this.refresh();
  }

  get(id: string): Promise<GameRecord | undefined> {
    return this.run<GameRecord | undefined>('readonly', (s) => s.get(id));
  }

  async remove(id: string): Promise<void> {
    await this.run('readwrite', (s) => s.delete(id));
    await this.refresh();
  }

  async clear(): Promise<void> {
    await this.run('readwrite', (s) => s.clear());
    await this.refresh();
  }
}

export function dayKey(d = new Date()): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
