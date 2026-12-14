/**
 * 分享課表：把課程代碼放進網址的 #share=…，不需要後端。
 * 開啟連結的人看到的是「當下」的課程資料；連結只含課程 ID 與暱稱，不含學號等個資。
 */
import { Course } from '../types';

export interface SharedSchedule {
  /** 分享者自己填的暱稱，可留空 */
  name: string;
  /** 已選上的課 */
  scheduleIds: string[];
  /** 預選中的課（分享時可選擇是否包含） */
  cartIds: string[];
}

const HASH_KEY = 'share';
const MAX_COURSES = 40;
const MAX_NAME = 20;

const toB64url = (text: string) => {
  let bin = '';
  new TextEncoder().encode(text).forEach(b => (bin += String.fromCharCode(b)));
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
};

const fromB64url = (s: string) => {
  const b64 = s.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s.length + 3) % 4);
  return new TextDecoder().decode(Uint8Array.from(atob(b64), c => c.charCodeAt(0)));
};

const cleanIds = (v: unknown): string[] =>
  Array.isArray(v)
    ? v.filter((x): x is string => typeof x === 'string' && /^[\w-]{1,40}$/.test(x)).slice(0, MAX_COURSES)
    : [];

/** 產生分享連結（以目前網址為基礎，去掉原本的 hash） */
export const buildShareUrl = (data: SharedSchedule): string => {
  const payload = toB64url(
    JSON.stringify({ v: 1, n: data.name.trim().slice(0, MAX_NAME), s: data.scheduleIds, c: data.cartIds })
  );
  const { origin, pathname, search } = window.location;
  return `${origin}${pathname}${search}#${HASH_KEY}=${payload}`;
};

/** 從網址 hash 讀出分享的課表；格式不對就回傳 null */
export const parseShareHash = (hash: string): SharedSchedule | null => {
  const m = /^#share=([A-Za-z0-9_-]{1,4000})$/.exec(hash);
  if (!m) return null;
  try {
    const raw = JSON.parse(fromB64url(m[1]));
    if (!raw || raw.v !== 1) return null;
    const name = typeof raw.n === 'string' ? raw.n.slice(0, MAX_NAME) : '';
    return { name, scheduleIds: cleanIds(raw.s), cartIds: cleanIds(raw.c) };
  } catch {
    return null;
  }
};

/** 關閉分享檢視後把 #share=… 從網址拿掉，重新整理才不會再跳出來 */
export const clearShareHash = () => {
  if (window.location.hash.startsWith(`#${HASH_KEY}=`)) {
    const { pathname, search } = window.location;
    window.history.replaceState(null, '', `${pathname}${search}`);
  }
};

/** 依 ID 找出課程，找不到的（例如課程已刪除）另外回報數量 */
export const resolveShared = (data: SharedSchedule, courses: Course[]) => {
  const byId = new Map(courses.map(c => [c.id, c]));
  const pick = (ids: string[]) => ids.map(id => byId.get(id)).filter((c): c is Course => !!c);
  const schedule = pick(data.scheduleIds);
  const cart = pick(data.cartIds).filter(c => !schedule.some(s => s.id === c.id));
  const missing = data.scheduleIds.length + data.cartIds.length - schedule.length - pick(data.cartIds).length;
  return { schedule, cart, missing };
};
