import { Course, CourseSlot } from '../types';
import { PERIOD_TIMES, slotRuns, slotsOf } from './schedule';

/**
 * 校本部地圖資料（FR-08）。
 * 建築位置依學校公告的「國立臺北護理健康大學校本部地圖」（2024.10.15 版）描繪，
 * 座標直接沿用該圖的像素位置（約 2000 × 1500），步道網路與距離為估算值。
 * 教室代碼字首依資管系網站「校本部平面圖」：B 親仁樓、G 教學大樓、S 科技大樓、L 圖書館、F 學思樓、I 樂育樓。
 * 正式上線時應改由校園 GIS 系統 API 取得座標與路徑。
 */

export interface Point {
  x: number;
  y: number;
}

export interface CampusBuilding {
  /** 校本部地圖上的編號 */
  no: number;
  name: string;
  en: string;
  /** 教室代碼字首（例如 F408 的 F）；沒有排課的建築為 undefined */
  code?: string;
  /** 字首對應是推測的（學校網站沒有寫明） */
  codeInferred?: boolean;
  /** 外形：依序的頂點，或圓形（中心與半徑） */
  shape: { points: Point[] } | { cx: number; cy: number; r: number };
  /** 地圖上的文字：位置、傾斜角度、分行內容 */
  label: Point & { rot: number; lines: string[]; size: number };
  /** 出入口位置，以及接到哪個步道節點 */
  doors: (Point & { node: string })[];
}

const pts = (...xy: [number, number][]): Point[] => xy.map(([x, y]) => ({ x, y }));

/** 地圖像素換算公尺（以校本部東西寬約 600 公尺估算） */
const METERS_PER_PX = 0.33;
/** 下課人潮中的步行速度（公尺／分鐘） */
const WALK_SPEED = 70;
/** 每上下一層樓（含等電梯、走樓梯）約需幾分鐘 */
const MIN_PER_FLOOR = 0.35;

