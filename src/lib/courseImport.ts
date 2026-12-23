import { COLLEGES, collegeOf } from '../data/departments';
import { COURSE_CATEGORIES, Course, CourseSlot } from '../types';
import { parseDay, parseExtraSlots, parsePeriods, parseTimeText, readCsvRows } from './courseCsv';
import { buildingOfRoom, createCourse } from './createCourse';
import { prerequisiteFields } from './prerequisite';
import { formatCourseTime } from './schedule';

/** UC-06 匯入失敗明細表的一列 */
export interface ImportIssue {
  line: number;
  id: string;
  name: string;
  reasons: string[];
}

export type ImportStatus = 'new' | 'updated' | 'same';

export interface ImportResult {
  format: 'CSV' | 'JSON';
  /** 通過檢查的課程，已經和現有課程合併 */
  courses: { course: Course; status: ImportStatus }[];
  issues: ImportIssue[];
  /** CSV 裡無法對應、已略過的欄位名稱 */
  ignoredHeaders: string[];
}

type RawFields = Record<string, unknown>;

const isBlank = (v: unknown) => v === undefined || v === null || (typeof v === 'string' && v.trim() === '');
const text = (v: unknown) => (isBlank(v) ? '' : String(v).trim());

/** Excel 會把 14 位數字的課程代碼存成 2.21401E+13 */
const MANGLED_BY_EXCEL = /^\d(\.\d+)?E\+\d+$/i;

const TEXT_FIELDS = ['name', 'englishName', 'teacher', 'teacherTitle', 'program', 'className', 'grade', 'note', 'description'] as const;
const FLAG_FIELDS = ['isEMI', 'sdgsAuto', 'capacityEstimated'] as const;
type NumberField = 'credits' | 'capacity' | 'enrolled' | 'registered' | 'rating' | 'ratingCount' | 'passRate' | 'averageScore';
const NUMBER_FIELDS: { key: NumberField; label: string; min: number; max: number; integer?: true }[] = [
  { key: 'credits', label: '學分', min: 0, max: 20 },
  { key: 'capacity', label: '名額', min: 1, max: 999, integer: true },
  { key: 'enrolled', label: '已選人數', min: 0, max: 999, integer: true },
  { key: 'registered', label: '登記人數', min: 0, max: 9999, integer: true },
  { key: 'rating', label: '評價', min: 0, max: 5 },
  { key: 'ratingCount', label: '評價人數', min: 0, max: 9999, integer: true },
  { key: 'passRate', label: '及格率', min: 0, max: 100 },
  { key: 'averageScore', label: '平均分數', min: 0, max: 100 },
];

const readSlotList = (list: unknown[]): CourseSlot[] | undefined => {
  const slots = (list as Partial<CourseSlot>[]).map(slot => ({
    day: parseDay(text(slot?.day)),
    periods: parsePeriods(Array.isArray(slot?.periods) ? slot.periods.join(',') : ''),
    room: text(slot?.room),
  }));
  return slots.every((slot): slot is CourseSlot => !!slot.day && !!slot.periods) ? slots : undefined;
};

/** 讀出一筆資料有提供的欄位；看不懂的內容寫進 reasons，不自動猜一個值 */
const readFields = (raw: RawFields): { fields: Partial<Course>; reasons: string[] } => {
  const fields: Partial<Course> = {};
  const reasons: string[] = [];

  if (!isBlank(raw.code)) fields.code = text(raw.code);
  for (const key of TEXT_FIELDS) if (key in raw) fields[key] = text(raw[key]);
  for (const key of FLAG_FIELDS) {
    if (key in raw) fields[key] = raw[key] === true || /^(1|true|是|y|yes|v|✓)$/i.test(text(raw[key]));
  }
  for (const { key, label, min, max, integer } of NUMBER_FIELDS) {
    if (isBlank(raw[key])) continue;
    const n = Number(raw[key]);
    if (n >= min && n <= max && (!integer || Number.isInteger(n))) fields[key] = n;
    else reasons.push(`${label}「${text(raw[key])}」要填 ${min}～${max} 的${integer ? '整數' : '數字'}`);
  }

  if (!isBlank(raw.category)) {
    // 學校匯出的課別會寫成「專業必修(系所)」「通識選修(通識)」
    const name = text(raw.category).replace(/[（(].*$/, '');
    const category = COURSE_CATEGORIES.find(c => c === (name.startsWith('通識') ? '博雅通識' : name));
    if (category) fields.category = category;
    else reasons.push(`類別「${text(raw.category)}」不在清單裡（${COURSE_CATEGORIES.join('、')}）`);
  }

  if (!isBlank(raw.department)) fields.department = text(raw.department);
  const college = isBlank(raw.college) ? collegeOf(fields.department ?? '') : COLLEGES.find(c => c === text(raw.college));
  if (college) fields.college = college;
  else if (!isBlank(raw.college)) reasons.push(`學院「${text(raw.college)}」不在清單裡`);
  else if (fields.department) reasons.push(`系所「${fields.department}」不在清單裡，請填系所全名，新系所請加填學院`);

  const dayText = text(raw.day) === '0' ? '' : text(raw.day);
  const periodText = Array.isArray(raw.periods) ? raw.periods.join(',') : text(raw.periods);
  if (dayText || periodText) {
    const day = parseDay(dayText);
    const periods = parsePeriods(periodText);
    if (!day) reasons.push(`星期「${dayText}」要填一～日`);
    if (!periods) reasons.push(`節次「${periodText}」要填 1～14 節，例如 2-4 或 3,4,6,7`);
    if (day && periods) Object.assign(fields, { day, periods });
  } else if (!isBlank(raw.timeStr)) {
    const slots = parseTimeText(text(raw.timeStr));
    if (!slots) reasons.push(`上課時間「${text(raw.timeStr)}」看不懂，請寫成「週二 第 3-4 節」`);
    else {
      Object.assign(fields, { day: slots[0]?.day ?? 0, periods: slots[0]?.periods ?? [] });
      if (slots.length > 1) fields.extraSlots = slots.slice(1).map(slot => ({ ...slot, room: text(raw.room) }));
    }
  } else if ('day' in raw || 'periods' in raw) {
    Object.assign(fields, { day: 0, periods: [] });
  }

  if ('extraSlots' in raw) {
    const extra = Array.isArray(raw.extraSlots) ? readSlotList(raw.extraSlots) : parseExtraSlots(text(raw.extraSlots));
    if (extra) fields.extraSlots = extra.length ? extra : undefined;
    else reasons.push('其他時段看不懂，請寫成「四 1-2 F301；五 3-4 F302」');
  }

  if ('room' in raw) fields.room = text(raw.room);
  if (!isBlank(raw.location)) fields.location = text(raw.location);

  if (Array.isArray(raw.tags)) fields.tags = raw.tags.map(String);
  if (Array.isArray(raw.sdgs)) fields.sdgs = raw.sdgs.map(Number).filter(n => Number.isInteger(n) && n >= 1 && n <= 17);
  if (raw.source === 'school') fields.source = 'school';
  return { fields, reasons };
};

const same = (a: unknown, b: unknown) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);

