import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  CalendarDays,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  GripVertical,
  Plus,
  RotateCcw,
  Search,
  Send,
  SlidersHorizontal,
  Star,
  Trash2,
  TriangleAlert,
  X,
  Check,
  MapPin,
  Hourglass,
  UserPlus,
  Footprints,
  History,
  Undo2,
  WandSparkles,
} from 'lucide-react';
import { Course, CourseSlot, StudentProfile, WaitlistEntry } from '../types';
import { transitionsOf } from '../lib/campus';
import { RecentSearchPanel, SearchSnapshot, gradeLabel, useRecentSearches } from './RecentSearches';
import { ACADEMIC_YEARS, CURRENT_SEMESTER, hasSemester, loadPastCourses, semesterText } from '../data/pastCourses';
import {
  CREDIT_LIMIT,
  Competition,
  DAY_LABELS,
  PERIOD_TIMES,
  slotsOf,
  slotRuns,
  admissionChance,
  checkPrerequisite,
  competitionLevel,
  conflictingIds,
  findConflicts,
  formatCourseTime,
  registeredCount,
  seatsLeft,
} from '../lib/schedule';
import { CURRENT_STAGE, SELECTION_STAGES } from '../data/semester';
import { STORAGE_KEYS } from '../lib/storage';
import { keywordTerms, matchesKeyword } from '../lib/courseSearch';
import { useEscape } from '../lib/useEscape';

const COMPETITION_STYLE: Record<Competition, { label: string; className: string }> = {
  open: { label: '登記未滿', className: 'text-secondary' },
  tight: { label: '競爭', className: 'text-amber-700' },
  hot: { label: '熱門', className: 'text-conflict-danger' },
  full: { label: '額滿', className: 'text-conflict-danger' },
};

interface CourseSelectionProps {
  courses: Course[];
  student: StudentProfile;
  semester: string;
  /** 已選上（含原班必修）的課程 */
  scheduleIds: string[];
  /** 預選清單，陣列順序即志願序 */
  cart: string[];
  favorites: string[];
  compact?: boolean;
  /** 開啟「分享課表」 */
  onShareSchedule?: () => void;
  /** 開啟「一鍵自動排課」 */
  onAutoSchedule?: () => void;
  /** 剛套用自動排課時可以復原成原本的預選清單；沒有可復原的內容時不傳 */
  onUndoAutoSchedule?: () => void;
  /** 進入頁面時預先套用的修別篩選（例如從畢業審查跳來時帶入「通識」） */
  initialCategory?: '全部' | '必修' | '選修' | '通識';
  onToggleCart: (courseId: string) => void;
  onReorderCart: (ids: string[]) => void;
  onToggleFavorite: (courseId: string) => void;
  onDropCourse: (courseId: string) => void;
  onSubmitCart: () => void;
  onViewCourseDetail: (course: Course) => void;
  /** FR-07 候補登記 */
  waitlist?: WaitlistEntry[];
  onToggleWaitlist?: (courseId: string) => void;
  /** 模擬有人退選釋出名額（示範用） */
  onSimulateRelease?: (courseId: string) => void;
  /** FR-08 打開教室位置地圖 */
  onOpenMap?: (course: Course) => void;
}

/** 學制選項，與學校「課程查詢」系統相同 */
const PROGRAMS = ['二專', '二技', '二技(三年)', '四技', '學士後多元專長', '碩士班', '博士班', '學士後學位學程', '學士後系'];

type CategoryFilter = '全部' | '必修' | '選修' | '通識';
type TimeFilter = '全部' | '上午' | '下午' | '晚上';
const PAGE_SIZE = 40;

type SortKey = 'default' | 'seats' | 'enrolled' | 'rating';

const TIME_RANGES: Record<Exclude<TimeFilter, '全部'>, number[]> = {
  上午: [1, 2, 3, 4],
  下午: [5, 6, 7, 8, 9],
  晚上: [10, 11, 12, 13, 14],
};

const matchCategory = (c: Course, f: CategoryFilter) => {
  if (f === '全部') return true;
  if (f === '通識') return c.category === '博雅通識' || c.college === '通識中心';
  if (f === '必修') return c.category.includes('必修');
  return c.category.includes('選修');
};

const Chip: React.FC<{
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
  disabled?: boolean;
  title?: string;
}> = ({ active, onClick, children, disabled, title }) => (
  <button
    type="button"
    onClick={onClick}
    aria-pressed={active}
    disabled={disabled}
    title={title}
    className={`px-2.5 py-1 rounded-lg text-xs font-medium border transition-colors ${
      active
        ? 'bg-primary text-white border-primary'
        : disabled
          ? 'bg-surface-card text-text-muted/60 border-border-subtle border-dashed cursor-not-allowed'
          : 'bg-surface-card text-text-secondary border-border-subtle hover:border-border-strong'
    }`}
  >
    {children}
  </button>
);

const Toggle: React.FC<{ checked: boolean; onChange: (v: boolean) => void; label: string; disabled?: boolean }> = ({
  checked,
  onChange,
  label,
  disabled,
}) => (
  <label
    className={`flex items-center gap-2 text-sm select-none ${
      disabled ? 'text-text-muted cursor-not-allowed' : 'text-on-surface cursor-pointer'
    }`}
  >
    <input
      type="checkbox"
      checked={checked && !disabled}
      disabled={disabled}
      onChange={e => onChange(e.target.checked)}
      className="w-4 h-4 rounded accent-primary"
    />
    {label}
  </label>
);

/* ------------------------------------------------------------------ */
/* 週課表                                                              */
/* ------------------------------------------------------------------ */

interface TimetableProps {
  scheduleCourses: Course[];
  cartCourses: Course[];
  preview: Course | null;
  maxPeriod: number;
  /** 剛加入預選的課，短暫閃一下讓使用者看到變化 */
  flashId?: string | null;
  onSelect: (c: Course) => void;
  /** 不顯示下方圖例（分享課表的檢視用） */
  hideLegend?: boolean;
}

/** 目前字級相對於標準字級的倍數（顯示設定可放大到 125%），課表格子高度跟著放大 */
const remScale = () =>
  typeof document === 'undefined' ? 1 : parseFloat(getComputedStyle(document.documentElement).fontSize) / 16 || 1;

/** 課表格子用的簡稱：去掉括號內的補充說明 */
const shortName = (name: string) => name.replace(/[（(][^）)]*[）)]/g, '').trim() || name;

type BlockKind = 'schedule' | 'cart' | 'preview';
type BlockEntry = { course: Course; kind: BlockKind; slot?: CourseSlot };
/** 同一天時段相連的一組課；超過一門代表衝堂，合併成一格顯示 */
type BlockGroup = { start: number; end: number; entries: BlockEntry[] };

