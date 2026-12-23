import { Course } from '../types';

/** 全形轉半形、英文轉小寫，讓「ＡＩ」「ai」「AI」都找得到同一批課 */
const normalize = (text: string) => text.normalize('NFKC').toLowerCase();

/** 把關鍵字用空白（含全形空白）拆成多個詞 */
export const keywordTerms = (keyword: string): string[] => normalize(keyword).split(/\s+/).filter(Boolean);

/**
 * 關鍵字搜尋：比對課名、英文名、課號、教師、教室與標籤。
 * 有多個詞時每個詞都要符合，例如「資料 G303」是在 G303 上課的資料類課程。
 * 開課系所有自己的篩選，不放進關鍵字，否則搜尋「資訊」會列出整個資管系。
 */
export const matchesKeyword = (course: Course, terms: string[]): boolean => {
  if (!terms.length) return true;
  const haystack = normalize(
    [course.name, course.englishName, course.code, course.id, course.teacher, course.room, ...(course.tags ?? [])].join('\n')
  );
  return terms.every(term => haystack.includes(term));
};
