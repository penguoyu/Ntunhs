import { describe, expect, it } from 'vitest';
import { coursesToCsv, csvToCourseObjects, parseCsv, parseExtraSlots, parsePeriods } from '../courseCsv';
import { makeCourse } from './factory';

describe('CSV 匯入', () => {
  it('處理 BOM、雙引號、欄位內逗號與換行', () => {
    const rows = parseCsv('﻿a,b\r\n"x,1","line1\nline2"\n');
    expect(rows).toEqual([['a', 'b'], ['x,1', 'line1\nline2']]);
  });

  it('節次支援範圍與列舉', () => {
    expect(parsePeriods('3-5')).toEqual([3, 4, 5]);
    expect(parsePeriods('第 1、2 節')).toEqual([1, 2]);
    expect(parsePeriods('5-3')).toBeUndefined();
    expect(parsePeriods('')).toBeUndefined();
  });

  it('解析多個上課時段', () => {
    expect(parseExtraSlots('四 1-2 F301；五 3-4 F302')).toEqual([
      { day: 4, periods: [1, 2], room: 'F301' },
      { day: 5, periods: [3, 4], room: 'F302' },
    ]);
  });

  it('只有欄位名稱時丟出錯誤', () => {
    expect(() => csvToCourseObjects('課程代碼,課程名稱')).toThrow();
  });

  it('匯出後再匯入，課號與課名不變', () => {
    const csv = coursesToCsv([makeCourse({ id: 'IM301', code: 'IM301', name: '系統分析與設計' })]);
    const { items } = csvToCourseObjects(csv);
    expect(items[0]).toMatchObject({ code: 'IM301', name: '系統分析與設計' });
  });
});
