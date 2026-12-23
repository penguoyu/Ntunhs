import { describe, expect, it } from 'vitest';
import { COURSES_DATA } from '../../data/courses';
import { SAMPLE_CSV, coursesToCsv } from '../courseCsv';
import { parseCourseImport } from '../courseImport';
import { makeCourse } from './factory';

const HEADER = '課程代碼,課程名稱,授課教師,學分,系所,星期,節次,上課教室,名額';
const csv = (...rows: string[]) => [HEADER, ...rows].join('\n');

const existing = makeCourse({
  id: 'IM301',
  name: '系統分析與設計',
  description: '學校提供的課程簡介',
  rating: 4.2,
  ratingCount: 30,
  capacityEstimated: true,
  requires: [['程式設計']],
  prerequisite: '先修：程式設計（示範規則）',
});

describe('匯入課程資料', () => {
  it('115-1 的 771 門課匯出成 CSV 或 JSON 再匯入，每一門都沒有變動', () => {
    for (const file of [coursesToCsv(COURSES_DATA), JSON.stringify(COURSES_DATA)]) {
      const { courses, issues } = parseCourseImport(file, COURSES_DATA);
      expect(issues).toEqual([]);
      expect(courses).toHaveLength(COURSES_DATA.length);
      expect(courses.filter(c => c.status !== 'same')).toEqual([]);
    }
  });

  it('範例檔可以直接匯入，並帶入學院與先修科目', () => {
    const { courses, issues } = parseCourseImport(SAMPLE_CSV, []);
    expect(issues).toEqual([]);
    expect(courses.map(c => c.status)).toEqual(['new', 'new', 'new']);
    expect(courses[0].course).toMatchObject({ college: '健康科技學院', day: 2, periods: [2, 3, 4], requires: [['資料庫系統']] });
    expect(courses[2].course.college).toBe('通識中心');
  });

  it('更新時只改檔案裡有的欄位，簡介、評價和先修條件都保留', () => {
    const { courses } = parseCourseImport(csv('IM301,系統分析與設計,李老師,3,資訊管理系,二,3-4,F405,60'), [existing]);
    expect(courses[0].status).toBe('updated');
    expect(courses[0].course).toMatchObject({
      teacher: '李老師',
      room: 'F405',
      building: 'F 棟',
      capacity: 60,
      description: '學校提供的課程簡介',
      rating: 4.2,
      requires: [['程式設計']],
    });
    // 管理者填了名額，就不再標示為推估
    expect(courses[0].course.capacityEstimated).toBeUndefined();
  });

  it('一次列出所有有問題的資料列與原因，不會只停在第一個', () => {
    const { courses, issues } = parseCourseImport(
      csv(
        'A1,甲,王,3,資訊管理系,二,3-4,F405,40',
        'A1,乙,李,3,資訊管理系,二,3-4,F405,40',
        'A3,丙,,3,資訊管理系,八,3-4,F405,40',
        'A4,丁,陳,三,資管,二,20,F405,0'
      ),
      []
    );
    expect(courses.map(c => c.course.id)).toEqual(['A1']);
    expect(issues.map(i => [i.line, i.id])).toEqual([[3, 'A1'], [4, 'A3'], [5, 'A4']]);
    expect(issues[0].reasons).toEqual(['課程代碼和第 2 列重複']);
    expect(issues[1].reasons).toEqual(['星期「八」要填一～日', '缺少授課教師']);
    expect(issues[2].reasons.join()).toMatch(/學分「三」.*名額「0」.*系所「資管」.*節次「20」/);
  });

  it('課程代碼被 Excel 改成科學記號時，用課號找回原本的課', () => {
    const school = makeCourse({ id: '22140158701335', code: '1151-0335', name: '資訊科技創新應用管理' });
    const file = '課程代碼,課號,課程名稱,授課教師\n2.21402E+13,1151-0335,資訊科技創新應用管理,王老師\n2.21402E+13,1151-9999,別的課,王老師';
    const { courses, issues } = parseCourseImport(file, [school]);
    expect(courses[0].course.id).toBe('22140158701335');
    expect(issues[0].reasons[0]).toContain('科學記號');
  });

  it('JSON 不是陣列，或內容不是課程檔時丟出錯誤', () => {
    expect(() => parseCourseImport('{"id":"A1"}', [])).toThrow('陣列');
    expect(() => parseCourseImport('[]', [])).toThrow('沒有課程');
    expect(() => parseCourseImport('隨便一段文字', [])).toThrow('課程代碼');
  });
});
