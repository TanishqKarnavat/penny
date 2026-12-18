import type { Data, Expense } from "./data";

type Table = keyof Data;
export type Row = Data[Table][number];
type Change = { table: Table; id: string; row: Row | null };
export type Edit = Change & {
  key: string;
  original: Row | null;
  problem?: string;
};
export type Journal = {
  cloud: Data;
  queue: Edit[];
  cursor: number;
  checked: number;
};
export const fresh = (): Journal => ({
  cloud: {
    trackers: [],
    categories: [],
    expenses: [],
    recurring: [],
    budgets: [],
  },
  queue: [],
  cursor: 0,
  checked: 0,
});
let connection: Promise<IDBDatabase> | undefined;
function database() {
  return (connection ??= new Promise<IDBDatabase>((resolve, reject) => {
    const req = indexedDB.open("penny-journal", 1);
    req.onupgradeneeded = () => req.result.createObjectStore("accounts");
    req.onerror = () => reject(req.error);
    req.onsuccess = () => {
      req.result.onversionchange = () => {
        req.result.close();
        connection = undefined;
      };
      req.result.onclose = () => {
        connection = undefined;
      };
      resolve(req.result);
    };
  }));
}

// IDB serializes read-modify-write transactions across tabs. A save is only
// shown as local once both the journal and pending change are durable.
export async function journal(uid: string, edit?: (j: Journal) => void) {
  const databaseRef = await database();
  return new Promise<Journal>((resolve, reject) => {
    const tx = databaseRef.transaction(
      "accounts",
      edit ? "readwrite" : "readonly",
    );
    const store = tx.objectStore("accounts");
    const req = store.get(uid);
    let j: Journal;
    req.onsuccess = () => {
      try {
        j = req.result ?? fresh();
        // Older clients could advance past a tracker change they didn't understand.
        if (!j.cloud.trackers) {
          j.cloud.trackers = [];
          j.cursor = 0;
        }
        if (edit) {
          edit(j);
          store.put(j, uid);
        }
      } catch (err) {
        tx.abort();
        reject(err);
      }
    };
    tx.onabort = () =>
      reject(tx.error ?? new Error("Local save failed. Check device storage."));
    tx.oncomplete = () => resolve(j);
  });
}
export async function clearSynced(uid: string) {
  const db = await database();
  return new Promise<void>((resolve, reject) => {
    const tx = db.transaction("accounts", "readwrite");
    const store = tx.objectStore("accounts");
    const req = store.get(uid);
    req.onsuccess = () => {
      if (!req.result?.queue.length) store.delete(uid);
    };
    tx.oncomplete = () => resolve();
    tx.onabort = () => reject(tx.error);
  });
}

function merge(base: Data, changes: Change[]): Data {
  const data = { ...base };
  for (const table of Object.keys(base) as Table[]) {
    const subset = changes.filter((c) => c.table === table);
    if (!subset.length) continue;
    const map = new Map<string, Row>(base[table].map((r) => [r.id, r]));
    for (const c of subset) {
      if (c.row) map.set(c.id, c.row);
      else map.delete(c.id);
    }
    Object.assign(data, { [table]: [...map.values()] });
  }
  return data;
}
export const visibleData = (j: Journal) => merge(j.cloud, j.queue);
export function enqueue(
  uid: string,
  table: Table,
  record: Row,
  remove: boolean,
  original: Row | null,
) {
  return journal(uid, (j) => {
    if (!j.checked)
      throw Error(
        "Connect once to download your records before entering expenses.",
      );
    const current =
      visibleData(j)[table].find((row) => row.id === record.id) ?? null;
    if (JSON.stringify(current) !== JSON.stringify(original))
      throw Error(
        "This entry changed while you were editing. Reopen it to see the latest version.",
      );
    j.queue.push({
      key: crypto.randomUUID(),
      table,
      id: record.id,
      original,
      row: remove ? null : record,
    });
  });
}
export function attachExpenses(
  uid: string,
  items: Expense[],
  tracker_id: string,
) {
  return journal(uid, (j) => {
    const data = visibleData(j);
    if (!data.trackers.some((t) => t.id === tracker_id))
      throw Error("Tracker unavailable. Reopen Trackers.");
    const current = new Map(data.expenses.map((e) => [e.id, e]));
    for (const item of items) {
      const original = current.get(item.id);
      if (
        !original ||
        original.tracker_id ||
        JSON.stringify(original) !== JSON.stringify(item)
      )
        throw Error(
          "An expense changed. Refresh your selection and try again.",
        );
      current.delete(item.id);
      j.queue.push({
        key: crypto.randomUUID(),
        table: "expenses",
        id: item.id,
        original,
        row: { ...original, tracker_id },
      });
    }
  });
}
export function resolveEdit(uid: string, key: string, keepLocal: boolean) {
  return journal(uid, (j) => {
    const edit = j.queue.find((c) => c.key === key && c.problem);
    if (!edit) return;
    const same = (c: Edit) => c.table === edit.table && c.id === edit.id;
    const final = j.queue.filter(same).at(-1)!;
    j.queue = j.queue.filter((c) => !same(c));
    if (keepLocal) {
      j.queue.push({
        ...final,
        key: crypto.randomUUID(),
        problem: undefined,
        original: j.cloud[edit.table].find((r) => r.id === edit.id) ?? null,
      });
    }
  });
}
type Page = { account: string; cursor: number; changes: Change[] };
export interface Remote {
  changes: (cursor: number) => Promise<Page>;
  write: (edit: Edit) => Promise<string | null>;
  recurring: () => Promise<void>;
}

export async function syncJournal(
  uid: string,
  remote: Remote,
  active: () => boolean,
) {
  let state = await journal(uid);
  // Read only changed records. A failed request leaves the local copy and
  // outstanding edits intact, including a write whose response went missing.
  const blocked = new Set<string>();
  for (const edit of state.queue) {
    if (!active()) return;
    const id = edit.table + edit.id;
    if (edit.problem) blocked.add(id);
    if (blocked.has(id)) continue;
    const problem = await remote.write(edit);
    if (!active()) return;
    if (problem) blocked.add(id);
    await journal(uid, (j) => {
      const index = j.queue.findIndex((c) => c.key === edit.key);
      if (index < 0) return;
      if (problem) j.queue[index].problem = problem;
      else {
        j.cloud = merge(j.cloud, [edit]);
        j.queue.splice(index, 1);
      }
    });
  }
  if (!active()) return;
  await remote.recurring();
  while (active()) {
    state = await journal(uid);
    const page = await remote.changes(state.cursor);
    if (!active()) return;
    if (
      page.account !== uid ||
      page.cursor < state.cursor ||
      (page.changes.length && page.cursor === state.cursor)
    )
      throw Error("Couldn’t verify the sync response. Reopen Penny.");
    for (const change of page.changes) {
      if (
        change.row &&
        (change.row.user_id !== uid || change.id !== change.row.id)
      )
        throw Error("Sync stopped because the account changed.");
    }
    const finished = page.changes.length < 500;
    const updated = await journal(uid, (j) => {
      if (j.cursor !== state.cursor) return;
      j.cloud = merge(j.cloud, page.changes);
      j.cursor = page.cursor;
      if (finished) j.checked = Date.now();
    });
    if (finished) return updated;
  }
}