export const CAMPUS_BUILDINGS: CampusBuilding[] = [
  {
    no: 1, name: '親仁樓', en: 'Benevolence Bldg.', code: 'B',
    shape: { points: pts([1352, 520], [1570, 432], [1612, 470], [1648, 538], [1620, 551], [1588, 518], [1545, 514], [1385, 577]) },
    label: { x: 1478, y: 510, rot: -21.8, lines: ['1 親仁樓 (B)'], size: 34 },
    // 南側面椰林大道，西側有通道直通教學大樓
    doors: [{ x: 1457, y: 552, node: 'p2' }, { x: 1371, y: 554, node: 'k2' }],
  },
  {
    no: 2, name: '行政大樓', en: 'Administration Bldg.',
    shape: { points: pts([1288, 658], [1397, 613], [1453, 754], [1343, 798]) },
    label: { x: 1370, y: 706, rot: -21.8, lines: ['2', '行政大樓'], size: 27 },
    doors: [{ x: 1430, y: 712, node: 'p1' }],
  },
  {
    no: 3, name: '科技大樓', en: 'Science & Technology Bldg.', code: 'S',
    shape: { points: pts([1163, 924], [1444, 811], [1467, 868], [1186, 981]) },
    label: { x: 1315, y: 896, rot: -21.8, lines: ['3 科技大樓 (S)'], size: 34 },
    // 南側面熾陽大道、北側接柳韻曲橋步道、西側接圖書館通道
    doors: [{ x: 1326, y: 924, node: 's2' }, { x: 1309, y: 866, node: 'r3' }, { x: 1213, y: 905, node: 'c3' }],
  },
  {
    no: 4, name: '圖書館', en: 'Library', code: 'L',
    shape: { cx: 1132, cy: 795, r: 82 },
    label: { x: 1132, y: 795, rot: 0, lines: ['4 圖書館', '(L)'], size: 33 },
    doors: [{ x: 1136, y: 714, node: 'c1' }, { x: 1180, y: 861, node: 'c3' }],
  },
  {
    no: 5, name: '教學大樓', en: 'Teaching Bldg.', code: 'G',
    shape: { points: pts([1044, 637], [1327, 522], [1350, 580], [1068, 694]) },
    // 名稱略偏南側，北側留給穿過大樓的路線
    label: { x: 1199, y: 612.6, rot: -21.8, lines: ['5 教學大樓 (G)'], size: 34 },
    // 南側接圖書館，西端有通道直通學思樓，東端有通道直通親仁樓
    doors: [{ x: 1113, y: 675, node: 'c1' }, { x: 1102, y: 613, node: 'k1' }, { x: 1298, y: 543, node: 'k2' }],
  },
  {
    no: 6, name: '學思樓', en: 'Pondering Bldg.', code: 'F',
    shape: { points: pts([779, 481], [1040, 517], [1024, 632], [763, 593]) },
    label: { x: 902, y: 556, rot: 8, lines: ['6 學思樓 (F)'], size: 38 },
    // 東側有通道直通教學大樓，東南角接樓前步道，西側面晨映大道
    doors: [{ x: 1028, y: 603, node: 'k1' }, { x: 1004, y: 629, node: 'h1' }, { x: 772, y: 530, node: 'n0' }],
  },
  {
    no: 7, name: '體育館', en: 'Gymnasium',
    shape: { cx: 632, cy: 606, r: 77 },
    label: { x: 634, y: 602, rot: 6, lines: ['7 體育館'], size: 28 },
    doors: [{ x: 708, y: 616, node: 'n1' }],
  },
  {
    no: 8, name: '明倫館', en: 'Ming-Lun Hall',
    shape: { points: pts([552, 654], [701, 674], [688, 766], [539, 746]) },
    label: { x: 620, y: 710, rot: 8, lines: ['8 明倫館'], size: 28 },
    doors: [{ x: 694, y: 722, node: 'n2' }],
  },
  {
    no: 9, name: '蕙質樓', en: 'Hui-Chih Bldg.',
    shape: { points: pts([517, 780], [682, 803], [675, 852], [510, 829]) },
    label: { x: 596, y: 816, rot: 8, lines: ['9 宿舍-蕙質樓'], size: 23 },
    doors: [{ x: 678, y: 828, node: 'n2' }],
  },
  {
    no: 10, name: '學生餐廳', en: 'Restaurant',
    shape: { points: pts([508, 832], [590, 843], [579, 924], [497, 913]) },
    label: { x: 543, y: 878, rot: 8, lines: ['10', '學生', '餐廳'], size: 21 },
    doors: [{ x: 502, y: 872, node: 'w1' }],
  },
  {
    no: 11, name: '蘭心樓', en: 'Lan-Hsin Bldg.',
    shape: { points: pts([497, 920], [662, 943], [655, 993], [490, 970]) },
    label: { x: 576, y: 957, rot: 8, lines: ['11 宿舍-蘭心樓'], size: 23 },
    doors: [{ x: 658, y: 968, node: 'n3' }],
  },
  {
    no: 12, name: '爾雅樓', en: 'Elegance Bldg.',
    shape: { points: pts([406, 640], [489, 583], [548, 591], [533, 703], [400, 685]) },
    label: { x: 474, y: 654, rot: 8, lines: ['12', '宿舍-爾雅樓'], size: 23 },
    doors: [{ x: 531, y: 702, node: 'w2' }],
  },
  {
    no: 13, name: '水療中心', en: 'Hydrotherapy Center',
    shape: { points: pts([316, 700], [478, 722], [457, 871], [295, 849]) },
    label: { x: 387, y: 786, rot: 8, lines: ['13', '水療中心'], size: 29 },
    doors: [{ x: 468, y: 792, node: 'w1' }],
  },
  {
    no: 14, name: '樂育樓', en: 'Inspiration Bldg.', code: 'I',
    shape: { points: pts([359, 889], [455, 902], [440, 1014], [286, 993], [292, 947], [351, 954]) },
    label: { x: 377, y: 963, rot: 8, lines: ['14', '樂育樓 (I)'], size: 29 },
    doors: [{ x: 443, y: 990, node: 'w3' }],
  },
];

/** 不在校本部的教室代碼（例如 C 開頭是城區部文教大樓） */
export const OFF_CAMPUS: Record<string, string> = {
  C: '城區部 文教大樓',
};

