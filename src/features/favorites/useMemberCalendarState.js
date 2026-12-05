"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { readLocalJson, writeLocalJson } from "@/lib/storage";

// Old unscoped keys remain untouched. Importing them requires an explicit user
// action because their original owner cannot be established on shared devices.
export function useMemberCalendarState(userId, key, initialValue) {
  const owner = String(userId || "");
  const [initial] = useState(initialValue);
  const storageKey = owner ? `${key}:${owner}` : "";
  const [state, setState] = useState({ owner: "", value: initial });
  const current = useRef({ owner: "", value: initial });
  useEffect(() => {
    let active = true;
    const snapshot = { owner, value: storageKey ? readLocalJson(storageKey, initial) : initial };
    current.current = snapshot;
    queueMicrotask(() => { if (active) setState(snapshot); });
    return () => { active = false; current.current = { owner: "", value: initial }; };
  }, [owner, storageKey, initial]);
  const value = state.owner === owner ? state.value : initial;
  const update = useCallback((updater) => {
    if (!owner || current.current.owner !== owner) return;
    const next = typeof updater === "function" ? updater(current.current.value) : updater;
    current.current = { owner, value: next };
    setState({ owner, value: next });
    writeLocalJson(storageKey, next);
  }, [owner, storageKey]);
  return [value, update];
}
