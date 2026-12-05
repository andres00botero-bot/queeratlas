"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { EMPTY_ATLAS_COLLECTIONS, loadAtlasCollections, saveAtlasCollections } from "@/lib/memberAtlasCollections";

const emptyState = (owner = "") => ({ owner, data: EMPTY_ATLAS_COLLECTIONS, revision: 0, loading: true, saving: false, error: null, unavailable: false });

// Only explicit submissions write. No polling, realtime subscription or browser
// persistence of private notes. An account switch hides the old data immediately.
export function useAtlasCollections(userId, enabled = true) {
  const owner = enabled ? String(userId || "") : "";
  const [state, setState] = useState(() => emptyState());
  const stateRef = useRef(state);
  const currentOwner = useRef(owner);
  const generation = useRef(0);
  const busy = useRef(false);

  const reload = useCallback(async () => {
    if (currentOwner.current !== owner) return false;
    const token = ++generation.current;
    busy.current = false;
    const initial = emptyState(owner);
    stateRef.current = initial;
    setState(initial);
    if (!owner) {
      const empty = { ...emptyState(), loading: false };
      stateRef.current = empty;
      setState(empty);
      return false;
    }
    const result = await loadAtlasCollections(owner);
    if (token !== generation.current || currentOwner.current !== owner) return false;
    const next = { owner, data: result.data || EMPTY_ATLAS_COLLECTIONS, revision: result.revision || 0, loading: false, saving: false, error: result.error, unavailable: result.unavailable };
    stateRef.current = next;
    setState(next);
    return !result.error;
  }, [owner]);

  useEffect(() => {
    currentOwner.current = owner;
    let active = true;
    // Let React commit the account change before starting its private read.
    queueMicrotask(() => { if (active) void reload(); });
    return () => { active = false; generation.current += 1; };
  }, [owner, reload]);

  const updateDocument = useCallback(async (nextDocument) => {
    const snapshot = stateRef.current;
    if (!owner || currentOwner.current !== owner || snapshot.owner !== owner || snapshot.loading || snapshot.error || snapshot.unavailable || busy.current) return false;
    busy.current = true;
    const token = generation.current;
    setState((previous) => ({ ...previous, saving: true }));
    const result = await saveAtlasCollections(owner, nextDocument, { revision: snapshot.revision });
    if (token !== generation.current || currentOwner.current !== owner) return false;
    busy.current = false;
    const next = { ...snapshot, saving: false, data: result.data || snapshot.data, revision: result.revision ?? snapshot.revision, error: result.error, unavailable: result.unavailable };
    stateRef.current = next;
    setState(next);
    return !result.error;
  }, [owner]);

  const visible = state.owner === owner ? state : emptyState(owner);
  return { data: visible.data, loading: Boolean(owner && visible.loading), saving: visible.saving, error: visible.error, unavailable: visible.unavailable, updateDocument, reload };
}
