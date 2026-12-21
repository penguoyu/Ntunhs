import { describe, it, expect } from 'vitest';
import { loadPastCourses, ALL_SEMESTERS } from '../../data/pastCourses';

describe('loadPastCourses', () => {
  it('載入歷年學期的開課清單', async () => {
    const courses = await loadPastCourses(ALL_SEMESTERS[1]);
    expect(courses.length).toBeGreaterThan(100);
  });

  it('不存在或格式不對的學期代碼回傳空陣列', async () => {
    expect(await loadPastCourses('9999')).toEqual([]);
    expect(await loadPastCourses('__proto__')).toEqual([]);
    expect(await loadPastCourses('constructor')).toEqual([]);
  });
});
