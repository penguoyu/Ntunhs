import React, { useCallback, useEffect, useState } from 'react';
import { randomId } from '../lib/random';
import { History, RotateCcw, Search, Trash2, X } from 'lucide-react';
import { DAY_LABELS } from '../lib/schedule';
import { CURRENT_SEMESTER } from '../data/pastCourses';

const GRADE_NAMES = ['一', '二', '三', '四', '五', '六', '七'];
/** '3' → '三年級' */
export const gradeLabel = (g: string) => `${GRADE_NAMES[Number(g) - 1] ?? g}年級`;

/** 一次搜尋的完整條件（關鍵字＋所有篩選） */
export interface SearchSnapshot {
  keyword: string;
  department: string;
  category: string;
  days: number[];
  timeOfDay: string;
  /** 已取消的學分條件；舊紀錄可能還有，畫面上不再顯示 */
  credits?: string;
  /** 學制（四技／二技…，可複選）；舊紀錄沒有這個欄位，視為全部 */
  programs?: string[];
  onlyAvailable: boolean;
  onlyNoConflict: boolean;
  onlyPrereqMet: boolean;
  onlyEMI: boolean;
  onlyFavorites: boolean;
  /** 學期代碼，例如 '1142'；舊紀錄沒有這個欄位，視為本學期 */
  semester?: string;
  /** 開課年級 '1'～'4'；舊紀錄沒有這個欄位，視為全部 */
  grade?: string;
}

export interface RecentSearch extends SearchSnapshot {
  id: string;
  /** 最後一次使用的時間（ISO） */
  at: string;
}

export const MAX_RECENT = 5;

const signature = (s: SearchSnapshot) =>
  JSON.stringify([
    s.keyword.trim().toLowerCase(),
    s.department,
    s.category,
    [...s.days].sort(),
    s.timeOfDay,
    [...(s.programs ?? [])].sort(),
    s.onlyAvailable,
    s.onlyNoConflict,
    s.onlyPrereqMet,
    s.onlyEMI,
    s.onlyFavorites,
    s.semester ?? CURRENT_SEMESTER,
    s.grade ?? '全部',
  ]);

const load = (key: string): RecentSearch[] => {
  try {
    const raw = localStorage.getItem(key);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.slice(0, MAX_RECENT) : [];
  } catch {
    return [];
  }
};

/** 最近搜尋紀錄：存在本機 localStorage，每位使用者各自一份，最多 5 筆 */
export const useRecentSearches = (storageKey: string) => {
  const [items, setItems] = useState<RecentSearch[]>(() => load(storageKey));

  useEffect(() => setItems(load(storageKey)), [storageKey]);

  useEffect(() => {
    try {
      localStorage.setItem(storageKey, JSON.stringify(items));
    } catch {
      /* 無法寫入時只保留在這次瀏覽 */
    }
  }, [items, storageKey]);

  const record = useCallback((snap: SearchSnapshot) => {
    const sig = signature(snap);
    setItems(prev => {
      const rest = prev.filter(p => signature(p) !== sig);
      const entry: RecentSearch = {
        ...snap,
        keyword: snap.keyword.trim(),
        id: `${Date.now().toString(36)}${randomId(4)}`,
        at: new Date().toISOString(),
      };
      return [entry, ...rest].slice(0, MAX_RECENT);
    });
  }, []);

  const remove = useCallback((id: string) => setItems(prev => prev.filter(p => p.id !== id)), []);
  const clear = useCallback(() => setItems([]), []);

  return { items, record, remove, clear };
};

