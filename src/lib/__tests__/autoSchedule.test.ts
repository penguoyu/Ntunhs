import { describe, expect, it } from 'vitest';
import { AutoScheduleOptions, autoSchedule, fitsTimeRules, noteAllows } from '../autoSchedule';
import { CREDIT_LIMIT, conflictingIds } from '../schedule';
import { COURSES_DATA } from '../../data/courses';
import { defaultPlanFor } from '../../data/studentPlans';
import { Course, UserAccount } from '../../types';
import { makeCourse } from './factory';

const options = (over: Partial<AutoScheduleOptions> = {}): AutoScheduleOptions => ({
  wantedIds: [],
  avoidDays: [],
  noEarly: false,
  noEvening: false,
  allowOtherDepartments: false,
  maxCredits: CREDIT_LIMIT,
  ...over,
});
// 沒有畢業紀錄的學生：所有類別都還缺學分
const student = { studentId: 'new', department: '資訊管理系 三年級', grade: '三年級', classGroup: '甲班', passedCourses: [] };
const course = (over: Partial<Course> & { id: string }) => makeCourse({ program: '四技', grade: '3', ...over });

describe('noteAllows（課表備註的修課限制）', () => {
  it('依本系、外系與年級判斷', () => {
    const note = '修課限制：本系四技一般生大二以上、外系四技一般生大三以上、本所（研究生下修）';
    expect(noteAllows(note, '四技', 2, true)).toBe(true);
    expect(noteAllows(note, '四技', 1, true)).toBe(false);
    expect(noteAllows(note, '四技', 2, false)).toBe(false);
    expect(noteAllows('修課限制：本系四技一般生大四', '四技', 3, true)).toBe(false);
    expect(noteAllows('修課限制：本系四技一般生大一(二、三、四年級不可選)', '四技', 3, true)).toBe(false);
    expect(noteAllows('修課限制：本系四技一般生', '四技', 3, false)).toBe(false);
    expect(noteAllows(undefined, '四技', 1, false)).toBe(true);
  });
});

describe('fitsTimeRules', () => {
  it('每一個上課時段都要符合條件', () => {
    const c = course({ id: 'a', day: 2, periods: [3, 4], extraSlots: [{ day: 5, periods: [1, 2], room: '' }] });
    const rules = { avoidDays: [], noEarly: false, noEvening: false };
    expect(fitsTimeRules(c, rules)).toBe(true);
    expect(fitsTimeRules(c, { ...rules, avoidDays: [5] })).toBe(false);
    expect(fitsTimeRules(c, { ...rules, noEarly: true })).toBe(false);
    expect(fitsTimeRules(course({ id: 'b', periods: [9, 10] }), { ...rules, noEvening: true })).toBe(false);
  });
});

