import React from 'react';
import {
  CAMPUS_BUILDINGS,
  CAMPUS_GATES,
  CampusBuilding,
  PASSAGES,
  Point,
  ROUTE_LABEL,
  VERTICAL_LABELS,
  WalkRoute,
  doorSegments,
  pathSegments,
  pinOf,
  routeLabelSpot,
} from '../lib/campus';

interface CampusMapSvgProps {
  /** 這門課所在大樓（深藍） */
  targetNo?: number;
  /** 前一堂／下一堂所在大樓（綠） */
  otherNo?: number;
  route?: WalkRoute | null;
  label: string;
}

/** 顏色定義在 index.css（--map-*），深色模式會自動換色 */
const C = {
  bg: 'var(--map-bg)',
  road: 'var(--map-road)',
  roadEdge: 'var(--map-road-edge)',
  grass: 'var(--map-grass)',
  field: 'var(--map-field)',
  fieldLine: 'var(--map-field-line)',
  water: 'var(--map-water)',
  text: 'var(--map-text)',
  gate: 'var(--map-gate)',
  target: 'var(--map-target)',
  link: 'var(--map-link)',
};

/** 校園外圍的馬路（中心線） */
const STREETS = [
  { d: 'M95,802 L608,456 Q672,412 758,420 L1160,478 Q1232,487 1300,460 L1712,270', w: 54 },
  { d: 'M1588,330 Q1762,492 1832,660 Q1868,748 1888,836 L1922,965', w: 46 },
  { d: 'M1884,838 L1560,960 Q1372,1040 1262,1142 L1224,1186', w: 54 },
  { d: 'M75,1037 L262,1040 Q500,1056 820,1103 L1262,1158', w: 34 },
  { d: 'M273,700 L262,1040', w: 21 },
];

const GRASS =
  'M273,690 L608,456 Q672,412 758,420 L1160,478 Q1232,487 1300,460 L1588,335 Q1762,492 1832,660 Q1868,748 1888,836 L1560,960 Q1372,1040 1262,1142 L820,1103 Q500,1056 262,1040 Z';

/** 只當背景、不列入路線計算的校內道路 */
const EXTRA_ROADS = [
  { d: 'M1436,592 L1530,556 Q1628,560 1634,644 Q1632,728 1520,772', w: 22 },
  { d: 'M1309,622 L1322,660', w: 12 },
  { d: 'M1376,780 L1398,836', w: 12 },
  { d: 'M1430,712 L1494,734', w: 12 },
  { d: 'M1227,700 Q1232,640 1272,640 Q1306,650 1310,740 Q1326,820 1304,851', w: 11 },
  { d: 'M398,697 L498,716', w: 12 },
];

const STREET_LABELS = [
  { text: '石牌路二段', x: 404, y: 594, rot: -34, size: 29, gap: 10 },
  { text: '振興街', x: 1674, y: 417, rot: 47, size: 27, gap: 10 },
  { text: '明德路', x: 1452, y: 1010, rot: -25, size: 29, gap: 10 },
  { text: '熾陽大道', x: 1166, y: 1018, rot: -21, size: 25, gap: 7 },
  { text: '石牌路二段90巷', x: 156, y: 1038, rot: 0, size: 20, gap: 0 },
  { text: '明德路337巷', x: 872, y: 1110, rot: 7.5, size: 21, gap: 0 },
];

const MRT_LABELS = [
  { station: '石牌站', x: 138, y: 880 },
  { station: '明德站', x: 1140, y: 1212 },
];

/** 把多邊形的角修圓 */
const roundedPath = (points: Point[], radius: number) => {
  const toward = (from: Point, to: Point) => {
    const len = Math.hypot(to.x - from.x, to.y - from.y);
    const t = Math.min(radius, len / 2) / len;
    return `${(from.x + (to.x - from.x) * t).toFixed(1)},${(from.y + (to.y - from.y) * t).toFixed(1)}`;
  };
  return (
    points
      .map((p, i) => {
        const prev = points[(i + points.length - 1) % points.length];
        const next = points[(i + 1) % points.length];
        return `${i ? 'L' : 'M'}${toward(p, prev)} Q${p.x},${p.y} ${toward(p, next)}`;
      })
      .join(' ') + ' Z'
  );
};