const relativeTime = (iso: string, now: number) => {
  const mins = Math.floor((now - new Date(iso).getTime()) / 60000);
  if (mins < 1) return '剛剛';
  if (mins < 60) return `${mins} 分鐘前`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours} 小時前`;
  const days = Math.floor(hours / 24);
  return days === 1 ? '昨天' : `${days} 天前`;
};

type ChipTone = 'dept' | 'keyword' | 'plain';

/** 把條件轉成畫面上的標籤 */
export const snapshotChips = (s: SearchSnapshot): { label: string; tone: ChipTone }[] => {
  const chips: { label: string; tone: ChipTone }[] = [];
  if (s.keyword.trim()) chips.push({ label: `「${s.keyword.trim()}」`, tone: 'keyword' });
  if (s.semester && s.semester !== CURRENT_SEMESTER)
    chips.push({ label: `${s.semester.slice(0, 3)}-${s.semester.slice(3)} 歷年`, tone: 'plain' });
  if (s.department !== '全部') chips.push({ label: s.department, tone: 'dept' });
  if (s.programs?.length) chips.push({ label: s.programs.join('・'), tone: 'plain' });
  if (s.grade && s.grade !== '全部') chips.push({ label: gradeLabel(s.grade), tone: 'plain' });
  if (s.category !== '全部') chips.push({ label: s.category, tone: 'plain' });
  if (s.days.length) chips.push({ label: [...s.days].sort().map(d => `週${DAY_LABELS[d - 1]}`).join('・'), tone: 'plain' });
  if (s.timeOfDay !== '全部') chips.push({ label: s.timeOfDay, tone: 'plain' });
  if (s.onlyAvailable) chips.push({ label: '有餘額', tone: 'plain' });
  if (s.onlyNoConflict) chips.push({ label: '不衝堂', tone: 'plain' });
  if (s.onlyPrereqMet) chips.push({ label: '符合先修', tone: 'plain' });
  if (s.onlyEMI) chips.push({ label: 'EMI', tone: 'plain' });
  if (s.onlyFavorites) chips.push({ label: '收藏', tone: 'plain' });
  if (!chips.length) chips.push({ label: '全部課程', tone: 'plain' });
  return chips;
};

const TONE: Record<ChipTone, string> = {
  dept: 'bg-primary text-white',
  keyword: 'bg-secondary-fixed/60 text-on-secondary-fixed',
  plain: 'bg-surface-container text-text-secondary',
};

interface RecentSearchPanelProps {
  items: RecentSearch[];
  onRestore: (s: RecentSearch) => void;
  onRemove: (id: string) => void;
  onClear: () => void;
  onClose: () => void;
}

export const RecentSearchPanel: React.FC<RecentSearchPanelProps> = ({ items, onRestore, onRemove, onClear, onClose }) => {
  const now = Date.now();
  return (
    <div className="absolute left-0 right-0 top-full mt-1.5 z-30 rounded-xl border border-border-subtle bg-surface-card shadow-xl overflow-hidden">
      <div className="flex items-center gap-2 px-4 py-2.5 bg-surface-container-low border-b border-border-subtle">
        <History size={16} className="text-primary" />
        <span className="text-sm font-semibold text-on-surface">最近搜尋紀錄</span>
        <span className="text-[0.6875rem] text-text-muted">最多保留 {MAX_RECENT} 筆</span>
        <button type="button" onClick={onClose} aria-label="關閉最近搜尋" className="ml-auto text-text-muted hover:text-on-surface">
          <X size={16} />
        </button>
      </div>
      {items.length === 0 ? (
        <p className="px-4 py-6 text-center text-xs text-text-muted">
          還沒有搜尋紀錄。輸入關鍵字或調整篩選條件後，系統會自動記下來，下次一鍵還原。
        </p>
      ) : (
        <ul className="divide-y divide-border-subtle">
          {items.map(item => (
            <li key={item.id} className="group flex items-center gap-2.5 px-4 py-2.5 hover:bg-surface-container-low">
              <Search size={15} className="text-text-muted shrink-0" />
              <button
                type="button"
                onClick={() => onRestore(item)}
                className="flex-1 min-w-0 flex flex-wrap gap-1 text-left"
                title="還原這組搜尋條件"
              >
                {snapshotChips(item).map((c, i) => (
                  <span key={i} className={`px-2 py-0.5 rounded-full text-[0.6875rem] font-semibold max-w-full truncate ${TONE[c.tone]}`}>
                    {c.label}
                  </span>
                ))}
              </button>
              <span className="text-[0.6875rem] text-text-muted whitespace-nowrap shrink-0">{relativeTime(item.at, now)}</span>
              <button
                type="button"
                onClick={() => onRestore(item)}
                className="shrink-0 px-2.5 py-1 rounded-lg bg-primary-fixed/60 text-on-primary-fixed text-xs font-semibold flex items-center gap-1 hover:bg-primary-fixed"
              >
                <RotateCcw size={13} /> 還原
              </button>
              <button
                type="button"
                onClick={() => onRemove(item.id)}
                aria-label="刪除這筆紀錄"
                className="shrink-0 w-6 h-6 rounded flex items-center justify-center text-text-muted opacity-60 hover:opacity-100 hover:text-conflict-danger"
              >
                <X size={14} />
              </button>
            </li>
          ))}
        </ul>
      )}
      <div className="flex items-center justify-between gap-2 px-4 py-2 border-t border-border-subtle bg-surface-container-low text-[0.6875rem] text-text-muted">
        <span>搜尋條件儲存於本機瀏覽器，離線也能用</span>
        {items.length > 0 && (
          <button type="button" onClick={onClear} className="flex items-center gap-1 text-conflict-danger font-medium hover:underline">
            <Trash2 size={12} /> 清除全部紀錄
          </button>
        )}
      </div>
    </div>
  );
};
