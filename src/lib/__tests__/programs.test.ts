import { describe, expect, it } from 'vitest';
import { PROGRAMS_BY_DEPT, programProgress, programsOf } from '../../data/programs';

describe('本系學程', () => {
  it('依學籍字串找到系所，資管系有兩個學程', () => {
    const found = programsOf('資訊管理系 四技三年級A班');
    expect(found?.[0]).toBe('資訊管理系');
    expect(found?.[1].programs.map(p => p.name)).toEqual(['人工智慧應用學程', '醫療資訊學程']);
    expect(programsOf('護理系 四年級B班')).toBeNull();
  });

  it('已及格與本學期修課中分開計算，課名空白不影響比對', () => {
    const ai = PROGRAMS_BY_DEPT['資訊管理系'].programs[0];
    const p = programProgress(ai, ['統計學', '微積分'], ['研究概論', 'SAS 基礎資料處理', '專案管理']);
    expect(p.doneCredits).toBe(2);
    expect(p.inProgressCredits).toBe(6);
    expect(p.inProgress.map(c => c.name)).toEqual(['研究概論', 'SAS基礎資料處理']);
  });
});