/** 校門：三角形位置與指向（度，0 為朝上），文字位置與傾斜角度 */
export const CAMPUS_GATES = [
  { name: '明德門 (1 號門)', x: 1564, y: 948, dir: -20, lx: 1584, ly: 959, rot: -21 },
  { name: '石牌門 (2 號門)', x: 764, y: 424, dir: 0, lx: 784, ly: 432, rot: 8 },
  { name: '3 號門', x: 388, y: 694, dir: 98, lx: 308, ly: 686, rot: 0 },
];

/** 直書路名：逐字排在道路上 */
export const VERTICAL_LABELS = [
  { text: ['晨', '映', '大', '道'], x: 733, y: 660, dx: -5, dy: 38, size: 25, rot: 7 },
  { text: ['椰', '林', '大', '道'], x: 1452, y: 632, dx: 14, dy: 36, size: 25, rot: -20 },
  { text: ['石', '牌', '路', '二', '段', '1', '3', '0', '巷'], x: 270, y: 756, dx: -0.9, dy: 24, size: 19, rot: 0 },
];

/** 校內步道節點與路段（都落在地圖畫出的道路上） */
const NODES: Record<string, Point> = {
  // 晨映大道（北到南）
  g2: { x: 761, y: 455 },
  n0: { x: 751, y: 530 },
  n1: { x: 741, y: 604 },
  n2: { x: 715, y: 800 },
  n3: { x: 685, y: 1031 },
  // 熾陽大道（西到東）
  s1: { x: 1010, y: 1074 },
  s2: { x: 1338, y: 952 },
  s3: { x: 1548, y: 868 },
  // 椰林大道
  p1: { x: 1494, y: 734 },
  p2: { x: 1436, y: 592 },
  // 學思樓—教學大樓—親仁樓：兩段通道，中間穿過教學大樓
  k1: { x: 1065, y: 608 },
  gw: { x: 1120, y: 615.5 },
  ge: { x: 1298, y: 543 },
  k2: { x: 1338, y: 549 },
  // 學思樓前步道、柳韻曲橋旁步道
  h1: { x: 1012, y: 650 },
  h2: { x: 1060, y: 714 },
  c1: { x: 1123, y: 699 },
  r1: { x: 1229, y: 648 },
  r2: { x: 1227, y: 748 },
  r3: { x: 1304, y: 851 },
  r4: { x: 1250, y: 813 },
  e1: { x: 1309, y: 622 },
  // 圖書館與科技大樓間的通道
  c3: { x: 1205, y: 890 },
  // 西側步道
  w1: { x: 490, y: 769 },
  w2: { x: 498, y: 716 },
  w3: { x: 464, y: 1002 },
};

/** 路段；inside 表示走在大樓裡面，road 是那棟大樓的名稱 */
export const PATHS: { a: string; b: string; road: string; inside?: boolean }[] = [
  { a: 'g2', b: 'n0', road: '晨映大道' },
  { a: 'n0', b: 'n1', road: '晨映大道' },
  { a: 'n1', b: 'n2', road: '晨映大道' },
  { a: 'n2', b: 'n3', road: '晨映大道' },
  { a: 'n3', b: 's1', road: '熾陽大道' },
  { a: 's1', b: 's2', road: '熾陽大道' },
  { a: 's2', b: 's3', road: '熾陽大道' },
  { a: 's3', b: 'p1', road: '椰林大道' },
  { a: 'p1', b: 'p2', road: '椰林大道' },
  { a: 'n1', b: 'h1', road: '學思樓前步道' },
  { a: 'k1', b: 'h1', road: '學思樓前步道' },
  { a: 'k1', b: 'gw', road: '教學大樓', inside: true },
  { a: 'gw', b: 'ge', road: '教學大樓', inside: true },
  { a: 'ge', b: 'k2', road: '教學大樓', inside: true },
  { a: 'h1', b: 'h2', road: '學思樓前步道' },
  { a: 'h2', b: 'c1', road: '學思樓前步道' },
  { a: 'c1', b: 'r1', road: '柳韻曲橋旁步道' },
  { a: 'r1', b: 'r2', road: '柳韻曲橋旁步道' },
  { a: 'r2', b: 'r4', road: '柳韻曲橋旁步道' },
  { a: 'r4', b: 'r3', road: '柳韻曲橋旁步道' },
  { a: 'r3', b: 'c3', road: '柳韻曲橋旁步道' },
  { a: 'r1', b: 'e1', road: '柳韻曲橋旁步道' },
  { a: 'e1', b: 'p2', road: '柳韻曲橋旁步道' },
  { a: 'n2', b: 'w1', road: '蘊杏綠廊' },
  { a: 'w1', b: 'w2', road: '西側步道' },
  { a: 'w1', b: 'w3', road: '西側步道' },
  { a: 'w3', b: 'n3', road: '蘭心樓旁步道' },
];

