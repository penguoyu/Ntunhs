import { describe, expect, it } from 'vitest';
import { COURSES_DATA } from '../../data/courses';
import { keywordTerms, matchesKeyword } from '../courseSearch';
import { makeCourse } from './factory';

const search = (keyword: string, list = COURSES_DATA) => list.filter(c => matchesKeyword(c, keywordTerms(keyword)));

describe('關鍵字搜尋', () => {
  const ai = makeCourse({ id: '2214', code: '1151-0335', name: 'AI 輔助醫療', englishName: 'Healthcare AI', teacher: '李美華', room: 'G303' });

  it('比對課名、英文名、課號、教師與教室', () => {
    for (const keyword of ['輔助', 'healthcare', '1151-0335', '李美華', 'g303']) expect(search(keyword, [ai])).toEqual([ai]);
    expect(search('護理', [ai])).toEqual([]);
  });

  it('用空白分開的每個詞都要符合，全形和半形一樣', () => {
    expect(search('醫療 李美華', [ai])).toEqual([ai]);
    expect(search('ＡＩ　Ｇ３０３', [ai])).toEqual([ai]);
    expect(search('醫療 王小明', [ai])).toEqual([]);
  });

  it('只有空白時視為沒有關鍵字', () => {
    expect(search('  　 ', [ai])).toEqual([ai]);
  });

  it('不比對開課系所：搜尋「資料」在資管系是 2 門，不會列出整個系', () => {
    const im = COURSES_DATA.filter(c => c.department === '資訊管理系');
    expect(search('資料', im)).toHaveLength(2);
    expect(im.length).toBeGreaterThan(40);
  });
});
