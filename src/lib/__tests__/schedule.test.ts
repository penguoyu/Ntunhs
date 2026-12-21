import { describe, expect, it } from 'vitest';
import { CREDIT_LIMIT, allocate, checkPrerequisite, conflictingIds, coursesOverlap, findConflicts, seatsLeft, slotRuns } from '../schedule';
import { makeCourse } from './factory';

describe('衝堂檢查', () => {
  const a = makeCourse({ id: 'A', day: 2, periods: [3, 4] });
  const b = makeCourse({ id: 'B', day: 2, periods: [4, 5] });
  const c = makeCourse({ id: 'C', day: 3, periods: [3, 4] });

  it('同一天節次重疊算衝堂', () => {
    expect(coursesOverlap(a, b)).toBe(true);
  });
  it('不同天不算衝堂', () => {
    expect(coursesOverlap(a, c)).toBe(false);
  });
  it('同一門課不和自己衝堂', () => {
    expect(coursesOverlap(a, a)).toBe(false);
  });
  it('第二個上課時段也會檢查', () => {
    const d = makeCourse({ id: 'D', day: 5, periods: [1], extraSlots: [{ day: 3, periods: [4], room: 'F301' }] });
    expect(findConflicts(d, [a, b, c]).map(x => x.id)).toEqual(['C']);
  });
  it('conflictingIds 列出所有互相衝堂的課', () => {
    expect([...conflictingIds([a, b, c])].sort()).toEqual(['A', 'B']);
  });
  it('不連續的節次會拆成兩段', () => {
    expect(slotRuns({ day: 1, periods: [6, 3, 4, 7], room: '' }).map(s => s.periods)).toEqual([[3, 4], [6, 7]]);
  });
});

describe('先修檢核', () => {
  const course = makeCourse({ id: 'X', requires: [['資料結構', '程式設計'], ['統計學']] });
  it('每一組至少及格一科才算符合', () => {
    expect(checkPrerequisite(course, { passedCourses: ['程式設計', '統計學'] })).toEqual({ met: true, missing: [] });
  });
  it('回傳缺少的那一組', () => {
    expect(checkPrerequisite(course, { passedCourses: ['資料結構'] })).toEqual({ met: false, missing: [['統計學']] });
  });
  it('沒有先修條件就直接符合', () => {
    expect(checkPrerequisite(makeCourse({ id: 'Y' }), {}).met).toBe(true);
  });
});

describe('志願分發', () => {
  const student = { passedCourses: [] };
  const always = () => 0; // 抽籤一定中

  it('額滿、衝堂、超修依序被擋下，其餘中選', () => {
    const full = makeCourse({ id: 'F', enrolled: 50, capacity: 50, day: 1 });
    const ok = makeCourse({ id: 'O', day: 1, periods: [1, 2] });
    const clash = makeCourse({ id: 'K', day: 1, periods: [2, 3] });
    const { results, accepted } = allocate([full, ok, clash], [], student, always);
    expect(results.map(r => r.outcome)).toEqual(['full', 'accepted', 'conflict']);
    expect(accepted.map(c => c.id)).toEqual(['O']);
  });

  it(`總學分不能超過 ${CREDIT_LIMIT}`, () => {
    const schedule = [makeCourse({ id: 'S', credits: CREDIT_LIMIT - 2, day: 7 })];
    const { results } = allocate([makeCourse({ id: 'N', credits: 3, day: 4 })], schedule, student, always);
    expect(results[0].outcome).toBe('credits');
  });

  it('沒抽中時標示 lost', () => {
    const { results } = allocate([makeCourse({ id: 'L' })], [], student, () => 0.9999);
    expect(results[0].outcome).toBe('lost');
  });

  it('剩餘名額不會是負數', () => {
    expect(seatsLeft(makeCourse({ id: 'Z', enrolled: 60, capacity: 50 }))).toBe(0);
  });
});
