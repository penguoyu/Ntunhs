import { describe, expect, it } from 'vitest';
import {
  CAMPUS_BUILDINGS,
  ROUTE_LABEL,
  buildingTextBox,
  offCampusOf,
  parseRoom,
  parseRooms,
  pathSegments,
  routeLabelSpot,
  walkRoute,
} from '../campus';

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
  it('有教室的大樓之間都走得到，而且路線只走地圖上畫出的路', () => {
    const key = (p: { x: number; y: number }) => `${p.x},${p.y}`;
    const drawn = new Set(pathSegments().flatMap(s => [`${key(s.from)}|${key(s.to)}`, `${key(s.to)}|${key(s.from)}`]));
    const codes = CAMPUS_BUILDINGS.filter(b => b.code).map(b => `${b.code}201`);
    for (const a of codes)
      for (const b of codes) {
        if (a === b) continue;
        // 頭尾兩段是出入口到步道，中間每一段都要在路網上
        const onRoads = walkRoute(parseRoom(a)!, parseRoom(b)!).points.slice(1, -1);
        for (let i = 1; i < onRoads.length; i++) expect(drawn).toContain(`${key(onRoads[i - 1])}|${key(onRoads[i])}`);
      }
  });
  it('來回的步行距離相同', () => {
    const g = parseRoom('G303')!;
    const f = parseRoom('F601')!;
    expect(walkRoute(g, f).meters).toBe(walkRoute(f, g).meters);
  });
  it('步行距離標籤不會蓋住前後兩棟大樓的名稱', () => {
    const rooms = CAMPUS_BUILDINGS.filter(b => b.code);
    for (const a of rooms)
      for (const b of rooms) {
        if (a.no === b.no) continue;
        const spot = routeLabelSpot(walkRoute(parseRoom(`${a.code}201`)!, parseRoom(`${b.code}201`)!))!;
        for (const name of [a, b].map(buildingTextBox)) {
          const apart =
            Math.abs(spot.x - name.x) >= (ROUTE_LABEL.w + name.w) / 2 || Math.abs(spot.y - name.y) >= (ROUTE_LABEL.h + name.h) / 2;
          expect(apart, `${a.code}→${b.code}`).toBe(true);
        }
      }
  });
});
