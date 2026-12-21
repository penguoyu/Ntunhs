import { describe, expect, it } from 'vitest';
import { offCampusOf, parseRoom, parseRooms, walkRoute } from '../campus';

describe('教室與步行路線', () => {
  it('解析教室代碼的大樓與樓層', () => {
    const r = parseRoom('G303');
    expect(r?.building.code).toBe('G');
    expect(r?.floor).toBe(3);
  });
  it('四碼教室代表 10 樓以上，B 代表地下室', () => {
    expect(parseRoom('F1034')?.floor).toBe(10);
    expect(parseRoom('IB01')?.floor).toBe(0);
  });
  it('一個時段有多間教室時全部列出', () => {
    expect(parseRooms('F410,F602').map(r => r.room)).toEqual(['F410', 'F602']);
  });
  it('無法辨識的代碼回傳 null', () => {
    expect(parseRoom('線上')).toBeNull();
  });
  it('城區部教室標示不在校本部', () => {
    expect(offCampusOf('C201')).not.toBeNull();
  });
  it('跨棟步行時間大於同棟', () => {
    const g = parseRoom('G303')!;
    const sameBuilding = walkRoute(g, parseRoom('G305')!);
    const otherBuilding = walkRoute(g, parseRoom('S501')!);
    expect(otherBuilding.minutes).toBeGreaterThan(sameBuilding.minutes);
    expect(otherBuilding.meters).toBeGreaterThan(0);
  });
});