const Building: React.FC<{ b: CampusBuilding; state?: 'target' | 'other' }> = ({ b, state }) => {
  const active = state === 'target' ? C.target : C.link;
  const kind = b.code ? 'room' : 'other';
  const fill = state ? active : `var(--map-${kind})`;
  const stroke = state ? active : `var(--map-${kind}-line)`;
  const { x, y, rot, lines, size } = b.label;
  const lineHeight = size * 1.15;
  return (
    <g>
      {'points' in b.shape ? (
        <path d={roundedPath(b.shape.points, 12)} fill={fill} stroke={stroke} strokeWidth={2.5} />
      ) : (
        <circle cx={b.shape.cx} cy={b.shape.cy} r={b.shape.r} fill={fill} stroke={stroke} strokeWidth={2.5} />
      )}
      <text
        transform={`translate(${x} ${y}) rotate(${rot})`}
        textAnchor="middle"
        fontSize={size}
        fontWeight={b.code ? 700 : 600}
        fill={state ? '#ffffff' : `var(--map-${kind}-text)`}
      >
        {lines.map((line, i) => (
          <tspan key={line} x="0" y={(i - (lines.length - 1) / 2) * lineHeight + size * 0.36}>
            {line}
          </tspan>
        ))}
      </text>
    </g>
  );
};