/** 主要道路（畫得較寬）；其他為校內步道 */
const MAIN_ROADS = new Set(['晨映大道', '熾陽大道', '椰林大道', '西側步道', '蘭心樓旁步道']);

export const pathSegments = () =>
  PATHS.map(p => ({ from: NODES[p.a], to: NODES[p.b], road: p.road, main: MAIN_ROADS.has(p.road), inside: !!p.inside }));

/** 兩棟大樓之間的通道；兩端都畫進大樓一點，接縫才不會露出來 */
export const PASSAGES: { node: string; from: Point; to: Point }[] = [
  { node: 'k1', from: { x: 1020, y: 602 }, to: { x: 1120, y: 615.5 } },
  { node: 'k2', from: { x: 1320, y: 546.5 }, to: { x: 1380, y: 555 } },
];
const isPassage = (node: string) => PASSAGES.some(p => p.node === node);

/** 大樓出入口到步道的短通道 */
export const doorSegments = () =>
  CAMPUS_BUILDINGS.filter(b => b.code).flatMap(b =>
    b.doors.map(d => ({ from: { x: d.x, y: d.y }, to: NODES[d.node], passage: isPassage(d.node) }))
  );

const BUILDING_MAP = new Map(CAMPUS_BUILDINGS.filter(b => b.code).map(b => [b.code!, b]));

export const buildingLabel = (b: CampusBuilding) => `${b.name}（${b.code} 棟）`;

export interface RoomInfo {
  room: string;
  building: CampusBuilding;
  floor: number;
}

const splitRooms = (room?: string) =>
  (room ?? '')
    .split(/[,，、\s]+/)
    .map(r => r.trim().toUpperCase())
    .filter(Boolean);
const firstRoom = (room?: string) => splitRooms(room)[0] ?? '';

/** 單一教室代碼 → 建築與樓層 */
const parseOne = (code: string): RoomInfo | null => {
  // F408、G303、F1034（10 樓）、IB01（地下室）
  const m = /^([A-Z])(B)?(\d{2,})$/.exec(code);
  if (!m) return null;
  const building = BUILDING_MAP.get(m[1]);
  if (!building) return null;
  const digits = m[3];
  const floor = m[2] ? 0 : Math.max(1, Number(digits.length >= 4 ? digits.slice(0, 2) : digits[0]));
  return { room: code, building, floor };
};

/** 教室代碼（如 F408、G303、B216）→ 建築與樓層；有兩間教室（如 F410,F602）時取第一間 */
export const parseRoom = (room?: string): RoomInfo | null => {
  for (const code of splitRooms(room)) {
    const info = parseOne(code);
    if (info) return info;
  }
  return null;
};

/** 一個時段排了多間教室時，全部列出 */
export const parseRooms = (room?: string): RoomInfo[] =>
  splitRooms(room)
    .map(parseOne)
    .filter((r): r is RoomInfo => !!r);

/** 不在校本部的教室，回傳所在校區說明 */
export const offCampusOf = (room?: string): string | null => OFF_CAMPUS[firstRoom(room)[0] ?? ''] ?? null;

const dist = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);