describe('autoSchedule', () => {
  it('想修的課撞到已選上的課時不排，並說明原因', () => {
    const fixed = course({ id: 'fixed', name: '系統分析', day: 2, periods: [5, 6, 7] });
    const wanted = course({ id: 'w', name: '資料處理', day: 2, periods: [6, 7, 8] });
    const result = autoSchedule([fixed, wanted], student, [fixed], options({ wantedIds: ['w'] }));
    expect(result.plans).toEqual([]);
    expect(result.unplaced[0].reason).toBe('和已選上的《系統分析》衝堂');
  });

  it('想修的班次衝堂時，自動改排同名的其他班', () => {
    const fixed = course({ id: 'fixed', name: '系統分析', day: 2, periods: [5, 6] });
    const a = course({ id: 'a', name: '研究概論', day: 2, periods: [6, 7], className: '資四三A' });
    const b = course({ id: 'b', name: '研究概論', day: 4, periods: [6, 7], className: '資四三B' });
    const [plan] = autoSchedule([fixed, a, b], student, [fixed], options({ wantedIds: ['a'] })).plans;
    expect(plan.added.map(x => x.course.id)).toEqual(['b']);
    expect(plan.added[0].reason).toContain('資四三B');
    expect(plan.unplaced).toEqual([]);
  });

  it('兩門想修的課互相衝堂時，排得下比較多門的組合優先', () => {
    const long = course({ id: 'long', name: '長課', day: 1, periods: [2, 3, 4, 5, 6, 7] });
    const x = course({ id: 'x', name: '短課一', day: 1, periods: [2, 3] });
    const y = course({ id: 'y', name: '短課二', day: 1, periods: [6, 7] });
    const [plan] = autoSchedule([long, x, y], student, [], options({ wantedIds: ['long', 'x', 'y'] })).plans;
    expect(plan.added.map(a => a.course.id).sort()).toEqual(['x', 'y']);
    expect(plan.unplaced.map(u => u.course.id)).toEqual(['long']);
  });

  it('額滿、未符先修、已修過、實習與限制外系的課都不會拿來補空堂', () => {
    const list = [
      course({ id: 'full', name: '額滿課', day: 1, enrolled: 50, capacity: 50 }),
      course({ id: 'prereq', name: '先修課', day: 2, requires: [['微積分']] }),
      course({ id: 'passed', name: '修過的課', day: 3 }),
      course({ id: 'intern', name: '企業實習', day: 4 }),
      course({ id: 'other', name: '外系課', day: 5, department: '護理系', note: '修課限制：本系四技一般生' }),
      course({ id: 'ok', name: '可以選的課', day: 5, periods: [6, 7] }),
    ];
    const { plans } = autoSchedule(list, { ...student, passedCourses: ['修過的課'] }, [], options({ allowOtherDepartments: true }));
    expect(plans.length).toBeGreaterThan(0);
    for (const plan of plans) expect(plan.added.map(a => a.course.id)).toEqual(['ok']);
  });

  it('不超過設定的學分，也不超過學期上限', () => {
    const list = [1, 2, 3, 4, 5].flatMap(day =>
      [2, 6].map(p => course({ id: `c${day}${p}`, name: `課${day}${p}`, day, periods: [p, p + 1] }))
    );
    expect(autoSchedule(list, student, [], options({ maxCredits: 10 })).plans[0].credits).toBe(9);
    expect(autoSchedule(list, student, [], options({ maxCredits: 99 })).plans[0].credits).toBeLessThanOrEqual(CREDIT_LIMIT);
  });

  // 用真實開課資料與四位示範學生跑過各種條件，確認排出來的課表都合法
  const demoStudents = ['usr_stu_1', 'usr_stu_2', 'usr_stu_3', 'usr_stu_4'].map(id => {
    const plan = defaultPlanFor({ id } as UserAccount);
    return { id, plan, schedule: COURSES_DATA.filter(c => plan.scheduleIds.includes(c.id)) };
  });
  const conditions: Partial<AutoScheduleOptions>[] = [
    {},
    { avoidDays: [5] },
    { avoidDays: [4], noEarly: true, noEvening: true },
    { allowOtherDepartments: true },
  ];
  it.each(demoStudents)('示範學生 $id：不衝堂、不超過學分、符合條件，且每種課表不同', ({ plan, schedule }) => {
    for (const condition of conditions) {
      const opts = options({ wantedIds: plan.cart, ...condition });
      const { plans } = autoSchedule(COURSES_DATA, plan.profile, schedule, opts);
      for (const p of plans) {
        const added = p.added.map(a => a.course);
        const all = [...schedule, ...added];
        const newlyClashing = [...conflictingIds(all)].filter(id => added.some(c => c.id === id));
        expect(newlyClashing).toEqual([]);
        expect(p.credits).toBe(all.reduce((sum, c) => sum + c.credits, 0));
        expect(p.credits).toBeLessThanOrEqual(CREDIT_LIMIT);
        expect(added.every(c => fitsTimeRules(c, opts))).toBe(true);
        expect(new Set(all.map(c => c.name)).size).toBe(all.length);
      }
      expect(new Set(plans.map(p => p.added.map(a => a.course.id).sort().join())).size).toBe(plans.length);
    }
  });

  it('示範學生彭國瑜可以排出三種課表，而且同樣條件每次結果相同', () => {
    const { plan, schedule } = demoStudents[0];
    const run = () => autoSchedule(COURSES_DATA, plan.profile, schedule, options({ wantedIds: plan.cart }));
    expect(run().plans.map(p => p.key)).toEqual(['graduation', 'compact', 'chance']);
    expect(run()).toEqual(run());
  });
});
