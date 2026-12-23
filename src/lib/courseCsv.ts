import { Course, CourseSlot } from '../types';
import { formatPrerequisite } from './prerequisite';
import { DAY_LABELS } from './schedule';

/** 解析 CSV 文字（支援 UTF-8 BOM、雙引號欄位、欄位內換行與逗號）；空白列也會保留，才能對應到檔案的列號 */
export const parseCsv = (text: string): string[][] => {
  const src = text.replace(/^\uFEFF/, '');
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let quoted = false;
  for (let i = 0; i < src.length; i++) {
    const ch = src[i];
    if (quoted) {
      if (ch === '"' && src[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (ch === '"') {
        quoted = false;
      } else {
        cell += ch;
      }
    } else if (ch === '"') {
      quoted = true;
    } else if (ch === ',') {
      row.push(cell);
      cell = '';
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && src[i + 1] === '\n') i++;
      row.push(cell);
      rows.push(row);
      row = [];
      cell = '';
    } else {
      cell += ch;
    }
  }
  if (cell !== '' || row.length) {
    row.push(cell);
    rows.push(row);
  }
  return rows;
};

const csvCell = (v: unknown) => {
  const s = v === undefined || v === null ? '' : String(v);
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

/** 欄位名稱（中英文皆可）→ Course 欄位 */
const HEADER_ALIASES: Record<string, string> = {
  id: 'id', 課程代碼: 'id', 科目代號: 'id', 科目代碼: 'id',
  code: 'code', 課號: 'code',
  name: 'name', 課程名稱: 'name', 科目名稱: 'name',
  englishname: 'englishName', 英文名稱: 'englishName',
  credits: 'credits', 學分: 'credits', 學分數: 'credits',
  category: 'category', 類別: 'category', 修別: 'category', 課別: 'category',
  college: 'college', 學院: 'college',
  department: 'department', 系所: 'department', 開課系所: 'department',
  teacher: 'teacher', 授課教師: 'teacher', 教師: 'teacher', 教師姓名: 'teacher',
  day: 'day', 星期: 'day', 上課星期: 'day',
  periods: 'periods', 節次: 'periods', 上課節次: 'periods',
  timestr: 'timeStr', 時間時段: 'timeStr', 上課時間: 'timeStr', '上課時間/節次': 'timeStr',
  room: 'room', 教室: 'room', 上課教室: 'room', 教室地點: 'room', 上課地點: 'room', 地點: 'room', location: 'room',
  enrolled: 'enrolled', 已選人數: 'enrolled', 上課人數: 'enrolled',
  capacity: 'capacity', 容量上限: 'capacity', 人數上限: 'capacity', 名額: 'capacity', 招收名額: 'capacity',
  isemi: 'isEMI', emi: 'isEMI', 全英語授課: 'isEMI',
  prerequisite: 'prerequisite', 先修科目: 'prerequisite', 先修條件: 'prerequisite',
  description: 'description', 課程簡介: 'description',
  extraslots: 'extraSlots', 其他時段: 'extraSlots',
  note: 'note', 備註: 'note', 課表備註: 'note',
  program: 'program', 學制: 'program',
  classname: 'className', 開課班級: 'className', 班級: 'className',
  grade: 'grade', 年級: 'grade',
};

const REQUIRED_HEADERS = { id: '課程代碼', name: '課程名稱', teacher: '授課教師' };

/** CSV 裡的一筆課程；line 是檔案的第幾列（和 Excel 左側的列號相同） */
export interface CsvRow {
  line: number;
  fields: Record<string, string>;
}

/** 讀出每一列的欄位文字，格式檢查由 courseImport.ts 統一處理 */
export const readCsvRows = (text: string): { rows: CsvRow[]; ignoredHeaders: string[] } => {
  const table = parseCsv(text);
  const filled = (cells: string[]) => cells.some(cell => cell.trim() !== '');
  const headerIndex = table.findIndex(filled);
  if (headerIndex < 0) throw new Error('檔案沒有內容');

  const headers = table[headerIndex].map(h => h.trim());
  const keys = headers.map(h => HEADER_ALIASES[h] ?? HEADER_ALIASES[h.toLowerCase()]);
  const missing = Object.entries(REQUIRED_HEADERS).filter(([key]) => !keys.includes(key));
  if (missing.length) {
    throw new Error(`第一列的欄位名稱缺少${missing.map(([, label]) => `「${label}」`).join('、')}`);
  }

  const rows = table.flatMap((cells, i): CsvRow[] => {
    if (i <= headerIndex || !filled(cells)) return [];
    const fields: Record<string, string> = {};
    keys.forEach((key, column) => {
      if (key) fields[key] = (cells[column] ?? '').trim();
    });
    return [{ line: i + 1, fields }];
  });
  if (!rows.length) throw new Error('只有欄位名稱，沒有課程資料');
  return { rows, ignoredHeaders: headers.filter((h, i) => h && !keys[i]) };
};

const LAST_PERIOD = 14;
const isPeriod = (n: number) => Number.isInteger(n) && n >= 1 && n <= LAST_PERIOD;
const periodRange = (from: number, to: number): number[] | undefined =>
  isPeriod(from) && isPeriod(to) && from <= to
    ? Array.from({ length: to - from + 1 }, (_, i) => from + i)
    : undefined;

/** 「二」「週二」「星期二」「2」→ 2 */
export const parseDay = (v: string): number | undefined => {
  const t = v.trim().replace(/^(週|周|星期)/, '');
  if (/^[1-7]$/.test(t)) return Number(t);
  const index = DAY_LABELS.indexOf(t === '天' ? '日' : t);
  return index >= 0 ? index + 1 : undefined;
};

/** 「2-4」「3,4,6,7」「3-4、6-7」→ 節次陣列；有任何一段不是 1～14 節就回傳 undefined */
export const parsePeriods = (v: string): number[] | undefined => {
  const parts = v.replace(/[第節\s]/g, '').split(/[,，、]/);
  const periods: number[] = [];
  for (const part of parts) {
    const m = /^(\d{1,2})(?:[-~～至到](\d{1,2}))?$/.exec(part);
    const range = m && periodRange(Number(m[1]), Number(m[2] ?? m[1]));
    if (!range) return undefined;
    periods.push(...range);
  }
  return [...new Set(periods)].sort((a, b) => a - b);
};

/** 「週二 第 3-4 節、週四 第 1-2 節」→ 多個時段（沒有教室）；看不懂就回傳 undefined */
export const parseTimeText = (v: string): CourseSlot[] | undefined => {
  if (/未定|未排/.test(v)) return [];
  const slots: CourseSlot[] = [];
  for (const part of v.split(/週|星期/).slice(1)) {
    // 有些系統會寫成「週二 15:30-17:20 (第 7-8 節)」，所以從「第」後面開始讀
    const start = part.lastIndexOf('第') + 1 || 1;
    const day = parseDay(part.slice(0, 1));
    const periods = parsePeriods(part.slice(start).split('節')[0]);
    if (!day || !periods) return undefined;
    slots.push({ day, periods, room: '' });
  }
  return slots.length ? slots : undefined;
};

/** 「四 1-2 F301；五 3-4 F302」→ 多個時段；有任何一段看不懂就回傳 undefined */
export const parseExtraSlots = (v: string): CourseSlot[] | undefined => {
  const slots: CourseSlot[] = [];
  for (const part of v.split(/[；;]/).map(p => p.trim()).filter(Boolean)) {
    const [dayText, periodText, ...room] = part.split(/\s+/);
    const day = parseDay(dayText);
    const periods = parsePeriods(periodText ?? '');
    if (!day || !periods) return undefined;
    slots.push({ day, periods, room: room.join(' ') });
  }
  return slots;
};

/** 節次陣列 → 「2-4」或「3-4,6-7」，與 parsePeriods 互為反向 */
export const periodsText = (periods: number[] = []): string => {
  const runs: [number, number][] = [];
  for (const p of [...new Set(periods)].sort((a, b) => a - b)) {
    const last = runs[runs.length - 1];
    if (last && p === last[1] + 1) last[1] = p;
    else runs.push([p, p]);
  }
  return runs.map(([from, to]) => (from === to ? `${from}` : `${from}-${to}`)).join(',');
};

/** 多時段 → 「四 1-2 F301；五 3-4 F302」，與 parseExtraSlots 互為反向 */
export const extraSlotsToText = (slots: CourseSlot[] = []) =>
  slots.map(x => `${DAY_LABELS[x.day - 1]} ${periodsText(x.periods)} ${x.room}`.trim()).join('；');

const CSV_COLUMNS: [header: string, value: (c: Course) => unknown][] = [
  ['課程代碼', c => c.id],
  ['課號', c => c.code],
  ['課程名稱', c => c.name],
  ['英文名稱', c => c.englishName],
  ['學分', c => c.credits],
  ['類別', c => c.category],
  ['學院', c => c.college],
  ['系所', c => c.department],
  ['學制', c => c.program],
  ['開課班級', c => c.className],
  ['年級', c => c.grade],
  ['授課教師', c => c.teacher],
  ['星期', c => (c.day ? DAY_LABELS[c.day - 1] : '')],
  // 節次前面加「第…節」，Excel 才不會把 3-4 自動變成日期
  ['節次', c => (c.periods.length ? `第 ${periodsText(c.periods)} 節` : '')],
  ['上課教室', c => c.room],
  ['其他時段', c => extraSlotsToText(c.extraSlots)],
  ['已選人數', c => c.enrolled],
  ['名額', c => c.capacity],
  ['全英語授課', c => (c.isEMI ? '是' : '')],
  ['先修科目', c => formatPrerequisite(c.requires)],
  ['備註', c => c.note],
];

/** 匯出 CSV（欄位與匯入相容，可以用 Excel 修改後再匯入） */
export const coursesToCsv = (courses: Course[]): string =>
  '\uFEFF' +
  [CSV_COLUMNS.map(([header]) => header), ...courses.map(c => CSV_COLUMNS.map(([, value]) => value(c)))]
    .map(row => row.map(csvCell).join(','))
    .join('\r\n');

export const SAMPLE_CSV = [
  '課程代碼,課程名稱,授課教師,學分,類別,系所,星期,節次,上課教室,名額,已選人數,先修科目',
  'IM9001,智慧醫療資料視覺化,王小明,3,專業選修,資訊管理系,二,第 2-4 節,G303,45,12,資料庫系統',
  'NUR9002,"長期照護實務（含社區見習）",李美華,2,專業選修,護理系,四,第 6-7 節,F408,40,40,',
  'GE9003,健康生活與永續,陳大同,2,博雅通識,通識教育中心,五,第 3-4 節,B216,60,31,',
].join('\n');
