import { Course } from '../types';

/**
 * 北護各學院與學系（大學部）。
 * 依《國立臺北護理健康大學組織規程》第四條與 113 學年度校務年報核對（2026-12-21）。
 * 技優專班隸屬智慧健康照護跨領域學院；高齡健康照護系屬護理學院、長期照護系屬健康科技學院。
 */
export const DEPARTMENTS_BY_COLLEGE: [college: Course['college'], departments: string[]][] = [
  ['護理學院', ['護理系', '高齡健康照護系', '護理助產及婦女健康系', '醫護教育暨數位學習系']],
  ['健康科技學院', ['健康事業管理系', '資訊管理系', '休閒產業與健康促進系', '長期照護系', '語言治療與聽力學系']],
  ['人類發展與健康學院', ['嬰幼兒保育系', '運動保健系', '生死與健康心理諮商系']],
  ['智慧健康照護跨領域學院', ['智慧健康科技技優專班', '高齡與運動健康暨嬰幼兒保育技優專班']],
];

/** 通識課的開課單位；不是學系，學生註冊時不會列出 */
export const GENERAL_EDUCATION = '通識教育中心';

export const COLLEGES: Course['college'][] = [...DEPARTMENTS_BY_COLLEGE.map(([college]) => college), '通識中心'];

export const collegeLabel = (college: string) => (college === '通識中心' ? GENERAL_EDUCATION : college);

/** 系所屬於哪個學院；不在清單裡的單位回傳 undefined */
export const collegeOf = (department: string): Course['college'] | undefined =>
  department === GENERAL_EDUCATION
    ? '通識中心'
    : DEPARTMENTS_BY_COLLEGE.find(([, departments]) => departments.includes(department))?.[0];
