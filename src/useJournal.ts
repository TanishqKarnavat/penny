import { useEffect, useRef, useState } from "react";
import { db, type Data, type Expense } from "./data";
import { attachExpenses } from "./journal";
import {
  journal,
  clearSynced,
  enqueue,
  fresh,
  resolveEdit,
  syncJournal,
  visibleData,
  type Journal,
  type Remote,
  type Row,
} from "./journal";

function remote(uid: string): Remote {
  return {
    async write(edit) {
      const { data, error } = await db!.rpc("penny_write", {
        account: uid,
        kind: edit.table,
        item: edit.id,
        original: edit.original,
        desired: edit.row,
      });
      if (error) {
        if (error.code === "23505")
          return "This name or month is already used. Keep the cloud version and edit that record.";
        if (error.code === "23503")
          return "A category or tracker is missing or still in use. Check the linked expenses and retry.";
        if (error.code?.startsWith("22") || error.code === "23514")
          return "The database rejected this entry. Check the value and retry.";
        throw error;
      }
      return data === true
        ? null
        : "Another device changed this entry. Choose the version to keep.";
    },
    async changes(cursor) {
      const { data, error } = await db!.rpc("penny_changes", {
        account: uid,
        since_revision: cursor,
      });
      if (error) throw error;
      return data;
    },
    async recurring() {
      const { error } = await db!.rpc("post_due_recurring");
      if (error) throw error;
    },
  };
}
export function useJournal(uid: string | undefined) {
  const [snapshot, setSnapshot] = useState<{ uid: string; state: Journal }>();
  const [issue, setIssue] = useState("");
  const [syncing, setSyncing] = useState(false);
  const actions = useRef({ run: () => {}, notify: () => {}, stop: () => {} });
  const state = snapshot?.uid === uid && snapshot ? snapshot.state : fresh();
  useEffect(() => {
    setIssue("");
    setSyncing(false);
    setSnapshot(undefined);
    if (!uid || !db) return;
    let stopped = false,
      running = false,
      again = false,
      ready = false;
    let retry = 0;
    const channel =
      typeof BroadcastChannel !== "undefined"
        ? new BroadcastChannel("penny-" + uid)
        : null;
    const show = (state: Journal) => {
      if (!stopped) setSnapshot({ uid, state });
    };
    const error = (e: any) => {
      if (!stopped)
        setIssue(e?.message || "Sync paused. Reconnect to try again.");
    };
    const read = () => journal(uid).then(show).catch(error);
    if (channel) channel.onmessage = read;
    const active = () => !stopped && navigator.onLine;
    async function work() {
      if (!active()) return;
      if (!ready) {
        const { error } = await db!.rpc("initialize_tracker");
        if (error) throw error;
        ready = true;
      }
      const updated = await syncJournal(uid!, remote(uid!), active);
      if (!stopped && updated) {
        show(updated);
        setIssue("");
        channel?.postMessage("synced");
      }
    }
    async function run() {
      if (!active()) return;
      if (running) {
        again = true;
        return;
      }
      running = true;
      setSyncing(true);
      try {
        if (navigator.locks)
          await navigator.locks.request("penny-sync-" + uid, work);
        else await work();
      } catch (e) {
        error(e);
        await read();
        if (active()) {
          clearTimeout(retry);
          retry = window.setTimeout(visible, 30000);
        }
      } finally {
        running = false;
        if (!stopped) setSyncing(false);
        if (again && !stopped) {
          again = false;
          void run();
        }
      }
    }
    const stop = () => {
      stopped = true;
    };
    actions.current = {
      run,
      stop,
      notify: () => channel?.postMessage("local"),
    };
    void read().then(run);
    const visible = () => {
      if (document.visibilityState === "visible") void run();
    };
    let timer = window.setInterval(visible, 60000);
    let debounce = 0;
    const wake = () => {
      clearTimeout(debounce);
      debounce = window.setTimeout(visible, 200);
    };
    const sub = db
      .channel("tracker-" + uid)
      .on("postgres_changes", { event: "*", schema: "public" }, wake)
      .subscribe((status) => {
        if (stopped) return;
        clearInterval(timer);
        timer = window.setInterval(
          visible,
          status === "SUBSCRIBED" ? 300000 : 60000,
        );
        if (status === "SUBSCRIBED") wake();
      });
    window.addEventListener("online", wake);
    window.addEventListener("focus", wake);
    document.addEventListener("visibilitychange", wake);
    return () => {
      stop();
      channel?.close();
      clearInterval(timer);
      clearTimeout(debounce);
      clearTimeout(retry);
      void db!.removeChannel(sub);
      window.removeEventListener("online", wake);
      window.removeEventListener("focus", wake);
      document.removeEventListener("visibilitychange", wake);
    };
  }, [uid]);
  const update = async (write: Promise<Journal>) => {
    const handler = actions.current;
    const result = await write;
    if (handler !== actions.current || !uid) return;
    setSnapshot({ uid, state: result });
    handler.notify();
    handler.run();
  };
  return {
    state,
    issue,
    syncing,
    data: visibleData(state),
    attach: (items: Expense[], id: string) =>
      update(attachExpenses(uid!, items, id)),
    save: (
      table: keyof Data,
      row: Row,
      remove: boolean,
      original: Row | null,
    ) => update(enqueue(uid!, table, row, remove, original)),
    resolve: (key: string, keep: boolean) =>
      update(resolveEdit(uid!, key, keep)).catch((e) => setIssue(e.message)),
    sync: () => actions.current.run(),
    async signout() {
      if ((await journal(uid!)).queue.length)
        throw Error("Sync your pending changes before signing out.");
      const { error } = await db!.auth.signOut({ scope: "local" });
      if (error) throw error;
      actions.current.stop();
      await clearSynced(uid!);
    },
  };
}
