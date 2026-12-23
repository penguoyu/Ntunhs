import { describe, expect, it } from 'vitest';
import { formatPrerequisite, parsePrerequisite, prerequisiteFields } from '../prerequisite';
import { checkPrerequisite } from '../schedule';
import { makeCourse } from './factory';

describe('先修條件文字', () => {
  it('「、」是每科都要修，「或」是擇一', () => {
    const requires = parsePrerequisite('資料結構、程式設計或計算機概論');
    expect(requires).toEqual([['資料結構'], ['程式設計', '計算機概論']]);
    const course = makeCourse({ id: 'IM401', requires });
    expect(checkPrerequisite(course, { passedCourses: ['資料結構', '計算機概論'] }).met).toBe(true);
    expect(checkPrerequisite(course, { passedCourses: ['資料結構'] }).met).toBe(false);
  });

  it('空白、「無」和「先修：」開頭都看得懂', () => {
    expect(['', '無', '無先修限制', '先修：'].map(parsePrerequisite)).toEqual(Array(4).fill(undefined));
    expect(parsePrerequisite('先修：資料庫系統')).toEqual([['資料庫系統']]);
  });

  it('轉成文字後可以再讀回來', () => {
    const requires = [['資料結構'], ['程式設計', '計算機概論']];
    expect(parsePrerequisite(formatPrerequisite(requires))).toEqual(requires);
  });

  it('條件沒有改變時保留原本的說明，改了才重寫', () => {
    const previous = { requires: [['網路程式設計']], prerequisite: '先修：網路程式設計（示範規則）' };
    expect(prerequisiteFields('網路程式設計', previous)).toEqual(previous);
    expect(prerequisiteFields('資料結構', previous)).toEqual({ requires: [['資料結構']], prerequisite: '先修：資料結構' });
    expect(prerequisiteFields('', previous)).toEqual({ requires: undefined, prerequisite: undefined });
  });
});
