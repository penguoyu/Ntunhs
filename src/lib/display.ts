/**
 * 顯示設定：深色模式與字級。經由 src/lib/storage.ts 存在瀏覽器，所有帳號共用同一台裝置的設定。
 * 主題加在 <html class="dark">，字級改變 <html> 的 font-size（介面文字與間距都以 rem 計算，會一起放大）。
 */
import { STORAGE_KEYS, readJSON, writeJSON } from './storage';
export type ThemeMode = 'light' | 'dark' | 'system';
export type FontScale = 'md' | 'lg' | 'xl';

export interface DisplayPrefs {
  theme: ThemeMode;
  scale: FontScale;
}

const STORE_KEY = STORAGE_KEYS.displayPrefs;
export const DEFAULT_DISPLAY: DisplayPrefs = { theme: 'light', scale: 'md' };

export const FONT_SCALE_PERCENT: Record<FontScale, number> = { md: 100, lg: 112.5, xl: 125 };

export const loadDisplayPrefs = (): DisplayPrefs => {
  const saved = readJSON<Partial<DisplayPrefs> | null>(STORE_KEY, null, v => typeof v === 'object');
  if (!saved) return DEFAULT_DISPLAY;
  return {
    theme: saved.theme === 'dark' || saved.theme === 'system' ? saved.theme : 'light',
    scale: saved.scale === 'lg' || saved.scale === 'xl' ? saved.scale : 'md',
  };
};

export const saveDisplayPrefs = (prefs: DisplayPrefs) => {
  // 無法儲存時只在本次生效
  writeJSON(STORE_KEY, prefs);
};

const systemDark = () => window.matchMedia?.('(prefers-color-scheme: dark)').matches ?? false;

export const isDarkTheme = (theme: ThemeMode) => theme === 'dark' || (theme === 'system' && systemDark());

/** 把設定套用到 <html> */
export const applyDisplayPrefs = (prefs: DisplayPrefs) => {
  const root = document.documentElement;
  const dark = isDarkTheme(prefs.theme);
  root.classList.toggle('dark', dark);
  root.style.colorScheme = dark ? 'dark' : 'light';
  root.style.fontSize = prefs.scale === 'md' ? '' : `${FONT_SCALE_PERCENT[prefs.scale]}%`;
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', dark ? '#0b1220' : '#ffffff');
};

/** 「跟隨系統」時，系統切換深淺色要即時反應；回傳取消監聽的函式 */
export const watchSystemTheme = (getPrefs: () => DisplayPrefs) => {
  const mq = window.matchMedia?.('(prefers-color-scheme: dark)');
  if (!mq) return () => {};
  const onChange = () => {
    if (getPrefs().theme === 'system') applyDisplayPrefs(getPrefs());
  };
  mq.addEventListener('change', onChange);
  return () => mq.removeEventListener('change', onChange);
};
