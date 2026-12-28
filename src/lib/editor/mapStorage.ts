import type { EditorMap } from "@/types/editorMap";

/**
 * Keeps the maps someone makes in this browser. The pictures are too big for
 * localStorage, so this uses IndexedDB. Later, accounts can replace this file.
 */
const STORE = "maps";

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open("fantasymaps", 1);
    request.onupgradeneeded = () =>
      request.result.createObjectStore(STORE, { keyPath: "id" });
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function run<T>(
  mode: IDBTransactionMode,
  action: (store: IDBObjectStore) => IDBRequest<T>,
): Promise<T> {
  const database = await openDatabase();
  try {
    return await new Promise((resolve, reject) => {
      const transaction = database.transaction(STORE, mode);
      const request = action(transaction.objectStore(STORE));
      transaction.oncomplete = () => resolve(request.result);
      transaction.onabort = () => reject(transaction.error);
    });
  } finally {
    database.close();
  }
}

export const saveMap = (map: EditorMap) =>
  run("readwrite", (store) => store.put(map));

export const loadMap = (id: string): Promise<EditorMap | undefined> =>
  run("readonly", (store) => store.get(id));

export const deleteMap = (id: string) =>
  run("readwrite", (store) => store.delete(id));

/** Every saved map, the last changed one first. */
export async function listMaps(): Promise<EditorMap[]> {
  const maps: EditorMap[] = await run("readonly", (store) => store.getAll());
  return maps.sort((a, b) => b.updatedAt - a.updatedAt);
}