/** 依學校「校本部地圖」描繪的簡化平面圖（座標沿用原圖像素） */
export const CampusMapSvg: React.FC<CampusMapSvgProps> = ({ targetNo, otherNo, route, label }) => {
  const segments = pathSegments();
  const target = CAMPUS_BUILDINGS.find(b => b.no === targetNo);
  const pin = target && pinOf(target);

  const routeLabel = route ? routeLabelSpot(route) : null;
  const routePoints = route?.points.map(p => `${p.x},${p.y}`).join(' ');

  return (
    // 手機螢幕窄，只顯示校園本體，外圍街道裁掉，字才不會太小
    <div className="overflow-hidden rounded-xl border border-border-subtle" style={{ background: C.bg }}>
      <svg
        viewBox="50 236 1900 1004"
        className="block h-auto max-w-none w-[126%] -ml-[12.6%] sm:w-full sm:ml-0"
        role="img"
        aria-label={label}
      >
        <path d={GRASS} fill={C.grass} />

        {/* 外圍馬路：先畫白邊再畫路面，交叉口才會連在一起 */}
        <g fill="none" strokeLinejoin="round">
          {STREETS.map(s => <path key={s.d} d={s.d} stroke={C.roadEdge} strokeWidth={s.w + 9} />)}
          {STREETS.map(s => <path key={s.d} d={s.d} stroke={C.road} strokeWidth={s.w} />)}
        </g>

        {/* 校內道路與步道 */}
        <g fill="none" stroke={C.road} strokeLinecap="round" strokeLinejoin="round">
          {EXTRA_ROADS.map(r => <path key={r.d} d={r.d} strokeWidth={r.w} />)}
          {segments.filter(s => !s.inside).map((s, i) => (
            <line key={i} x1={s.from.x} y1={s.from.y} x2={s.to.x} y2={s.to.y} strokeWidth={s.road === '椰林大道' ? 46 : s.main ? 34 : 13} />
          ))}
          {doorSegments().filter(s => !s.passage).map((s, i) => (
            <line key={i} x1={s.from.x} y1={s.from.y} x2={s.to.x} y2={s.to.y} strokeWidth="12" />
          ))}
          <path d="M1548,868 L1572,950" strokeWidth="46" />
          {/* 椰林大道的分隔島 */}
          <path d="M1514,784 L1538,844" stroke={C.grass} strokeWidth="8" />
        </g>

        {/* 運動場 */}
        <g transform="rotate(8 894 813)">
          <rect x="826" y="640" width="28" height="360" transform="translate(-36 0)" fill={C.field} />
          {[797, 804, 811].map(x => <line key={x} x1={x} y1="640" x2={x} y2="1000" stroke={C.fieldLine} strokeWidth="1.5" />)}
          <rect x="802" y="662" width="184" height="302" rx="92" fill={C.field} />
          {[7, 14, 21].map(d => (
            <rect key={d} x={802 + d} y={662 + d} width={184 - d * 2} height={302 - d * 2} rx={92 - d} fill="none" stroke={C.fieldLine} strokeWidth="1.5" />
          ))}
          <text x="894" y="823" textAnchor="middle" fontSize="28" fill={C.text}>運動場</text>
        </g>

        {/* 籃球場 */}
        <g transform="rotate(8 1028 962)">
          <rect x="966" y="904" width="124" height="116" rx="7" fill={C.field} />
          <g fill="none" stroke={C.fieldLine} strokeWidth="1.8">
            {[971, 1031].map(x => (
              <g key={x}>
                <rect x={x} y="909" width="54" height="106" />
                <path d={`M${x + 11},909 v14 a16,16 0 0 0 32,0 v-14 M${x + 11},1015 v-14 a16,16 0 0 1 32,0 v14`} />
              </g>
            ))}
          </g>
          <text x="1028" y="970" textAnchor="middle" fontSize="23" fill={C.text}>籃球場</text>
        </g>

        {/* 柳韻曲橋與水池 */}
        <path
          d="M1246,668 Q1266,650 1270,672 Q1262,700 1274,716 Q1280,742 1290,768 Q1312,790 1300,818 Q1288,842 1280,818 Q1268,796 1280,776 Q1270,750 1256,730 Q1236,700 1246,668 Z"
          fill={C.water}
        />
        <path d="M1206,776 Q1258,728 1320,738" fill="none" stroke="var(--map-room-line)" strokeWidth="16" />
        <path d="M1204,777 Q1258,728 1322,738" fill="none" stroke={C.road} strokeWidth="12" />

        {/* 大樓之間的通道：顏色和大樓一樣，看得出兩棟是相通的 */}
        {PASSAGES.map(({ node, from, to }) => (
          <g key={node}>
            <line x1={from.x} y1={from.y} x2={to.x} y2={to.y} stroke="var(--map-room-line)" strokeWidth="19" />
            <line x1={from.x} y1={from.y} x2={to.x} y2={to.y} stroke="var(--map-room)" strokeWidth="14" />
          </g>
        ))}

        {CAMPUS_BUILDINGS.map(b => (
          <Building key={b.no} b={b} state={b.no === targetNo ? 'target' : b.no === otherNo ? 'other' : undefined} />
        ))}

        {/* 路名 */}
        <g fill={C.text} textAnchor="middle" fontWeight="500">
          {STREET_LABELS.map(l => (
            <text key={l.text} transform={`translate(${l.x} ${l.y}) rotate(${l.rot})`} y={l.size * 0.36} fontSize={l.size} letterSpacing={l.gap}>
              {l.text}
            </text>
          ))}
          {VERTICAL_LABELS.map(l =>
            l.text.map((ch, i) => (
              <text key={l.x + ch} transform={`translate(${l.x + l.dx * i} ${l.y + l.dy * i}) rotate(${l.rot})`} y={l.size * 0.36} fontSize={l.size}>
                {ch}
              </text>
            ))
          )}
          {MRT_LABELS.map(m => (
            <g key={m.station} fontSize="21">
              <text x={m.x - 18} y={m.y + 7} textAnchor="end">往捷運</text>
              <circle cx={m.x} cy={m.y} r="13" fill="#1b75bc" />
              <text x={m.x} y={m.y + 6} fontSize="16" fontWeight="700" fill="#ffffff">M</text>
              <text x={m.x + 18} y={m.y + 7} textAnchor="start">{m.station}</text>
            </g>
          ))}
        </g>

        {/* 校門 */}
        {CAMPUS_GATES.map(g => (
          <g key={g.name} fill={C.gate}>
            <polygon points="-11,10 11,10 0,-11" transform={`translate(${g.x} ${g.y}) rotate(${g.dir})`} />
            <text transform={`translate(${g.lx} ${g.ly}) rotate(${g.rot})`} fontSize="24" fontWeight="700">{g.name}</text>
          </g>
        ))}

        {/* 路線：白底加綠色虛線，壓在路面上也看得清楚 */}
        {route && route.points.length > 1 && (
          <g fill="none" strokeLinecap="round" strokeLinejoin="round">
            <polyline points={routePoints} stroke="#ffffff" strokeWidth="14" />
            <polyline points={routePoints} stroke={C.link} strokeWidth="8" strokeDasharray="16 12" className="route-dash-lg" />
          </g>
        )}
        {routeLabel && route && (
          <g>
            <rect
              x={routeLabel.x - ROUTE_LABEL.w / 2}
              y={routeLabel.y - ROUTE_LABEL.h / 2}
              width={ROUTE_LABEL.w}
              height={ROUTE_LABEL.h}
              rx={ROUTE_LABEL.h / 2}
              fill={C.link}
              stroke="#ffffff"
              strokeWidth="3"
            />
            <text x={routeLabel.x} y={routeLabel.y + 10} textAnchor="middle" fontSize="28" fontWeight="600" fill="#ffffff">
              步行約 {route.meters} 公尺
            </text>
          </g>
        )}

        {/* 目標教室標記 */}
        {pin && (
          <g>
            <circle cx={pin.x} cy={pin.y} r="20" fill="#71f8e4" className="pin-pulse" />
            <circle cx={pin.x} cy={pin.y} r="9" fill="#ffffff" stroke={C.target} strokeWidth="3" />
          </g>
        )}
      </svg>
    </div>
  );
};
