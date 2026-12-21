import { describe, expect, it } from 'vitest';
import { backfillBlock, blockText, initialAhead } from '../waitlist';
import { makeCourse } from './factory';

describe('候補遞補', () => {
  const target = makeCourse({ id: 'T', day: 2, periods: [3, 4], requires: [['程式設計']] });

  it('符合條件時可以遞補', () => {
    expect(backfillBlock(target, [], { passedCourses: ['程式設計'] })).toBeNull();
  });
  it('未符先修時擋下並說明', () => {
    const b = backfillBlock(target, [], { passedCourses: [] });
    expect(b?.reason).toBe('prereq');
    expect(blockText(b!)).toContain('程式設計');
  });
  it('與課表衝堂時擋下', () => {
    const b = backfillBlock(target, [makeCourse({ id: 'S', day: 2, periods: [4] })], { passedCourses: ['程式設計'] });
    expect(b?.reason).toBe('conflict');
  });
  it('候補順位是 1～5 且同一人同一門課固定', () => {
    const n = initialAhead('T', '11124026');
    expect(n).toBeGreaterThanOrEqual(1);
    expect(n).toBeLessThanOrEqual(5);
    expect(initialAhead('T', '11124026')).toBe(n);
  });
});
