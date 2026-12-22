/**
 * 各系大學部學程（2026-12-22 依學校公開資料整理）。
 * 只收查得到官方來源的學程；查不到的系不列，畫面顯示「尚未申請修讀學程」。
 *
 * 來源：
 * - 資管系：系網「本系介紹」「大學部」頁（醫療資訊學程、人工智慧應用學程，學生依志向擇一修讀）；
 *   《人工智慧應用學程辦法》（112 學年度第一次課程委員會修訂）：最低 20 學分，含基礎課程 5 學分。
 *   醫療資訊學程的應修學分與科目，系網沒有公開。
 * - 生諮系：招生資訊網系所介紹（殯葬學程 20 學分，二年級起修讀）；
 *   系網文件列有「身心障礙者職業重建服務學分學程」，學分沒有公開。
 */

export interface ProgramCourse {
  name: string;
  credits: number;
}

export interface DegreeProgram {
  name: string;
  /** 最低應修學分；學校沒有公開就不填 */
  credits?: number;
  /** 學分規定的補充說明 */
  creditNote?: string;
  /** 學程科目（有公開才填），用來自動計算進度 */
  courses?: ProgramCourse[];
  /** 必修的基礎課程名稱 */
  basic?: string[];
}

export interface DepartmentPrograms {
  /** 修讀規則，例如「擇一修讀」 */
  rule?: string;
  source: string;
  programs: DegreeProgram[];
}

export const PROGRAMS_BY_DEPT: Record<string, DepartmentPrograms> = {
  資訊管理系: {
    rule: '四技學生依志向從兩個學程擇一修讀',
    source: '資管系網站、《人工智慧應用學程辦法》',
    programs: [
      {
        name: '人工智慧應用學程',
        credits: 20,
        creditNote: '含基礎課程 5 學分（統計學、研究概論）',
        basic: ['統計學', '研究概論'],
        courses: [
          { name: '統計學', credits: 2 },
          { name: '研究概論', credits: 3 },
          { name: 'R語言統計', credits: 2 },
          { name: '經濟學', credits: 2 },
          { name: '健康照護資料分析與決策', credits: 2 },
          { name: '統計套裝軟體', credits: 2 },
          { name: '資料倉儲', credits: 3 },
          { name: '健康照護資料處理', credits: 3 },
          { name: '人工智慧', credits: 3 },
          { name: 'LINUX系統實務', credits: 3 },
          { name: '統計應用與資料分析', credits: 2 },
          { name: '品質分析統計應用', credits: 2 },
          { name: 'SAS基礎資料處理', credits: 3 },
          { name: 'SAS應用資料處理', credits: 3 },
          { name: '商業智慧', credits: 3 },
          { name: '巨量資料分析工具與應用', credits: 3 },
          { name: '雲端運算研討', credits: 3 },
          { name: '健康照護物聯網導論', credits: 3 },
          { name: 'Python程式設計', credits: 3 },
          { name: '產業經營績效之大數據分析', credits: 3 },
          { name: '機器學習程式設計', credits: 3 },
        ],
      },
      {
        name: '醫療資訊學程',
        creditNote: '應修學分與科目系網未公開',
      },
    ],
  },
  生死與健康心理諮商系: {
    source: '招生資訊網系所介紹、生諮系網站',
    programs: [
      { name: '殯葬學程', credits: 20, creditNote: '二年級起修讀' },
      { name: '身心障礙者職業重建服務學分學程', creditNote: '應修學分未公開' },
    ],
  },
};

/** 依學籍的系所字串（例如「資訊管理系 四技三年級A班」）找本系學程 */
export const programsOf = (department: string | undefined): [string, DepartmentPrograms] | null => {
  const key = Object.keys(PROGRAMS_BY_DEPT).find(d => department?.startsWith(d));
  return key ? [key, PROGRAMS_BY_DEPT[key]] : null;
};

const norm = (s: string) => s.replace(/\s/g, '').toUpperCase();

/** 依已及格科目與本學期課表，計算學程進度（學分以學程辦法為準） */
export const programProgress = (program: DegreeProgram, passed: string[], current: string[]) => {
  const passedSet = new Set(passed.map(norm));
  const currentSet = new Set(current.map(norm));
  const done: ProgramCourse[] = [];
  const inProgress: ProgramCourse[] = [];
  for (const c of program.courses ?? []) {
    if (passedSet.has(norm(c.name))) done.push(c);
    else if (currentSet.has(norm(c.name))) inProgress.push(c);
  }
  const sum = (l: ProgramCourse[]) => l.reduce((t, c) => t + c.credits, 0);
  return { done, inProgress, doneCredits: sum(done), inProgressCredits: sum(inProgress) };
};
