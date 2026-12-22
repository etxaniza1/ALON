export const DB_NAME = 'alon';
const DB_VERSION = 1;
export type StoreName = 'kv' | 'runs' | 'events' | 'trails' | 'photos';

const wrap = <T>(r: IDBRequest<T>): Promise<T> =>
  new Promise((resolve, reject) => {
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error ?? new Error('IndexedDB request failed'));
  });

/** Promise layer over IndexedDB. Knows about stores, not about the game. */
export class Database {
  private readonly db: IDBDatabase;

  private constructor(db: IDBDatabase) {
    this.db = db;
    db.onversionchange = () => db.close();
  }

  static async open(): Promise<Database> {
    const r = indexedDB.open(DB_NAME, DB_VERSION);
    r.onupgradeneeded = () => {
      const db = r.result;
      db.createObjectStore('kv');
      db.createObjectStore('runs', { keyPath: 'id', autoIncrement: true });
      db.createObjectStore('events', { keyPath: 'id', autoIncrement: true }).createIndex('runId', 'runId');
      db.createObjectStore('trails', { keyPath: 'runId' });
      db.createObjectStore('photos', { keyPath: 'id', autoIncrement: true });
    };
    return new Database(await wrap(r));
  }

  get<T>(store: StoreName, key: IDBValidKey): Promise<T | undefined> {
    return wrap(this.db.transaction(store).objectStore(store).get(key) as IDBRequest<T | undefined>);
  }

  all<T>(store: StoreName): Promise<T[]> {
    return wrap(this.db.transaction(store).objectStore(store).getAll() as IDBRequest<T[]>);
  }

  async put(store: StoreName, value: unknown, key?: IDBValidKey): Promise<IDBValidKey> {
    return wrap(this.db.transaction(store, 'readwrite').objectStore(store).put(value, key));
  }

  async delete(store: StoreName, key: IDBValidKey): Promise<void> {
    await wrap(this.db.transaction(store, 'readwrite').objectStore(store).delete(key));
  }

  async clear(stores: StoreName[]): Promise<void> {
    const t = this.db.transaction(stores, 'readwrite');
    await Promise.all(stores.map((s) => wrap(t.objectStore(s).clear())));
  }
}
