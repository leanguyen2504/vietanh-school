"use client";

import { useSyncExternalStore } from "react";

/** Danh sách người đang mở web (mã hồ sơ), do useOnlineCount trên thanh menu cập nhật. Dùng chung một kết nối, không lưu lịch sử. */
const EMPTY: ReadonlySet<string> = new Set();
let current: ReadonlySet<string> = EMPTY;
const listeners = new Set<() => void>();

export function setOnlineIds(ids: string[]) {
  if (ids.length === current.size && ids.every((x) => current.has(x))) return;
  current = new Set(ids);
  listeners.forEach((f) => f());
}

const subscribe = (f: () => void) => { listeners.add(f); return () => { listeners.delete(f); }; };

export const useOnlineIds = () => useSyncExternalStore(subscribe, () => current, () => EMPTY);