/** 在步道網路上找最短路徑（Dijkstra，節點很少直接暴力算） */
const shortestPath = (from: string, to: string): string[] => {
  const d: Record<string, number> = {};
  const prev: Record<string, string | undefined> = {};
  const todo = new Set(Object.keys(NODES));
  Object.keys(NODES).forEach(k => (d[k] = Infinity));
  d[from] = 0;
  while (todo.size) {
    const u = [...todo].reduce((a, b) => (d[a] <= d[b] ? a : b));
    todo.delete(u);
    if (u === to) break;
    for (const e of PATHS) {
      const v = e.a === u ? e.b : e.b === u ? e.a : null;
      if (!v || !todo.has(v)) continue;
      const nd = d[u] + dist(NODES[u], NODES[v]);
      if (nd < d[v]) {
        d[v] = nd;
        prev[v] = u;
      }
    }
  }
  const path = [to];
  while (path[0] !== from && prev[path[0]]) path.unshift(prev[path[0]]!);
  return path;
};

/** 把經過的節點說成文字，例如「沿晨映大道、學思樓前步道」「穿過教學大樓」 */
const describe = (nodes: string[]): string[] => {
  if (nodes.length === 1) return isPassage(nodes[0]) ? ['經兩棟之間的通道'] : [];
  const legs = nodes.slice(1).flatMap((n, i) => PATHS.filter(e => (e.a === n && e.b === nodes[i]) || (e.b === n && e.a === nodes[i])));
  const text: string[] = [];
  legs
    .filter((e, i) => e.road !== legs[i - 1]?.road)
    .forEach((e, i, all) => {
      if (e.inside) text.push(`穿過${e.road}`);
      else if (i > 0 && !all[i - 1].inside) text[text.length - 1] += `、${e.road}`;
      else text.push(`沿${e.road}`);
    });
  return text;
};

export interface WalkRoute {
  from: RoomInfo;
  to: RoomInfo;
  /** 水平步行距離（公尺） */
  meters: number;
  /** 上下樓所需分鐘 */
  verticalMinutes: number;
  /** 總預估分鐘（無條件進位） */
  minutes: number;
  /** 地圖上畫路線用的折線點 */
  points: Point[];
  /** 依序怎麼走，例如「沿學思樓前步道」「穿過教學大樓」 */
  via: string[];
}

export const walkRoute = (from: RoomInfo, to: RoomInfo): WalkRoute => {
  if (from.building.no === to.building.no) {
    const verticalMinutes = Math.abs(from.floor - to.floor) * MIN_PER_FLOOR;
    return {
      from,
      to,
      meters: 40,
      verticalMinutes,
      minutes: Math.max(1, Math.ceil(40 / WALK_SPEED + verticalMinutes)),
      points: [from.building.doors[0]],
      via: [],
    };
  }
  // 大樓可能有好幾個出入口，取走起來最短的一組
  let px = Infinity;
  let points: Point[] = [];
  let nodes: string[] = [];
  for (const a of from.building.doors)
    for (const b of to.building.doors) {
      const via = shortestPath(a.node, b.node);
      if (via[0] !== a.node) continue; // 這組出入口之間沒有路
      const line = [{ x: a.x, y: a.y }, ...via.map(k => NODES[k]), { x: b.x, y: b.y }];
      const len = line.slice(1).reduce((sum, p, i) => sum + dist(line[i], p), 0);
      if (len < px) {
        px = len;
        points = line;
        nodes = via;
      }
    }
  const meters = Math.round((px * METERS_PER_PX) / 10) * 10;
  const verticalMinutes = (Math.abs(from.floor - 1) + Math.abs(to.floor - 1)) * MIN_PER_FLOOR;
  return {
    from,
    to,
    meters,
    verticalMinutes,
    minutes: Math.max(1, Math.ceil(meters / WALK_SPEED + verticalMinutes)),
    points,
    via: describe(nodes),
  };
};

/** 「步行約 ○ 公尺」標籤的大小（地圖座標） */
export const ROUTE_LABEL = { w: 236, h: 54 };

/** 線段上每隔一小段取一點，用來估計標籤會蓋住多少東西 */
const pointsAlong = (a: Point, b: Point): Point[] => {
  const n = Math.max(1, Math.round(dist(a, b) / 10));
  return Array.from({ length: n + 1 }, (_, i) => ({ x: a.x + ((b.x - a.x) * i) / n, y: a.y + ((b.y - a.y) * i) / n }));
};

