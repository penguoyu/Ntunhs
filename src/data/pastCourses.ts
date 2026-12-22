import type { Course } from '../types';
import { SEMESTER_CODE } from './semester';

/**
 * 歷年各學期的完整開課清單（110～114 學年度，由 scripts/convert_courses.py 產生）。
 * 檔案較大，選課頁切換到該學年度時才載入。
 */
const loaders = import.meta.glob<Course[]>('./generated/past/*.json', { import: 'default' });

/** 本學期的學校代碼，例如 '1151' */
export const CURRENT_SEMESTER = SEMESTER_CODE.replace('-', '');

/** 所有可查詢的學期代碼（含本學期），新到舊，例如 ['1151', '1142', '1141', …] */
export const ALL_SEMESTERS = [
  CURRENT_SEMESTER,
  ...Object.keys(loaders)
    .map(p => p.match(/(\d{4})\.json$/)?.[1])
    .filter((s): s is string => !!s && s !== CURRENT_SEMESTER),
].sort((a, b) => b.localeCompare(a));

/** 學年度清單，新到舊，例如 ['115', '114', …, '110'] */
export const ACADEMIC_YEARS = Array.from(new Set(ALL_SEMESTERS.map(s => s.slice(0, 3))));

export const hasSemester = (code: string) => ALL_SEMESTERS.includes(code);

/** '1142' → '114 學年度第 2 學期' */
export const semesterText = (code: string) => `${code.slice(0, 3)} 學年度第 ${code.slice(3)} 學期`;

const cache = new Map<string, Promise<Course[]>>();

/** 學期代碼 → 載入函式。只收打包時就存在的檔案，查詢時不會碰到物件原型上的屬性。 */
const loaderBySemester = new Map(
  Object.entries(loaders).flatMap(([path, load]) => {
    const code = path.match(/(\d{4})\.json$/)?.[1];
    return code ? [[code, load] as const] : [];
  }),
);

export const loadPastCourses = (code: string): Promise<Course[]> => {
  if (!/^\d{4}$/.test(code)) return Promise.resolve([]);
  const load = loaderBySemester.get(code);
  if (!load) return Promise.resolve([]);
  if (!cache.has(code)) {
    const p = load().catch(err => {
      cache.delete(code);
      throw err;
    });
    cache.set(code, p);
  }
  return cache.get(code)!;
};