/** 把有提供的欄位套到現有課程上，其餘欄位（評價、SDGs…）保持原樣；完全沒有變動時回傳原本的物件 */
export const mergeCourse = (base: Course, fields: Partial<Course>): Course => {
  const changed = Object.fromEntries(
    Object.entries(fields).filter(([key, value]) => !same(value || null, base[key as keyof Course] || null))
  ) as Partial<Course>;
  if (Object.keys(changed).length === 0) return base;
  const merged: Course = { ...base, ...changed };
  if ('room' in changed) {
    merged.building = buildingOfRoom(merged.room);
    merged.location = changed.location ?? (merged.room || '未排教室');
  }
  if ('day' in changed || 'periods' in changed || 'extraSlots' in changed) {
    merged.timeStr = formatCourseTime({ ...merged, timeStr: '' });
  }
  // 名額改成管理者填的數字，就不再是推估值
  if ('capacity' in changed) merged.capacityEstimated = undefined;
  return merged;
};

const readJsonRows = (source: string): { line: number; fields: RawFields }[] => {
  const data: unknown = JSON.parse(source);
  if (!Array.isArray(data)) throw new Error('最外層要是課程物件的陣列 [ … ]');
  if (!data.length) throw new Error('陣列裡沒有課程');
  return data.map((item, i) => ({ line: i + 1, fields: item && typeof item === 'object' ? (item as RawFields) : {} }));
};

/**
 * 解析管理者上傳的 CSV 或 JSON（FR-ADM-01）。
 * 代碼相同的課會和現有資料合併；有問題的資料列全部列在 issues，不會只停在第一個錯誤。
 * 整個檔案都讀不懂時丟出 Error。
 */
export const parseCourseImport = (content: string, existing: Course[]): ImportResult => {
  const source = content.replace(/^\uFEFF/, '').trim();
  const isJson = /^[[{]/.test(source);
  const csv = isJson ? null : readCsvRows(content);
  const rows: { line: number; fields: RawFields }[] = csv ? csv.rows : readJsonRows(source);

  const byId = new Map(existing.map(c => [c.id, c]));
  const byCode = new Map(existing.map(c => [c.code, c]));
  const lineOfId = new Map<string, number>();
  const courses: ImportResult['courses'] = [];
  const issues: ImportIssue[] = [];

  for (const { line, fields: raw } of rows) {
    const { fields, reasons } = readFields(raw);
    let id = text(raw.id);
    if (MANGLED_BY_EXCEL.test(id)) {
      const original = byCode.get(fields.code ?? '');
      if (original) id = original.id;
      else reasons.unshift(`課程代碼「${id}」被 Excel 改成科學記號，請把這一欄設為文字再填完整代碼`);
    }
    const base = byId.get(id);

    if (!id) reasons.unshift('缺少課程代碼');
    else if (lineOfId.has(id)) reasons.unshift(`課程代碼和第 ${lineOfId.get(id)} ${isJson ? '筆' : '列'}重複`);
    else lineOfId.set(id, line);
    if (!fields.name) reasons.push('缺少課程名稱');
    if (!fields.teacher) reasons.push('缺少授課教師');
    if (!base && isBlank(raw.credits)) reasons.push('缺少學分');
    if (!base && isBlank(raw.department)) reasons.push('缺少系所');

    if (reasons.length) {
      issues.push({ line, id, name: text(raw.name), reasons });
      continue;
    }

    if (Array.isArray(raw.requires)) {
      fields.requires = raw.requires.map(group => (Array.isArray(group) ? group.map(String) : [String(group)]));
      fields.prerequisite = text(raw.prerequisite) || undefined;
    } else if ('prerequisite' in raw) {
      Object.assign(fields, prerequisiteFields(text(raw.prerequisite), base));
    }

    const course = base
      ? mergeCourse(base, fields)
      : createCourse({ ...fields, id } as Parameters<typeof createCourse>[0]);
    courses.push({ course, status: !base ? 'new' : course === base ? 'same' : 'updated' });
  }

  return { format: isJson ? 'JSON' : 'CSV', courses, issues, ignoredHeaders: csv?.ignoredHeaders ?? [] };
};