/** 大樓外牆 */
const wallPoints = ({ shape }: CampusBuilding): Point[] =>
  'points' in shape
    ? shape.points.flatMap((p, i) => pointsAlong(p, shape.points[(i + 1) % shape.points.length]))
    : Array.from({ length: 48 }, (_, i) => (i * Math.PI) / 24).map(t => ({
        x: shape.cx + shape.r * Math.cos(t),
        y: shape.cy + shape.r * Math.sin(t),
      }));

/** 大樓名稱在地圖上占的範圍：名稱是斜的，沿著每行字取點，比用一個大方框估準確 */
export const buildingTextPoints = ({ label: { x, y, rot, lines, size } }: CampusBuilding): Point[] => {
  const cos = Math.cos((rot * Math.PI) / 180);
  const sin = Math.sin((rot * Math.PI) / 180);
  return lines.flatMap((line, i) => {
    // 中文字寬算 1、英數與符號算 0.45
    const width = [...line].reduce((sum, ch) => sum + (ch > '\u2e7f' ? 1 : 0.45), 0) * size;
    const row = (i - (lines.length - 1) / 2) * size * 1.15;
    const n = Math.ceil((width / size) * 2);
    return Array.from({ length: n + 1 }, (_, k) => width * (k / n - 0.5)).flatMap(along =>
      [-0.5, 0, 0.5].map(v => {
        const across = row + v * size;
        return { x: x + along * cos - across * sin, y: y + along * sin + across * cos };
      })
    );
  });
};

/** 目標標記的位置：大樓的右上角 */
export const pinOf = ({ shape }: CampusBuilding): Point => {
  const corner =
    'points' in shape
      ? shape.points.reduce((a, b) => (b.x - b.y > a.x - a.y ? b : a))
      : { x: shape.cx + shape.r * 0.7, y: shape.cy - shape.r * 0.7 };
  return { x: corner.x - 6, y: corner.y + 6 };
};

/** 手機上看得到的地圖範圍，標籤要放在裡面 */
const LABEL_AREA = { left: 250, right: 1735, top: 246, bottom: 1230 };

const around = ({ x, y }: Point, r: number): Point[] => [[0, 0], [-r, 0], [r, 0], [0, -r], [0, r]].map(([dx, dy]) => ({ x: x + dx, y: y + dy }));
const NAMES = [
  ...CAMPUS_BUILDINGS.flatMap(buildingTextPoints),
  ...VERTICAL_LABELS.flatMap(l => l.text.flatMap((_, i) => around({ x: l.x + l.dx * i, y: l.y + l.dy * i }, l.size / 2))),
];
const WALLS = CAMPUS_BUILDINGS.flatMap(wallPoints);

/** 步行標籤的位置：靠近最長的一段路，不蓋住大樓名稱、直書路名、目標標記和路線，也盡量不壓到大樓 */
export const routeLabelSpot = (route: WalkRoute): Point | null => {
  const legs = route.points.slice(1).map((b, i) => {
    const a = route.points[i];
    return { a, b, len: dist(a, b), mid: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 } };
  });
  if (!legs.length) return null;
  const anchor = legs.reduce((best, l) => (l.len > best.len ? l : best)).mid;
  const pins = [route.from, route.to].flatMap(r => around(pinOf(r.building), 20));
  const keepClear = [...NAMES, ...pins, ...legs.flatMap(l => pointsAlong(l.a, l.b))];
  const { w, h } = ROUTE_LABEL;
  const cost = (p: Point) => {
    const covered = (list: Point[]) => list.filter(q => Math.abs(q.x - p.x) < w / 2 + 4 && Math.abs(q.y - p.y) < h / 2 + 4).length;
    const outside =
      p.x - w / 2 < LABEL_AREA.left || p.x + w / 2 > LABEL_AREA.right || p.y - h / 2 < LABEL_AREA.top || p.y + h / 2 > LABEL_AREA.bottom;
    return covered(keepClear) * 60 + covered(WALLS) * 8 + dist(p, anchor) + (outside ? 1e6 : 0);
  };
  const shifts = [[0, 46], [0, -46], [0, 72], [0, -72], [w / 2 + 24, 0], [-w / 2 - 24, 0], [w / 2 + 10, 56], [-w / 2 - 10, 56], [w / 2 + 10, -56], [-w / 2 - 10, -56]];
  const spots = legs.flatMap(l => shifts.map(([dx, dy]) => ({ x: l.mid.x + dx, y: l.mid.y + dy })));
  return spots.reduce((best, p) => (cost(p) < cost(best) ? p : best));
};