export const Timetable: React.FC<TimetableProps> = ({
  scheduleCourses,
  cartCourses,
  preview,
  maxPeriod,
  flashId,
  onSelect,
  hideLegend = false,
}) => {
  const scale = remScale();
  const ROW_H = Math.round(44 * scale);
  const NAME_LINE_H = Math.round(13 * scale);
  const periods = Array.from({ length: maxPeriod }, (_, i) => i + 1);
  const cartRank = new Map(cartCourses.map((c, i) => [c.id, i + 1]));

  const blocks = useMemo(() => {
    const all: BlockEntry[] = [
      ...scheduleCourses.map(c => ({ course: c, kind: 'schedule' as const })),
      ...cartCourses
        .filter(c => !scheduleCourses.some(s => s.id === c.id))
        .map(c => ({ course: c, kind: 'cart' as const })),
    ];
    if (preview && !all.some(b => b.course.id === preview.id)) {
      all.push({ course: preview, kind: 'preview' });
    }

    // 依星期分欄；時段重疊的課併成同一組，不再擠成好幾條細欄
    const byDay: Record<number, BlockGroup[]> = {};
    for (let d = 1; d <= 7; d++) {
      // 一門課一週可能有多個時段，每個時段各畫一格
      const items = all
        .flatMap(b => slotsOf(b.course).filter(s => s.day === d).flatMap(slotRuns).map(slot => ({ ...b, slot })))
        .sort((a, b) => Math.min(...a.slot.periods) - Math.min(...b.slot.periods));
      const groups: BlockGroup[] = [];
      for (const b of items) {
        const start = Math.min(...b.slot.periods);
        const end = Math.max(...b.slot.periods);
        const last = groups[groups.length - 1];
        if (last && start <= last.end) {
          last.entries.push(b);
          last.end = Math.max(last.end, end);
        } else {
          groups.push({ start, end, entries: [b] });
        }
      }
      byDay[d] = groups;
    }
    return byDay;
  }, [scheduleCourses, cartCourses, preview]);

  // 平常只顯示週一到週五；有排到週末的課才多出該欄
  const shownDays = [1, 2, 3, 4, 5, 6, 7].filter(d => d <= 5 || (blocks[d] ?? []).length > 0);
  const gridStyle = { gridTemplateColumns: `${Math.round(34 * scale)}px repeat(${shownDays.length}, minmax(0, 1fr))` };

  const label = ({ course, kind }: BlockEntry) =>
    `${kind === 'cart' ? `#${cartRank.get(course.id)} ` : ''}${shortName(course.name)}`;

  return (
    <div className="rounded-xl border border-border-subtle overflow-hidden bg-surface-card">
      <div style={gridStyle} className="grid bg-surface-container-low text-[0.6875rem] font-semibold text-text-secondary">
        <div />
        {shownDays.map(day => DAY_LABELS[day - 1]).map(d => (
          <div key={d} className="py-1.5 text-center border-l border-border-subtle">
            週{d}
          </div>
        ))}
      </div>
      <div style={gridStyle} className="grid">
        <div>
          {periods.map(p => (
            <div
              key={p}
              style={{ height: ROW_H }}
              className="border-t border-border-subtle text-[0.6875rem] text-text-muted flex flex-col items-center justify-center leading-tight"
            >
              <span className="font-semibold text-text-secondary">{p}</span>
              <span>{PERIOD_TIMES[p]?.start}</span>
            </div>
          ))}
        </div>
        {shownDays.map(day => (
          <div key={day} className="relative border-l border-border-subtle" style={{ height: ROW_H * maxPeriod }}>
            {periods.map(p => (
              <div
                key={p}
                className="absolute left-0 right-0 border-t border-border-subtle"
                style={{ top: (p - 1) * ROW_H }}
              />
            ))}
            {(blocks[day] ?? []).map(({ start, end, entries }) => {
              const height = (end - start + 1) * ROW_H - 4;
              const pos = { top: (start - 1) * ROW_H + 2, height, left: 2, right: 2 };

              if (entries.length > 1) {
                const onlyPreview = entries.filter(e => e.kind !== 'preview').length < 2;
                return (
                  <div
                    key={`${start}-${entries.map(e => e.course.id).join('+')}`}
                    title={entries.map(e => `${e.course.name}｜${formatCourseTime(e.course)}`).join('\n')}
                    className={`absolute rounded-md border px-1.5 py-1 overflow-hidden flex flex-col gap-0.5 bg-red-50 border-conflict-danger text-red-800 ${
                      onlyPreview ? 'border-dashed' : ''
                    } ${entries.some(e => e.course.id === flashId) ? 'flash-added' : ''}`}
                    style={pos}
                  >
                    <span className="flex items-center gap-0.5 text-[0.6875rem] font-semibold leading-3 shrink-0">
                      <TriangleAlert size={10} className="shrink-0" />
                      {entries.length} 門衝堂
                    </span>
                    {entries.map(e => (
                      <button
                        key={e.course.id}
                        type="button"
                        onClick={() => onSelect(e.course)}
                        disabled={e.kind === 'preview'}
                        className={`text-left text-[0.6875rem] font-semibold truncate hover:underline shrink-0 ${
                          e.kind === 'preview' ? 'opacity-60 italic' : ''
                        }`}
                        style={{ lineHeight: `${NAME_LINE_H}px` }}
                      >
                        {label(e)}
                      </button>
                    ))}
                  </div>
                );
              }

              const { course, kind, slot } = entries[0];
              const showRoom = end > start;
              // 依格子高度決定課名最多顯示幾行，超出以 … 收尾
              const nameLines = Math.max(1, Math.floor((height - 6 - (showRoom ? 12 * scale : 0)) / NAME_LINE_H));
              const tone =
                kind === 'schedule'
                  ? 'bg-primary-fixed border-primary-container text-on-primary-fixed'
                  : kind === 'cart'
                    ? 'bg-secondary-fixed/40 border-secondary border-dashed text-on-secondary-fixed'
                    : 'bg-surface-container border-border-strong border-dashed text-text-secondary';
              return (
                <button
                  key={`${kind}-${course.id}-${start}`}
                  type="button"
                  onClick={() => onSelect(course)}
                  title={`${course.name}｜${formatCourseTime(course)}｜${course.location}`}
                  className={`absolute rounded-md border px-1.5 py-1 text-left overflow-hidden flex flex-col transition-shadow hover:shadow-md ${tone} ${
                    kind === 'preview' ? 'opacity-80 pointer-events-none' : ''
                  } ${course.id === flashId ? 'flash-added' : ''}`}
                  style={pos}
                >
                  <span
                    className="text-[0.6875rem] font-semibold break-all"
                    style={{
                      lineHeight: `${NAME_LINE_H}px`,
                      display: '-webkit-box',
                      WebkitLineClamp: nameLines,
                      WebkitBoxOrient: 'vertical',
                      overflow: 'hidden',
                    }}
                  >
                    {kind === 'cart' && <span className="font-semibold mr-0.5">#{cartRank.get(course.id)}</span>}
                    {shortName(course.name)}
                  </span>
                  {showRoom && (
                    <span className="mt-auto text-[0.6875rem] leading-3 opacity-75 truncate">{slot?.room || course.room}</span>
                  )}
                </button>
              );
            })}
          </div>
        ))}
      </div>
      {!hideLegend && (
      <div className="flex flex-wrap gap-x-3 gap-y-1 px-3 py-2 border-t border-border-subtle text-[0.6875rem] text-text-muted">
        <span className="flex items-center gap-1">
          <span className="w-3 h-3 rounded-sm bg-primary-fixed border border-primary-container" />
          已選上
        </span>
        <span className="flex items-center gap-1">
          <span className="w-3 h-3 rounded-sm bg-secondary-fixed/40 border border-dashed border-secondary" />
          預選（#志願序）
        </span>
        <span className="flex items-center gap-1">
          <span className="w-3 h-3 rounded-sm bg-red-50 border border-conflict-danger" />
          衝堂
        </span>
      </div>
      )}
    </div>
  );
};

/* ------------------------------------------------------------------ */
/* 主頁面                                                              */
/* ------------------------------------------------------------------ */

export const CourseSelection: React.FC<CourseSelectionProps> = ({
  courses,
  student,
  semester,
  scheduleIds,
  cart,
  favorites,
  compact = false,
  onShareSchedule,
  onAutoSchedule,
  onUndoAutoSchedule,
  initialCategory = '全部',
  onToggleCart,
  onReorderCart,
  onToggleFavorite,
  onDropCourse,
  onSubmitCart,
  onViewCourseDetail,
  waitlist = [],
  onToggleWaitlist,
  onSimulateRelease,
  onOpenMap,
}) => {
  // 篩選條件
  const [keyword, setKeyword] = useState('');
  // FR-02：依登入者的學籍自動帶入本系
  const homeDepartment = useMemo(
    () => Array.from(new Set(courses.map(c => c.department))).find(d => student.department?.startsWith(d)) ?? '全部',
    [courses, student.department]
  );
  const [department, setDepartment] = useState(homeDepartment);
  // 學年度＋學期：本學期可選課，110～114 學年度為歷年開課（僅供查詢）
  const [semesterCode, setSemesterCode] = useState(CURRENT_SEMESTER);
  const isPast = semesterCode !== CURRENT_SEMESTER;
  const [pastCourses, setPastCourses] = useState<Course[] | null>(null);
  const [pastError, setPastError] = useState(false);
  useEffect(() => {
    if (!isPast) return;
    let alive = true;
    setPastCourses(null);
    setPastError(false);
    loadPastCourses(semesterCode)
      .then(list => alive && setPastCourses(list))
      .catch(() => alive && setPastError(true));
    return () => {
      alive = false;
    };
  }, [semesterCode, isPast]);
  const [grade, setGrade] = useState('全部');
  const [category, setCategory] = useState<CategoryFilter>(initialCategory);
  const [days, setDays] = useState<number[]>([]);
  const [timeOfDay, setTimeOfDay] = useState<TimeFilter>('全部');
  // 學制（可複選，選項同學校課程查詢系統；空陣列代表全部）
  const [programs, setPrograms] = useState<string[]>([]);
  const [onlyAvailable, setOnlyAvailable] = useState(false);
  const [onlyNoConflict, setOnlyNoConflict] = useState(false);
  const [onlyPrereqMet, setOnlyPrereqMet] = useState(false);
  const [onlyEMI, setOnlyEMI] = useState(false);
  const [onlyFavorites, setOnlyFavorites] = useState(false);
  const [sortKey, setSortKey] = useState<SortKey>('default');

  // 最近搜尋紀錄（每位使用者各自一份，存在本機）
  const recent = useRecentSearches(STORAGE_KEYS.recentSearches(student.studentId || 'guest'));
  const [historyOpen, setHistoryOpen] = useState(false);
  const searchBoxRef = useRef<HTMLDivElement>(null);
  const snapshot: SearchSnapshot = useMemo(
    () => ({
      keyword, department, category, days, timeOfDay, programs,
      onlyAvailable, onlyNoConflict, onlyPrereqMet, onlyEMI, onlyFavorites,
      semester: semesterCode, grade,
    }),
    [keyword, department, category, days, timeOfDay, programs, onlyAvailable, onlyNoConflict, onlyPrereqMet, onlyEMI, onlyFavorites, semesterCode, grade]
  );
  // 預設條件（本系或全部系所、其他條件都沒設）不記錄，例如按「清除所有條件」後
  const isDefaultSearch =
    !keyword.trim() && (department === homeDepartment || department === '全部') &&
    (category === initialCategory || category === '全部') && !days.length &&
    timeOfDay === '全部' && !programs.length && !isPast && grade === '全部' &&
    ![onlyAvailable, onlyNoConflict, onlyPrereqMet, onlyEMI, onlyFavorites].some(Boolean);
  // 停止輸入／調整篩選 1.5 秒後自動記下這組條件；按 Enter 會立刻記錄
  const { record } = recent;
  useEffect(() => {
    if (isDefaultSearch) return;
    const t = window.setTimeout(() => record(snapshot), 1500);
    return () => window.clearTimeout(t);
  }, [snapshot, isDefaultSearch, record]);
  useEffect(() => {
    if (!historyOpen) return;
    const onDown = (e: MouseEvent) => {
      if (!searchBoxRef.current?.contains(e.target as Node)) setHistoryOpen(false);
    };
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, [historyOpen]);
  const restoreSearch = (s: SearchSnapshot) => {
    setKeyword(s.keyword);
    setDepartment(s.department);
    setCategory(s.category as CategoryFilter);
    setDays(s.days);
    setTimeOfDay(s.timeOfDay as TimeFilter);
    // 舊紀錄的學分條件已取消，不還原
    setPrograms(s.programs ?? []);
    setOnlyAvailable(s.onlyAvailable);
    setOnlyNoConflict(s.onlyNoConflict);
    setOnlyPrereqMet(s.onlyPrereqMet);
    setOnlyEMI(s.onlyEMI);
    setOnlyFavorites(s.onlyFavorites);
    setSemesterCode(s.semester && hasSemester(s.semester) ? s.semester : CURRENT_SEMESTER);
    setGrade(s.grade ?? '全部');
    setHistoryOpen(false);
    record(s);
  };

  // 介面狀態
  const [preview, setPreview] = useState<Course | null>(null);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [sheetOpen, setSheetOpen] = useState(false);
  useEscape(() => setFiltersOpen(false), filtersOpen);
  useEscape(() => setSheetOpen(false), sheetOpen);
  const [dragId, setDragId] = useState<string | null>(null);
  const [stageMore, setStageMore] = useState(false);
  // 剛加入預選的課：右側面板捲到該列並閃一下
  const [flashId, setFlashId] = useState<string | null>(null);
  const prevCartRef = useRef<string[]>(cart);
  const flashRowRef = useRef<HTMLLIElement>(null);
  useEffect(() => {
    const added = cart.find(id => !prevCartRef.current.includes(id));
    prevCartRef.current = cart;
    if (!added) return;
    setFlashId(added);
    const t = window.setTimeout(() => setFlashId(null), 1600);
    return () => window.clearTimeout(t);
  }, [cart]);
  useEffect(() => {
    if (flashId) flashRowRef.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }, [flashId]);
  const stagesRef = useRef<HTMLOListElement>(null);

  const updateStageFade = () => {
    const el = stagesRef.current;
    if (el) setStageMore(el.scrollLeft + el.clientWidth < el.scrollWidth - 2);
  };

  // 階段列放不下時，先把目前階段捲到可見範圍
  useEffect(() => {
    const el = stagesRef.current;
    const current = el?.querySelector<HTMLElement>('[aria-current="step"]');
    if (el && current) el.scrollLeft = Math.max(0, current.offsetLeft - 8);
    updateStageFade();
    window.addEventListener('resize', updateStageFade);
    return () => window.removeEventListener('resize', updateStageFade);
  }, []);

  const courseMap = useMemo(() => new Map(courses.map(c => [c.id, c])), [courses]);
  const scheduleCourses = useMemo(
    () => scheduleIds.map(id => courseMap.get(id)).filter((c): c is Course => !!c),
    [scheduleIds, courseMap]
  );
  const cartCourses = useMemo(
    () => cart.map(id => courseMap.get(id)).filter((c): c is Course => !!c),
    [cart, courseMap]
  );
  const plannedCourses = useMemo(
    () => [...scheduleCourses, ...cartCourses.filter(c => !scheduleIds.includes(c.id))],
    [scheduleCourses, cartCourses, scheduleIds]
  );

  // 列表的資料來源：本學期，或切換到的歷年學期
  const listCourses = useMemo(() => (isPast ? pastCourses ?? [] : courses), [isPast, pastCourses, courses]);
  const pastLoading = isPast && !pastCourses && !pastError;

  const departments = useMemo(
    () => Array.from(new Set(listCourses.map(c => c.department))).sort((a, b) => a.localeCompare(b, 'zh-Hant')),
    [listCourses]
  );
  // 目前開課系所（與學年度）實際有課的學制，例如資管系只有四技；其他學制的按鈕顯示為不可按
  const availablePrograms = useMemo(
    () =>
      new Set(
        listCourses
          .filter(c => department === '全部' || c.department === department)
          .map(c => c.program)
          .filter((p): p is string => !!p)
      ),
    [listCourses, department]
  );
  const gradeOptions = useMemo(
    () => Array.from(new Set(listCourses.map(c => c.grade).filter((g): g is string => !!g))).sort(),
    [listCourses]
  );
  // 學生自己的年級（例如「三年級」→ '3'），用來提供「帶入我的年級」
  const myGrade = useMemo(
    () => ['一', '二', '三', '四', '五', '六', '七'].findIndex(n => student.grade?.startsWith(n)) + 1,
    [student.grade]
  );
  // 課表列數：平常顯示到第 9 節，有排晚上的課（或正在預覽）才往下延伸
  const maxPeriod = useMemo(
    () => Math.max(9, ...[...plannedCourses, ...(preview ? [preview] : [])].flatMap(c => slotsOf(c).flatMap(s => s.periods))),
    [plannedCourses, preview]
  );

  // 符合條件的課程；系所先不篩，才知道其他系所還有幾門符合
  const matched = useMemo(() => {
    const terms = keywordTerms(keyword);
    const list = listCourses.filter(c => {
      if (!matchesKeyword(c, terms)) return false;
      if (grade !== '全部' && c.grade !== grade) return false;
      if (!matchCategory(c, category)) return false;
      const slots = slotsOf(c);
      if (days.length && !slots.some(s => days.includes(s.day))) return false;
      if (timeOfDay !== '全部' && !slots.some(s => s.periods.some(p => TIME_RANGES[timeOfDay].includes(p)))) return false;
      if (programs.length && !programs.includes(c.program ?? '')) return false;
      if (onlyEMI && !c.isEMI) return false;
      // 下面四項跟本學期的選課有關，查詢歷年開課時不套用
      if (!isPast) {
        if (onlyAvailable && seatsLeft(c) === 0) return false;
        if (onlyFavorites && !favorites.includes(c.id)) return false;
        if (onlyPrereqMet && !checkPrerequisite(c, student).met) return false;
        if (onlyNoConflict && findConflicts(c, plannedCourses).length > 0) return false;
      }
      return true;
    });
    if (sortKey === 'seats') list.sort((a, b) => seatsLeft(b) - seatsLeft(a));
    if (sortKey === 'enrolled') list.sort((a, b) => b.enrolled - a.enrolled);
    if (sortKey === 'rating') list.sort((a, b) => b.rating - a.rating);
    return list;
  }, [
    listCourses, keyword, grade, category, days, timeOfDay, programs, onlyAvailable, onlyEMI,
    onlyFavorites, onlyPrereqMet, onlyNoConflict, sortKey, favorites, student, plannedCourses, isPast,
  ]);
  const filtered = useMemo(
    () => (department === '全部' ? matched : matched.filter(c => c.department === department)),
    [matched, department]
  );
  /** 其他條件都符合、只因為選了開課系所而沒有列出來的課 */
  const inOtherDepartments = matched.length - filtered.length;

  // 課程很多時分批顯示，篩選條件改變就回到第一批
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  useEffect(() => setVisibleCount(PAGE_SIZE), [filtered]);

  const activeFilterCount =
    (isPast ? 1 : 0) +
    (grade !== '全部' ? 1 : 0) +
    (department !== '全部' ? 1 : 0) +
    (category !== '全部' ? 1 : 0) +
    (days.length ? 1 : 0) +
    (timeOfDay !== '全部' ? 1 : 0) +
    (programs.length ? 1 : 0) +
    (isPast ? [onlyEMI] : [onlyAvailable, onlyNoConflict, onlyPrereqMet, onlyEMI, onlyFavorites]).filter(Boolean).length;

  const resetFilters = () => {
    setKeyword('');
    setSemesterCode(CURRENT_SEMESTER);
    setGrade('全部');
    setDepartment('全部');
    setCategory('全部');
    setDays([]);
    setTimeOfDay('全部');
    setPrograms([]);
    setOnlyAvailable(false);
    setOnlyNoConflict(false);
    setOnlyPrereqMet(false);
    setOnlyEMI(false);
    setOnlyFavorites(false);
  };

  const scheduleCredits = scheduleCourses.reduce((s, c) => s + c.credits, 0);
  const cartOnly = cartCourses.filter(c => !scheduleIds.includes(c.id));
  const cartCredits = cartOnly.reduce((s, c) => s + c.credits, 0);
  const totalCredits = scheduleCredits + cartCredits;
  const plannedClash = conflictingIds(plannedCourses);
  // FR-08：下課後要換教室的銜接，列出步行時間不夠或很趕的
  const transitions = useMemo(() => transitionsOf(plannedCourses), [plannedCourses]);
  // 牽涉預選課的銜接另外標示；正式課表的排前面
  const involvesCart = (t: (typeof transitions)[number]) =>
    !scheduleIds.includes(t.prev.course.id) || !scheduleIds.includes(t.next.course.id);
  const rushTransitions = transitions
    .filter(t => t.level !== 'ok')
    .sort((a, b) => Number(involvesCart(a)) - Number(involvesCart(b)));
  const officialTransitionCount = transitions.filter(t => !involvesCart(t)).length;
  const waitCourses = waitlist
    .map(w => ({ entry: w, course: courseMap.get(w.courseId) }))
    .filter((x): x is { entry: WaitlistEntry; course: Course } => !!x.course);

  const moveCart = (id: string, delta: number) => {
    const idx = cart.indexOf(id);
    const to = idx + delta;
    if (idx < 0 || to < 0 || to >= cart.length) return;
    const next = [...cart];
    [next[idx], next[to]] = [next[to], next[idx]];
    onReorderCart(next);
  };

  const dropOn = (targetId: string) => {
    if (!dragId || dragId === targetId) return;
    const next = cart.filter(id => id !== dragId);
    next.splice(next.indexOf(targetId), 0, dragId);
    onReorderCart(next);
    setDragId(null);
  };

  /* ---------------- 篩選面板 ---------------- */
  const currentYear = semesterCode.slice(0, 3);
  const chooseYear = (y: string) =>
    setSemesterCode(hasSemester(y + semesterCode.slice(3)) ? y + semesterCode.slice(3) : hasSemester(`${y}1`) ? `${y}1` : `${y}2`);

  const filterPanel = (
    <div className="space-y-5">
      <div>
        <p className="text-xs font-medium text-text-secondary mb-1.5">學年度</p>
        <div className="flex flex-wrap gap-1.5">
          {ACADEMIC_YEARS.map(y => (
            <Chip key={y} active={currentYear === y} onClick={() => chooseYear(y)}>
              {y}
            </Chip>
          ))}
        </div>
        <div className="mt-1.5 flex flex-wrap gap-1.5">
          {['1', '2'].map(t => {
            const code = currentYear + t;
            const exists = hasSemester(code);
            return (
              <Chip
                key={t}
                active={semesterCode === code}
                disabled={!exists}
                title={exists ? undefined : `${currentYear} 學年度第 ${t} 學期還沒有開課資料`}
                onClick={() => exists && setSemesterCode(code)}
              >
                {t === '1' ? '上學期' : '下學期'}
              </Chip>
            );
          })}
        </div>
        <p className={`mt-1 text-[0.6875rem] ${isPast ? 'text-amber-700' : 'text-text-muted'}`}>
          {isPast ? '歷年開課，僅供查詢，不能預選' : `${CURRENT_SEMESTER.slice(0, 3)} 上學期為本學期，可預選`}
        </p>
      </div>

      <div>
        <label htmlFor="dept" className="block text-xs font-medium text-text-secondary mb-1.5">
          開課系所
        </label>
        <select
          id="dept"
          value={department}
          onChange={e => setDepartment(e.target.value)}
          className="w-full px-3 py-2 rounded-lg border border-border-subtle bg-surface-card text-sm"
        >
          <option value="全部">全部系所</option>
          {departments.map(d => (
            <option key={d} value={d}>
              {d}
            </option>
          ))}
        </select>
        {homeDepartment !== '全部' && department === homeDepartment && (
          <p className="mt-1 text-[0.6875rem] text-secondary">已依您的學籍帶入本系，可改選其他系所</p>
        )}
      </div>

      <div>
        <p className="text-xs font-medium text-text-secondary mb-1.5">學制（可複選）</p>
        <div className="flex flex-wrap gap-1.5">
          <Chip active={!programs.length} onClick={() => setPrograms([])}>
            全部
          </Chip>
          {PROGRAMS.map(p => {
            const active = programs.includes(p);
            const has = availablePrograms.has(p);
            return (
              <Chip
                key={p}
                active={active}
                disabled={!has && !active}
                title={has ? undefined : `${department === '全部' ? '' : department}目前資料沒有${p}的課`}
                onClick={() => setPrograms(prev => (active ? prev.filter(x => x !== p) : [...prev, p]))}
              >
                {p}
              </Chip>
            );
          })}
        </div>
        <p className="mt-1 text-[0.6875rem] text-text-muted">虛線為目前資料沒有開課的學制</p>
      </div>

      <div>
        <p className="text-xs font-medium text-text-secondary mb-1.5">年級</p>
        <div className="flex flex-wrap gap-1.5">
          <Chip active={grade === '全部'} onClick={() => setGrade('全部')}>
            全部
          </Chip>
          {gradeOptions.map(g => (
            <Chip key={g} active={grade === g} onClick={() => setGrade(g)}>
              {gradeLabel(g)}
            </Chip>
          ))}
        </div>
        {myGrade > 0 && grade !== String(myGrade) && gradeOptions.includes(String(myGrade)) && (
          <button
            type="button"
            onClick={() => setGrade(String(myGrade))}
            className="mt-1 text-[0.6875rem] text-primary hover:underline"
          >
            帶入我的年級（{student.grade}）
          </button>
        )}
      </div>

      <div>
        <p className="text-xs font-medium text-text-secondary mb-1.5">修別</p>
        <div className="flex flex-wrap gap-1.5">
          {(['全部', '必修', '選修', '通識'] as CategoryFilter[]).map(c => (
            <Chip key={c} active={category === c} onClick={() => setCategory(c)}>
              {c}
            </Chip>
          ))}
        </div>
      </div>

      <div>
        <p className="text-xs font-medium text-text-secondary mb-1.5">星期（可複選）</p>
        <div className="flex flex-wrap gap-1.5">
          {DAY_LABELS.map((d, i) => (
            <Chip
              key={d}
              active={days.includes(i + 1)}
              onClick={() =>
                setDays(prev => (prev.includes(i + 1) ? prev.filter(x => x !== i + 1) : [...prev, i + 1]))
              }
            >
              {d}
            </Chip>
          ))}
        </div>
      </div>

      <div>
        <p className="text-xs font-medium text-text-secondary mb-1.5">時段</p>
        <div className="flex flex-wrap gap-1.5">
          {(['全部', '上午', '下午', '晚上'] as TimeFilter[]).map(t => (
            <Chip key={t} active={timeOfDay === t} onClick={() => setTimeOfDay(t)}>
              {t}
            </Chip>
          ))}
        </div>
      </div>

      <div className="space-y-2.5 pt-1">
        <Toggle checked={onlyAvailable} onChange={setOnlyAvailable} label="有餘額" disabled={isPast} />
        <Toggle checked={onlyNoConflict} onChange={setOnlyNoConflict} label="不衝堂" disabled={isPast} />
        <Toggle checked={onlyPrereqMet} onChange={setOnlyPrereqMet} label="符合先修" disabled={isPast} />
        <Toggle checked={onlyEMI} onChange={setOnlyEMI} label="全英語授課 (EMI)" />
        <Toggle checked={onlyFavorites} onChange={setOnlyFavorites} label="收藏" disabled={isPast} />
        {isPast && <p className="text-[0.6875rem] text-text-muted">查詢歷年開課時，有餘額、不衝堂、符合先修、收藏不適用</p>}
      </div>

      <button
        type="button"
        onClick={resetFilters}
        className="w-full flex items-center justify-center gap-1.5 py-2 rounded-lg border border-border-subtle text-sm text-text-secondary hover:bg-surface-container-low"
      >
        <RotateCcw size={14} /> 清除所有條件
      </button>
    </div>
  );

  /* ---------------- 課程列表 ---------------- */
  const courseRow = (c: Course) => {
    // 歷年開課：只顯示當學期實際修課人數，不能預選、收藏或候補
    const archived = !!c.archivedSemester;
    const inCart = cart.includes(c.id);
    const inSchedule = scheduleIds.includes(c.id);
    const clashes = inSchedule || archived ? [] : findConflicts(c, plannedCourses);
    const prereq = archived ? { met: true, missing: [] as string[][] } : checkPrerequisite(c, student);
    const left = seatsLeft(c);
    const competition = COMPETITION_STYLE[competitionLevel(c)];
    const isFav = favorites.includes(c.id);
    const wait = waitlist.find(w => w.courseId === c.id);
    const canWait = !!onToggleWaitlist && !inSchedule && !inCart && (left === 0 || !!wait);

    return (
      <li
        key={c.id}
        onMouseEnter={archived ? undefined : () => setPreview(c)}
        onMouseLeave={archived ? undefined : () => setPreview(p => (p?.id === c.id ? null : p))}
        className={`p-3 sm:p-4 rounded-xl border bg-surface-card transition-colors ${
          inCart || inSchedule ? 'border-secondary/50' : 'border-border-subtle hover:border-border-strong'
        }`}
      >
        <div className="flex items-start gap-3">
          <div className="flex-1 min-w-0">
            <div className="flex flex-wrap items-center gap-1.5 text-[0.6875rem]">
              <span className="font-mono text-text-muted">{c.code}</span>
              <span
                className={`px-1.5 py-0.5 rounded font-semibold ${
                  c.category.includes('必修')
                    ? 'bg-primary-fixed text-on-primary-fixed'
                    : c.category === '博雅通識'
                      ? 'bg-sky-100 text-sky-800'
                      : 'bg-surface-container text-text-secondary'
                }`}
              >
                {c.category}
              </span>
              <span className="px-1.5 py-0.5 rounded border border-border-subtle text-text-secondary font-semibold">
                {c.credits} 學分
              </span>
              {c.isEMI && <span className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 font-semibold">EMI</span>}
            </div>
            <button
              type="button"
              onClick={() => onViewCourseDetail(c)}
              className="mt-1 text-left font-semibold text-[0.9375rem] text-on-surface hover:text-primary hover:underline"
            >
              {c.name}
            </button>
            <p className="mt-0.5 text-xs text-text-secondary flex flex-wrap items-center gap-x-1">
              <span>{c.teacher} ・ {formatCourseTime(c)} ・</span>
              {onOpenMap && !archived && c.room && c.room !== '未排' ? (
                <button
                  type="button"
                  onClick={() => onOpenMap(c)}
                  title="查看教室位置與步行時間"
                  className="inline-flex items-center gap-0.5 text-primary font-medium hover:underline"
                >
                  <MapPin size={12} />
                  {c.room}
                </button>
              ) : (
                <span>{c.room || c.location}</span>
              )}
            </p>
            <p className="text-[0.6875rem] text-text-muted truncate">
              {[c.department, c.program, c.className && `開課班級 ${c.className}`].filter(Boolean).join(' ・ ')}
            </p>

            {(clashes.length > 0 || !prereq.met || inSchedule) && (
              <div className="mt-2 space-y-1 text-xs">
                {inSchedule && (
                  <p className="flex items-center gap-1 text-secondary font-medium">
                    <Check size={13} /> 已在課表中
                  </p>
                )}
                {clashes.length > 0 && (
                  <p className="flex items-start gap-1 text-conflict-danger font-medium">
                    <TriangleAlert size={13} className="mt-0.5 shrink-0" />
                    與 {clashes.map(x => `《${x.name}》`).join('、')} 衝堂
                  </p>
                )}
                {!prereq.met && (
                  <p className="flex items-start gap-1 text-amber-700 font-medium">
                    <TriangleAlert size={13} className="mt-0.5 shrink-0" />
                    未符合先修：{prereq.missing.map(g => g.join(' 或 ')).join('，以及 ')}
                  </p>
                )}
              </div>
            )}
          </div>

          {archived ? (
            <div className="flex flex-col items-end gap-1 shrink-0 text-right">
              <span className="text-xs font-medium text-text-secondary">修課 {c.enrolled} 人</span>
              <span className="text-[0.6875rem] text-text-muted whitespace-nowrap">
                {c.archivedSemester!.slice(0, 3)}-{c.archivedSemester!.slice(3)} 實際人數
              </span>
              <span className="mt-1 px-2 py-0.5 rounded-md border border-dashed border-border-strong text-[0.6875rem] text-text-muted whitespace-nowrap">
                僅供查詢
              </span>
            </div>
          ) : (
          <div className="flex flex-col items-end gap-2 shrink-0">
            <div
              className="flex flex-col items-end gap-1"
              title={`已選 ${c.enrolled}／上限 ${c.capacity}${inSchedule ? '' : `，本階段登記 ${registeredCount(c)} 人`}`}
            >
              <span className={`text-xs font-medium ${inSchedule ? 'text-secondary' : competition.className}`}>
                {inSchedule ? '已選上' : competition.label}
              </span>
              <span className="w-16 h-1 rounded-full bg-surface-container overflow-hidden" aria-hidden>
                <span
                  className={`block h-full rounded-full ${left === 0 ? 'bg-conflict-danger' : 'bg-secondary'}`}
                  style={{ width: `${Math.min(100, (c.enrolled / c.capacity) * 100)}%` }}
                />
              </span>
              <span className="text-[0.6875rem] text-text-muted whitespace-nowrap">
                餘 {left}
                {!inSchedule && left > 0 && ` ・ 登記 ${registeredCount(c)}`}
              </span>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => onToggleFavorite(c.id)}
                aria-label={isFav ? '取消收藏' : '收藏'}
                className={`w-8 h-8 rounded-lg border flex items-center justify-center ${
                  isFav ? 'border-amber-300 bg-amber-50 text-amber-500' : 'border-border-subtle text-text-muted hover:text-amber-500'
                }`}
              >
                <Star size={15} fill={isFav ? 'currentColor' : 'none'} />
              </button>
              {canWait && (
                <button
                  type="button"
                  onClick={() => onToggleWaitlist!(c.id)}
                  title={wait ? '點擊取消候補' : '額滿課程可登記候補，有人退選時依順位自動遞補'}
                  className={`h-8 px-3 rounded-lg text-xs font-medium flex items-center gap-1 ${
                    wait
                      ? 'bg-amber-50 text-amber-800 border border-amber-300'
                      : 'bg-amber-600 text-white hover:bg-amber-700'
                  }`}
                >
                  {wait ? (
                    <>
                      <Hourglass size={14} /> 候補第 {wait.ahead + 1} 位
                    </>
                  ) : (
                    <>
                      <UserPlus size={14} /> 候補
                    </>
                  )}
                </button>
              )}
              {!inSchedule && !canWait && (
                <button
                  type="button"
                  onClick={() => onToggleCart(c.id)}
                  onFocus={() => setPreview(c)}
                  className={`h-8 px-3 rounded-lg text-xs font-medium flex items-center gap-1 ${
                    inCart
                      ? 'bg-secondary/10 text-secondary border border-secondary/40'
                      : 'bg-primary text-white hover:bg-primary-container'
                  }`}
                >
                  {inCart ? (
                    <>
                      <Check size={14} /> 已預選
                    </>
                  ) : (
                    <>
                      <Plus size={14} /> 預選
                    </>
                  )}
                </button>
              )}
            </div>
          </div>
          )}
        </div>
      </li>
    );
  };

  /* ---------------- 右側：課表 + 預選清單 ---------------- */
  const planner = (
    <div className="space-y-4">
      {onShareSchedule && (
        <div className="flex items-center justify-between mb-2">
          <h2 className="text-sm font-semibold text-on-surface">我的課表</h2>
          <button
            type="button"
            onClick={onShareSchedule}
            className="px-2.5 py-1 rounded-lg text-xs font-medium text-primary hover:bg-primary/10 flex items-center gap-1"
          >
            <span className="material-symbols-outlined text-[1rem]">qr_code_2</span>
            分享課表
          </button>
        </div>
      )}
      {onAutoSchedule && (
        <button
          type="button"
          onClick={() => {
            setSheetOpen(false);
            onAutoSchedule();
          }}
          className="w-full py-2.5 rounded-lg bg-primary text-white text-sm font-semibold flex items-center justify-center gap-1.5 hover:bg-primary-container"
        >
          <WandSparkles size={16} /> 一鍵自動排課
        </button>
      )}
      <Timetable
        scheduleCourses={scheduleCourses}
        cartCourses={cartOnly}
        preview={preview}
        maxPeriod={maxPeriod}
        flashId={flashId}
        onSelect={onViewCourseDetail}
      />

      {transitions.length > 0 && (
        <div
          className={`rounded-xl border px-4 py-3 ${
            rushTransitions.length ? 'border-amber-200 bg-amber-50/70' : 'border-border-subtle bg-surface-card'
          }`}
        >
          <p className="text-sm font-semibold flex items-center gap-1.5">
            <Footprints size={15} className={rushTransitions.length ? 'text-amber-700' : 'text-secondary'} />
            換教室步行檢查
            <span className="ml-auto text-[0.6875rem] font-normal text-text-muted">
              正式課表 {officialTransitionCount} 處
              {transitions.length > officialTransitionCount && `・含預選 ${transitions.length - officialTransitionCount} 處`}
            </span>
          </p>
          {rushTransitions.length === 0 ? (
            <p className="mt-1 text-xs text-text-secondary">每次換教室的步行時間都來得及。</p>
          ) : (
            <ul className="mt-2 space-y-1.5">
              {rushTransitions.map((t, i) => (
                <li key={i}>
                  <button
                    type="button"
                    onClick={() => onOpenMap?.(t.next.course)}
                    className="w-full text-left text-xs rounded-lg bg-surface-card border border-amber-200 px-2.5 py-2 hover:border-amber-400"
                  >
                    {involvesCart(t) && (
                      <span className="mr-1 px-1.5 py-0.5 rounded bg-secondary-fixed/50 text-on-secondary-fixed text-[0.6875rem] font-semibold">
                        含預選
                      </span>
                    )}
                    <span className={`font-semibold ${t.level === 'late' ? 'text-conflict-danger' : 'text-amber-800'}`}>
                      週{DAY_LABELS[t.day - 1]} {t.prev.slot.room || t.prev.course.room} → {t.next.slot.room || t.next.course.room}
                    </span>
                    <span className="text-text-secondary">
                      {' '}・ 步行約 {t.route?.minutes} 分，下課 {t.gap} 分
                      {t.level === 'late' ? '，會遲到' : '，很趕'}
                    </span>
                    <span className="block text-[0.6875rem] text-text-muted truncate">
                      {shortName(t.prev.course.name)} → {shortName(t.next.course.name)} ・ 點擊看路線
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      <div className="rounded-xl border border-border-subtle bg-surface-card">
        <div className="px-4 py-3 border-b border-border-subtle flex items-center justify-between gap-2">
          <h2 className="font-semibold text-sm">預選清單（志願序）</h2>
          <span className={`text-xs font-medium ${totalCredits > CREDIT_LIMIT ? 'text-conflict-danger' : 'text-text-secondary'}`}>
            {scheduleCredits} + {cartCredits} = {totalCredits} / {CREDIT_LIMIT} 學分
          </span>
        </div>

        {onUndoAutoSchedule && (
          <div className="px-4 py-2 border-b border-border-subtle bg-secondary-fixed/30 flex items-center justify-between gap-2 text-xs text-on-secondary-fixed">
            <span>已套用自動排課的結果</span>
            <button type="button" onClick={onUndoAutoSchedule} className="font-semibold flex items-center gap-1 hover:underline">
              <Undo2 size={13} /> 還原成原本的預選
            </button>
          </div>
        )}
        {cartOnly.length === 0 ? (
          <p className="px-4 py-6 text-center text-sm text-text-muted">
            還沒有預選課程。在左側列表按「預選」加入。
          </p>
        ) : (
          <ol className="divide-y divide-border-subtle">
            {cartOnly.map((c, i) => (
              <li
                key={c.id}
                ref={c.id === flashId ? flashRowRef : undefined}
                draggable
                onDragStart={() => setDragId(c.id)}
                onDragOver={e => e.preventDefault()}
                onDrop={() => dropOn(c.id)}
                onDragEnd={() => setDragId(null)}
                className={`flex items-center gap-2 px-3 py-2.5 ${dragId === c.id ? 'opacity-40' : ''} ${
                  c.id === flashId ? 'flash-added' : ''
                }`}
              >
                <GripVertical size={16} className="text-text-muted cursor-grab shrink-0" aria-hidden />
                <span className="w-5 text-xs font-medium text-secondary shrink-0">{i + 1}</span>
                <div className="flex-1 min-w-0">
                  <button
                    type="button"
                    onClick={() => onViewCourseDetail(c)}
                    className="block text-left text-sm font-semibold truncate max-w-full hover:underline"
                  >
                    {c.name}
                  </button>
                  <p className="text-[0.6875rem] text-text-muted">
                    {formatCourseTime(c)} ・ {c.credits} 學分
                    {seatsLeft(c) === 0 ? (
                      <span className="text-conflict-danger"> ・ 額滿</span>
                    ) : !checkPrerequisite(c, student).met ? (
                      <span className="text-amber-700"> ・ 未符先修</span>
                    ) : (
                      <span> ・ 預估 {Math.round(admissionChance(c) * 100)}%</span>
                    )}
                    {plannedClash.has(c.id) && <span className="text-conflict-danger font-semibold"> ・ 衝堂</span>}
                  </p>
                </div>
                <div className="flex items-center shrink-0">
                  <button
                    type="button"
                    onClick={() => moveCart(c.id, -1)}
                    disabled={i === 0}
                    aria-label="志願往前"
                    className="w-7 h-7 rounded flex items-center justify-center text-text-muted hover:bg-surface-container-low disabled:opacity-30"
                  >
                    <ChevronUp size={16} />
                  </button>
                  <button
                    type="button"
                    onClick={() => moveCart(c.id, 1)}
                    disabled={i === cartOnly.length - 1}
                    aria-label="志願往後"
                    className="w-7 h-7 rounded flex items-center justify-center text-text-muted hover:bg-surface-container-low disabled:opacity-30"
                  >
                    <ChevronDown size={16} />
                  </button>
                  <button
                    type="button"
                    onClick={() => onToggleCart(c.id)}
                    aria-label="移出預選"
                    className="w-7 h-7 rounded flex items-center justify-center text-text-muted hover:text-conflict-danger hover:bg-red-50"
                  >
                    <X size={16} />
                  </button>
                </div>
              </li>
            ))}
          </ol>
        )}

        <div className="p-3 border-t border-border-subtle">
          <button
            type="button"
            onClick={onSubmitCart}
            disabled={cartOnly.length === 0}
            className="w-full py-2.5 rounded-lg bg-primary text-white text-sm font-semibold flex items-center justify-center gap-1.5 hover:bg-primary-container disabled:opacity-40 disabled:cursor-not-allowed"
          >
            <Send size={15} /> 送出登記並分發（模擬）
          </button>
          <p className="mt-1.5 text-[0.6875rem] text-text-muted text-center">
            依志願序電腦隨機分發，不加權，登記先後不影響結果
          </p>
        </div>
      </div>

      {waitCourses.length > 0 && (
        <div className="rounded-xl border border-amber-200 bg-surface-card">
          <div className="px-4 py-3 border-b border-amber-100 flex items-center justify-between gap-2">
            <h2 className="font-semibold text-sm flex items-center gap-1.5">
              <Hourglass size={15} className="text-amber-700" /> 候補清單
            </h2>
            <span className="text-[0.6875rem] text-text-muted">名額釋出時依順位自動遞補</span>
          </div>
          <ul className="divide-y divide-border-subtle">
            {waitCourses.map(({ entry, course: c }) => {
              const clash = findConflicts(c, scheduleCourses);
              return (
                <li key={c.id} className="px-3 py-2.5">
                  <div className="flex items-center gap-2">
                    <span className="shrink-0 px-2 py-1 rounded-md bg-amber-100 text-amber-800 text-[0.6875rem] font-semibold">
                      第 {entry.ahead + 1} 位
                    </span>
                    <div className="flex-1 min-w-0">
                      <button
                        type="button"
                        onClick={() => onViewCourseDetail(c)}
                        className="block text-left text-sm font-semibold truncate max-w-full hover:underline"
                      >
                        {c.name}
                      </button>
                      <p className="text-[0.6875rem] text-text-muted">
                        {formatCourseTime(c)} ・ {c.credits} 學分 ・ 已選 {c.enrolled}/{c.capacity}
                        {clash.length > 0 && <span className="text-conflict-danger font-semibold"> ・ 與課表衝堂，輪到時會被跳過</span>}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onToggleWaitlist?.(c.id)}
                      aria-label="取消候補"
                      className="w-7 h-7 rounded flex items-center justify-center text-text-muted hover:text-conflict-danger hover:bg-red-50 shrink-0"
                    >
                      <X size={16} />
                    </button>
                  </div>
                  {onSimulateRelease && (
                    <button
                      type="button"
                      onClick={() => onSimulateRelease(c.id)}
                      className="mt-2 w-full py-1.5 rounded-lg border border-dashed border-amber-300 text-[0.6875rem] font-medium text-amber-800 hover:bg-amber-50"
                    >
                      示範：模擬有同學退選，釋出 1 個名額
                    </button>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      )}

      <details className="rounded-xl border border-border-subtle bg-surface-card group">
        <summary className="px-4 py-3 cursor-pointer text-sm font-semibold flex items-center justify-between list-none">
          已選上課程（{scheduleCourses.length} 門，{scheduleCredits} 學分）
          <ChevronDown size={16} className="transition-transform group-open:rotate-180" />
        </summary>
        <ul className="divide-y divide-border-subtle border-t border-border-subtle">
          {scheduleCourses.map(c => (
            <li key={c.id} className="flex items-center gap-2 px-4 py-2">
              <div className="flex-1 min-w-0">
                <p className="text-sm truncate">{c.name}</p>
                <p className="text-[0.6875rem] text-text-muted">
                  {formatCourseTime(c)} ・ {c.credits} 學分
                  {plannedClash.has(c.id) && <span className="text-conflict-danger font-semibold"> ・ 衝堂</span>}
                </p>
              </div>
              <button
                type="button"
                onClick={() => onDropCourse(c.id)}
                className="text-xs text-text-muted hover:text-conflict-danger flex items-center gap-1"
              >
                <Trash2 size={13} /> 退選
              </button>
            </li>
          ))}
        </ul>
      </details>
    </div>
  );

  const wide = !compact;

  return (
    <div className="w-full">
      {/* 頁首 */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 mb-4">
        <div>
          <h1 className="text-xl font-semibold text-on-surface">選課</h1>
          <p className="text-xs text-text-muted mt-0.5">
            {semester}・{student.name}{student.department && `（${student.department}）`}
          </p>
        </div>
        <div className="relative min-w-0">
        <ol
          ref={stagesRef}
          onScroll={updateStageFade}
          className="flex items-center gap-1 text-[0.6875rem] overflow-x-auto no-scrollbar"
          aria-label="選課階段"
        >
          {SELECTION_STAGES.map((s, i) => {
            const state = i < CURRENT_STAGE ? 'done' : i === CURRENT_STAGE ? 'current' : 'next';
            return (
              <li key={s.name} className="flex items-center gap-1 shrink-0">
                {i > 0 && <span className="w-3 h-px bg-border-strong" aria-hidden />}
                <span
                  aria-current={state === 'current' ? 'step' : undefined}
                  className={`px-2 py-1 rounded-md border whitespace-nowrap ${
                    state === 'current'
                      ? 'bg-primary text-white border-primary font-semibold'
                      : state === 'done'
                        ? 'border-border-subtle text-text-muted line-through decoration-text-muted/40'
                        : 'border-border-subtle text-text-secondary'
                  }`}
                >
                  {s.name} <span className={state === 'current' ? 'opacity-90' : 'text-text-muted'}>{s.period}</span>
                </span>
              </li>
            );
          })}
        </ol>
          {/* 還有沒顯示到的階段時，右側淡出並加上箭頭提示可以滑動 */}
          {stageMore && (
            <div
              className="pointer-events-none absolute inset-y-0 right-0 w-10 flex items-center justify-end bg-gradient-to-l from-surface to-transparent text-text-muted"
              aria-hidden
            >
              <ChevronRight size={14} />
            </div>
          )}
        </div>
      </div>

      <div className={wide ? 'lg:grid lg:grid-cols-[200px_minmax(0,1fr)_340px] xl:grid-cols-[220px_minmax(0,1fr)_440px] gap-4 xl:gap-5' : ''}>
        {/* 左：篩選（lg 以上常駐，三欄式） */}
        {wide && (
          <aside className="hidden lg:block" aria-label="篩選條件">
            <div className="sticky top-24 rounded-xl border border-border-subtle bg-surface-card p-4 max-h-[calc(100vh-7rem)] overflow-y-auto">
              {filterPanel}
            </div>
          </aside>
        )}

        {/* 中：搜尋 + 列表 */}
        <section className="min-w-0">
          <div className="flex gap-2 mb-3">
            <div ref={searchBoxRef} className="relative flex-1">
              <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-text-muted" />
              <input
                type="search"
                value={keyword}
                onChange={e => {
                  setKeyword(e.target.value);
                  // 開始輸入就收起紀錄，避免擋住搜尋結果
                  setHistoryOpen(false);
                }}
                onFocus={() => !keyword && recent.items.length > 0 && setHistoryOpen(true)}
                onKeyDown={e => {
                  if (e.key === 'Enter') {
                    if (!isDefaultSearch) record(snapshot);
                    setHistoryOpen(false);
                  }
                  if (e.key === 'Escape') setHistoryOpen(false);
                }}
                placeholder="搜尋課名、課號、教師或關鍵字"
                aria-label="搜尋課程"
                className="w-full pl-9 pr-11 py-2.5 rounded-xl border border-border-subtle bg-surface-card text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
              />
              <button
                type="button"
                onClick={() => setHistoryOpen(o => !o)}
                aria-label="最近搜尋紀錄"
                aria-expanded={historyOpen}
                title="最近搜尋紀錄"
                className={`absolute right-1.5 top-1/2 -translate-y-1/2 w-8 h-8 rounded-lg flex items-center justify-center ${
                  historyOpen ? 'bg-primary-fixed text-primary' : 'text-text-muted hover:bg-surface-container-low hover:text-primary'
                }`}
              >
                <History size={16} />
                {recent.items.length > 0 && !historyOpen && (
                  <span className="absolute top-1 right-1 w-1.5 h-1.5 rounded-full bg-secondary" aria-hidden />
                )}
              </button>
              {historyOpen && (
                <RecentSearchPanel
                  items={recent.items}
                  onRestore={restoreSearch}
                  onRemove={recent.remove}
                  onClear={recent.clear}
                  onClose={() => setHistoryOpen(false)}
                />
              )}
            </div>
            <button
              type="button"
              onClick={() => setFiltersOpen(true)}
              className={`${wide ? 'lg:hidden' : ''} px-3 rounded-xl border border-border-subtle bg-surface-card text-sm flex items-center gap-1.5`}
            >
              <SlidersHorizontal size={15} />
              篩選{activeFilterCount > 0 && <span className="text-primary font-semibold">({activeFilterCount})</span>}
            </button>
          </div>

          {isPast && (
            <div className="mb-2.5 flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50/70 px-3 py-2 text-xs text-amber-900">
              <History size={14} className="shrink-0 mt-0.5" />
              <span className="flex-1">
                正在查看 <b>{semesterText(semesterCode)}</b> 的歷年開課，人數為當學期實際修課人數，僅供查詢、不能預選。
              </span>
              <button
                type="button"
                onClick={() => setSemesterCode(CURRENT_SEMESTER)}
                className="font-semibold text-primary hover:underline whitespace-nowrap"
              >
                回到本學期
              </button>
            </div>
          )}

          <div className="flex items-center justify-between mb-2 text-xs text-text-muted">
            <span>
              {isPast && `${semesterCode.slice(0, 3)}-${semesterCode.slice(3)} `}共 {filtered.length} 門課程
              {activeFilterCount > 0 && (
                <button type="button" onClick={resetFilters} className="ml-2 text-primary hover:underline">
                  清除條件
                </button>
              )}
            </span>
            <select
              value={sortKey}
              onChange={e => setSortKey(e.target.value as SortKey)}
              aria-label="排序"
              className="px-2 py-1 rounded-lg border border-border-subtle bg-surface-card"
            >
              <option value="default">預設排序</option>
              <option value="seats">餘額多 → 少</option>
              <option value="enrolled">修課人數多 → 少</option>
              <option value="rating">評價高 → 低（模擬）</option>
            </select>
          </div>

          {/* 預設只查本系：用關鍵字搜尋時，提醒其他系所也有符合的課 */}
          {keyword.trim() && filtered.length > 0 && inOtherDepartments > 0 && (
            <p className="mb-2.5 text-xs text-text-secondary">
              目前只列出「{department}」的課，其他系所還有 {inOtherDepartments} 門符合。
              <button
                type="button"
                onClick={() => setDepartment('全部')}
                className="ml-1 font-semibold text-primary hover:underline"
              >
                改查全部系所
              </button>
            </p>
          )}

          {pastLoading || pastError ? (
            <div className="py-16 text-center text-sm text-text-muted rounded-xl border border-dashed border-border-strong">
              {pastError ? (
                <>
                  無法載入 {semesterText(semesterCode)} 的開課資料，
                  <button type="button" onClick={() => setSemesterCode(CURRENT_SEMESTER)} className="text-primary hover:underline">
                    回到本學期
                  </button>
                </>
              ) : (
                `載入 ${semesterText(semesterCode)} 開課資料中…`
              )}
            </div>
          ) : filtered.length === 0 ? (
            <div className="py-14 px-4 text-center text-sm text-text-muted rounded-xl border border-dashed border-border-strong">
              <p className="font-semibold text-on-surface">查無符合條件的課程</p>
              <p className="mt-1 text-xs">
                {inOtherDepartments > 0
                  ? `「${department}」沒有符合的課，其他系所還有 ${inOtherDepartments} 門。`
                  : '請換一個關鍵字，或放寬篩選條件。'}
              </p>
              <div className="mt-4 flex flex-wrap justify-center gap-2">
                {inOtherDepartments > 0 && (
                  <button
                    type="button"
                    onClick={() => setDepartment('全部')}
                    className="px-3.5 py-2 rounded-lg bg-primary text-white text-xs font-semibold hover:bg-primary-container"
                  >
                    改查全部系所（{matched.length} 門）
                  </button>
                )}
                <button
                  type="button"
                  onClick={resetFilters}
                  className="px-3.5 py-2 rounded-lg border border-border-subtle bg-surface-card text-primary text-xs font-semibold hover:bg-surface-container-low"
                >
                  重設篩選條件
                </button>
              </div>
            </div>
          ) : (
            <>
              <ul className="space-y-2.5">{filtered.slice(0, visibleCount).map(courseRow)}</ul>
              {filtered.length > visibleCount && (
                <button
                  type="button"
                  onClick={() => setVisibleCount(n => n + PAGE_SIZE)}
                  className="mt-3 w-full py-2.5 rounded-xl border border-border-subtle bg-surface-card text-sm font-medium text-primary hover:bg-surface-container-low"
                >
                  顯示更多（還有 {filtered.length - visibleCount} 門）
                </button>
              )}
            </>
          )}
        </section>

        {/* 右：課表 + 預選（lg 以上常駐） */}
        {wide && (
          <aside className="hidden lg:block" aria-label="課表與預選">
            <div className="sticky top-24 max-h-[calc(100vh-7rem)] overflow-y-auto pb-4">{planner}</div>
          </aside>
        )}
      </div>

      {/* 小螢幕：底部摘要列 */}
      <button
        type="button"
        onClick={() => setSheetOpen(true)}
        className={`${
          compact ? 'sticky bottom-20 w-full mt-4' : 'fixed bottom-20 left-3 right-3 lg:hidden'
        } z-30 flex items-center justify-between gap-3 px-4 py-3 rounded-2xl bg-inverse-surface text-inverse-on-surface shadow-xl`}
      >
        <span className="flex items-center gap-2 text-sm font-semibold">
          <CalendarDays size={18} />
          課表與預選
        </span>
        <span key={flashId ?? 'idle'} className={`text-xs ${flashId ? 'bump-added' : ''}`}>
          預選 {cartOnly.length} 門・共 {totalCredits} 學分
          {waitCourses.length > 0 && `・候補 ${waitCourses.length}`}
          {plannedClash.size > 0 && <span className="ml-1.5 text-red-300 font-semibold">有衝堂</span>}
        </span>
      </button>

      {/* 小螢幕：篩選抽屜 */}
      {filtersOpen && (
        <div className="fixed inset-0 z-50 flex" role="dialog" aria-modal="true" aria-label="篩選條件">
          <div className="absolute inset-0 bg-black/40" onClick={() => setFiltersOpen(false)} />
          <div className="relative ml-auto w-[85%] max-w-sm h-full bg-surface p-4 overflow-y-auto">
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-semibold">篩選條件</h2>
              <button type="button" onClick={() => setFiltersOpen(false)} aria-label="關閉">
                <X size={20} />
              </button>
            </div>
            {filterPanel}
            <button
              type="button"
              onClick={() => setFiltersOpen(false)}
              className="mt-4 w-full py-2.5 rounded-lg bg-primary text-white text-sm font-semibold"
            >
              顯示 {filtered.length} 門課程
            </button>
          </div>
        </div>
      )}

      {/* 小螢幕：課表底部面板 */}
      {sheetOpen && (
        <div className="fixed inset-0 z-50 flex flex-col justify-end" role="dialog" aria-modal="true" aria-label="課表與預選">
          <div className="absolute inset-0 bg-black/40" onClick={() => setSheetOpen(false)} />
          <div className="relative bg-surface rounded-t-2xl max-h-[88vh] overflow-y-auto p-4">
            <div className="flex items-center justify-between mb-3">
              <h2 className="font-semibold">課表與預選</h2>
              <button type="button" onClick={() => setSheetOpen(false)} aria-label="關閉">
                <X size={20} />
              </button>
            </div>
            {planner}
          </div>
        </div>
      )}
    </div>
  );
};
