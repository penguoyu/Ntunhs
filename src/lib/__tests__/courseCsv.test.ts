import { describe, expect, it } from 'vitest';
import {
  coursesToCsv,
  extraSlotsToText,
  parseCsv,
  parseDay,
  parseExtraSlots,
  parsePeriods,
  parseTimeText,
  periodsText,
  readCsvRows,
} from '../courseCsv';
import { makeCourse } from './factory';

describe('CSV 解析', () => {
  it('處理 BOM、雙引號、欄位內逗號與換行', () => {
    const rows = parseCsv('\uFEFFa,b\r\n"x,1","line1\nline2"\n');
    expect(rows).toEqual([['a', 'b'], ['x,1', 'line1\nline2']]);
  });

  it('列號和 Excel 相同，空白列不會讓後面的列號往前移', () => {
    const { rows } = readCsvRows('課程代碼,課程名稱,授課教師\nA1,甲,王\n,,\nA2,乙,李');
    expect(rows.map(r => r.line)).toEqual([2, 4]);
    expect(rows[1].fields).toMatchObject({ id: 'A2', name: '乙', teacher: '李' });
  });

  it('列出無法對應、已略過的欄位', () => {
    expect(readCsvRows('課程代碼,課程名稱,授課教師,助教\nA1,甲,王,陳').ignoredHeaders).toEqual(['助教']);
  });

  it('沒有內容、缺少必要欄位、只有欄位名稱時丟出說明', () => {
    expect(() => readCsvRows('')).toThrow('檔案沒有內容');
    expect(() => readCsvRows('課程代碼,課程名稱\nA1,甲')).toThrow('授課教師');
    expect(() => readCsvRows('課程代碼,課程名稱,授課教師')).toThrow('沒有課程資料');
  });
});

describe('星期與節次', () => {
  it('星期可以寫國字、數字或加上「週」', () => {
    expect(['二', '週二', '星期二', '2', '日', '天'].map(parseDay)).toEqual([2, 2, 2, 2, 7, 7]);
    expect(parseDay('八')).toBeUndefined();
  });

  it('節次支援範圍、列舉與兩者混用', () => {
    expect(parsePeriods('3-5')).toEqual([3, 4, 5]);
    expect(parsePeriods('第 1、2 節')).toEqual([1, 2]);
    expect(parsePeriods('3-4,6-7')).toEqual([3, 4, 6, 7]);
  });

  it('寫錯或超出 1～14 節時不猜測', () => {
    expect(['5-3', '', '15', '0-2', '三'].map(parsePeriods)).toEqual(Array(5).fill(undefined));
  });

  it('節次轉成文字後可以再讀回來', () => {
    expect(periodsText([1, 2, 3, 6, 7])).toBe('1-3,6-7');
    expect(parsePeriods(periodsText([2, 4, 5]))).toEqual([2, 4, 5]);
  });

  it('讀得懂課表寫法的上課時間', () => {
    expect(parseTimeText('週二 第 3-4 節、週四 第 1 節')).toEqual([
      { day: 2, periods: [3, 4], room: '' },
      { day: 4, periods: [1], room: '' },
    ]);
    expect(parseTimeText('時間未定')).toEqual([]);
    expect(parseTimeText('下午')).toBeUndefined();
  });

  it('其他時段可以來回轉換，有一段看不懂就整個退回', () => {
    const slots = [
      { day: 4, periods: [1, 2], room: 'F301' },
      { day: 5, periods: [3, 4], room: 'F302' },
    ];
    expect(parseExtraSlots('四 1-2 F301；五 3-4 F302')).toEqual(slots);
    expect(parseExtraSlots(extraSlotsToText(slots))).toEqual(slots);
    expect(parseExtraSlots('四 1-2 F301；五 F302')).toBeUndefined();
    expect(parseExtraSlots('')).toEqual([]);
  });
});

describe('CSV 匯出', () => {
  it('節次寫成「第 3-4 節」，Excel 打開才不會變成日期', () => {
    const csv = coursesToCsv([makeCourse({ id: 'IM301', periods: [3, 4] })]);
    expect(readCsvRows(csv).rows[0].fields.periods).toBe('第 3-4 節');
  });

  it('先修科目與含逗號的課名可以讀回來', () => {
    const course = makeCourse({ id: 'IM301', name: '創新,文化', requires: [['資料結構'], ['程式設計', '計算機概論']] });
    expect(readCsvRows(coursesToCsv([course])).rows[0].fields).toMatchObject({
      name: '創新,文化',
      prerequisite: '資料結構、程式設計或計算機概論',
    });
  });
});