const toMinutes = (hhmm: string) => {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
};

/** 前一堂課下課到下一堂課上課之間有幾分鐘 */
export const gapMinutes = (prevLastPeriod: number, nextFirstPeriod: number): number => {
  const end = PERIOD_TIMES[prevLastPeriod]?.end;
  const start = PERIOD_TIMES[nextFirstPeriod]?.start;
  if (!end || !start) return 0;
  return toMinutes(start) - toMinutes(end);
};

export type TransitionLevel = 'ok' | 'tight' | 'late';

export interface Transition {
  day: number;
  prev: { course: Course; slot: CourseSlot };
  next: { course: Course; slot: CourseSlot };
  gap: number;
  route: WalkRoute | null;
  /** ok：時間充裕；tight：剩不到 3 分鐘；late：步行時間超過下課時間 */
  level: TransitionLevel;
}

/** 同一天、中間沒有空堂（含午休 40 分鐘）的兩堂課才列入換教室檢查 */
const CONSECUTIVE_GAP_LIMIT = 45;

export const levelOf = (gap: number, route: WalkRoute | null): TransitionLevel => {
  if (!route) return 'ok';
  if (route.minutes > gap) return 'late';
  if (gap - route.minutes < 3) return 'tight';
  return 'ok';
};

/** 找出一組課程中所有「下課後要立刻換教室」的銜接 */
export const transitionsOf = (courses: Course[]): Transition[] => {
  const items = courses.flatMap(course => slotsOf(course).flatMap(slotRuns).map(slot => ({ course, slot })));
  const result: Transition[] = [];
  for (let day = 1; day <= 7; day++) {
    const today = items
      .filter(i => i.slot.day === day)
      .sort((a, b) => Math.min(...a.slot.periods) - Math.min(...b.slot.periods));
    for (let i = 0; i + 1 < today.length; i++) {
      const prev = today[i];
      const next = today[i + 1];
      if (prev.course.id === next.course.id) continue;
      const last = Math.max(...prev.slot.periods);
      const first = Math.min(...next.slot.periods);
      if (first <= last) continue; // 衝堂另外處理
      const gap = gapMinutes(last, first);
      if (gap > CONSECUTIVE_GAP_LIMIT) continue;
      // 兩間教室的課（如 F414,I303）取步行最短的組合
      const froms = parseRooms(prev.slot.room || prev.course.room);
      const tos = parseRooms(next.slot.room || next.course.room);
      let route: WalkRoute | null = null;
      for (const f of froms)
        for (const t of tos) {
          const r = walkRoute(f, t);
          if (!route || r.minutes < route.minutes) route = r;
        }
      result.push({ day, prev, next, gap, route, level: levelOf(gap, route) });
    }
  }
  return result;
};

/** 某門課（若加入課表）和前後堂課的銜接 */
export const transitionsAround = (target: Course, planned: Course[]): Transition[] => {
  const others = planned.filter(c => c.id !== target.id);
  return transitionsOf([...others, target]).filter(
    t => t.prev.course.id === target.id || t.next.course.id === target.id
  );
};

export const floorLabel = (floor: number) => (floor <= 0 ? 'B1' : `${floor}F`);

/**
 * 「在 Google 地圖導航」連結（不需 API 金鑰）：手機會直接開 Google 地圖 App。
 * 校內大樓以「學校名＋樓名」搜尋；城區部等校外地點直接導航到該校區。
 */
export const googleMapsUrl = (place: string) =>
  `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(`國立臺北護理健康大學 ${place}`)}`;

export const OFF_CAMPUS_MAP_QUERY: Record<string, string> = {
  C: '城區部',
};
