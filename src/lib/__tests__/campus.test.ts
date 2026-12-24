import { describe, expect, it } from 'vitest';
import {
  CAMPUS_BUILDINGS,
  ROUTE_LABEL,
  buildingTextPoints,
  doorSegments,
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
    const doors = new Set(doorSegments().map(s => `${key(s.from)}|${key(s.to)}`));
    const codes = CAMPUS_BUILDINGS.filter(b => b.code).map(b => `${b.code}201`);
    for (const a of codes)
      for (const b of codes) {
        if (a === b) continue;
        const { points } = walkRoute(parseRoom(a)!, parseRoom(b)!);
        // 頭尾兩段是出入口到步道，中間每一段都要在路網上
        expect(doors).toContain(`${key(points[0])}|${key(points[1])}`);
        expect(doors).toContain(`${key(points[points.length - 1])}|${key(points[points.length - 2])}`);
        const onRoads = points.slice(1, -1);
        for (let i = 1; i < onRoads.length; i++) expect(drawn).toContain(`${key(onRoads[i - 1])}|${key(onRoads[i])}`);
      }
  });
  it('學思樓、教學大樓、親仁樓相通：隔壁棟走直線，頭尾兩棟穿過教學大樓', () => {
    const [f, g, b] = ['F601', 'G303', 'B201'].map(r => parseRoom(r)!);
    for (const [from, to] of [[f, g], [g, b]]) {
      const { points, meters } = walkRoute(from, to);
      expect(walkRoute(to, from).meters).toBe(meters);
      const [a, z] = [points[0], points[points.length - 1]];
      const length = Math.hypot(z.x - a.x, z.y - a.y);
      for (const p of points) {
        const offLine = Math.abs((z.x - a.x) * (a.y - p.y) - (a.x - p.x) * (z.y - a.y)) / length;
        expect(offLine).toBeLessThan(1);
      }
    }
    expect(walkRoute(f, b).via).toEqual(['穿過教學大樓']);
    expect(walkRoute(b, f).via).toEqual(['穿過教學大樓']);
    expect(walkRoute(f, b).meters).toBe(walkRoute(b, f).meters);
  });
  it('步行距離標籤不會蓋住前後兩棟大樓的名稱', () => {
    const rooms = CAMPUS_BUILDINGS.filter(b => b.code);
    for (const a of rooms)
      for (const b of rooms) {
        if (a.no === b.no) continue;
        const spot = routeLabelSpot(walkRoute(parseRoom(`${a.code}201`)!, parseRoom(`${b.code}201`)!))!;
        const covered = [a, b]
          .flatMap(buildingTextPoints)
          .filter(p => Math.abs(spot.x - p.x) < ROUTE_LABEL.w / 2 && Math.abs(spot.y - p.y) < ROUTE_LABEL.h / 2);
        expect(covered, `${a.code}→${b.code}`).toHaveLength(0);
      }
  });
});
