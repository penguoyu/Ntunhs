import { describe, expect, it } from 'vitest';
import { auditCategoryOf, buildAudit, generalAreaOf } from '../audit';
import { GRADUATION_REQUIREMENT } from '../../data/graduation';
import { makeCourse } from './factory';

describe('畢業學分審查', () => {
  it('依修別與學院分類', () => {
    expect(auditCategoryOf(makeCourse({ id: '1', category: '專業必修' }))).toBe('required');
    expect(auditCategoryOf(makeCourse({ id: '2', category: '專業選修' }))).toBe('elective');
    expect(auditCategoryOf(makeCourse({ id: '3', category: '博雅通識', name: '大學國文' }))).toBe('common');
    expect(auditCategoryOf(makeCourse({ id: '4', category: '博雅通識', name: '藝術欣賞' }))).toBe('general');
  });

  it('通識領域依課名判斷', () => {
    expect(generalAreaOf('環境與永續')).toBe('自然科學');
    expect(generalAreaOf('看不出領域的課')).toBeNull();
  });

  it('本學期課表的學分算進修習中，缺額跟著減少', () => {
    const before = buildAudit({ studentId: '11124026' }, []);
    const after = buildAudit({ studentId: '11124026' }, [makeCourse({ id: 'R', category: '專業必修', credits: 3 })]);
    expect(after.categories.required.inProgress).toBe(3);
    expect(after.categories.required.missing).toBe(Math.max(0, before.categories.required.missing - 3));
  });

  it('不認識的學號從 0 學分開始算', () => {
    const audit = buildAudit({ studentId: 'unknown' }, []);
    expect(audit.categories.required.earned).toBe(0);
    expect(audit.categories.required.missing).toBe(GRADUATION_REQUIREMENT.required);
  });
});
