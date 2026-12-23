"""產生 UML 使用案例圖（UC-01～UC-06，編號與報告書表 6-1～6-6 相同）。

用法：python3 scripts/diagrams/usecase.py
"""

import html
import math
from pathlib import Path

OUT = Path(__file__).resolve().parents[2] / "docs" / "系統分析"

FONT = "'Noto Sans CJK TC','Noto Sans TC',sans-serif"
INK, NAVY = '#1a1a1a', '#123F6B'
W, H = 1690, 950
lines, shapes, labels = [], [], []


def text(x, y, s, fs=19, weight=400, anchor='middle', fill=INK, lh=1.3):
    rows = s.split('\n')
    return ''.join(
        f'<text x="{x:.1f}" y="{y + (i - (len(rows) - 1) / 2) * fs * lh + fs * 0.35:.1f}" font-size="{fs}" '
        f'font-weight="{weight}" text-anchor="{anchor}" fill="{fill}">{html.escape(t)}</text>'
        for i, t in enumerate(rows)
    )


# 使用案例: 代號: (cx, cy, rx, ry, 編號, 名稱, 延伸點)
CASES = {
    'UC-01': (530, 82, 228, 46, 'UC-01', 'SSO 登入與畢業學分缺額分析', ''),
    'UC-02': (530, 244, 228, 66, 'UC-02', '智慧課程查詢與燈號檢核', '延伸點：搜尋框、未符先修提示'),
    'UC-03': (530, 404, 228, 66, 'UC-03', '單頁預排課表與志願序登記', '延伸點：預選清單'),
    'AUTO': (530, 540, 170, 34, '', '產生自動排課方案', ''),
    'UC-04': (530, 652, 228, 46, 'UC-04', '額滿候補登記與自動遞補', ''),
    'UC-05': (530, 766, 228, 46, 'UC-05', '教室圖資與趕課動線查詢', ''),
    'UC-06': (530, 878, 228, 46, 'UC-06', '課程批次匯入、CRUD 與帳號維護', ''),
    'RECENT': (1170, 218, 165, 36, '', '還原最近搜尋', ''),
    'EXTRA': (1170, 316, 165, 42, '', '申請未符先修加簽\n（規劃中）', ''),
    'CHECK': (1170, 426, 165, 38, '', '檢核衝堂與先修', ''),
}
ACTORS = {  # 名稱, x, y, 構造型
    'STU': ('一般學生', 110, 404, ''),
    'ADM': ('課程管理者', 110, 856, ''),
    'SSO': ('校園 SSO', 1590, 78, 'system'),
    'EPO': ('e-Portfolio', 1590, 222, 'system'),
    'TEA': ('授課教師', 1590, 372, ''),
    'SEL': ('校方選課系統', 1590, 566, 'system'),
    'GIS': ('校園 GIS', 1590, 744, 'system'),
}


def edge_point(key, tx, ty):
    """橢圓上朝 (tx, ty) 方向的點"""
    cx, cy, rx, ry = CASES[key][:4]
    dx, dy = tx - cx, ty - cy
    t = 1 / math.sqrt((dx / rx) ** 2 + (dy / ry) ** 2)
    return cx + dx * t, cy + dy * t


def associate(actor, case, aim=None):
    """關聯：參與者與使用案例之間的實線，不加箭頭"""
    _, x, y, _ = ACTORS[actor]
    cx, cy, rx, ry = CASES[case][:4]
    ax = x + 34 if x < cx else x - 34
    ex, ey = edge_point(case, *(aim or ((cx - rx if x < cx else cx + rx), cy)))
    lines.append(f'<line x1="{ax}" y1="{y-12}" x2="{ex:.1f}" y2="{ey:.1f}" stroke="{INK}" stroke-width="1.6"/>')


def depend(a, b, kind, note='', pa=None, pb=None, at=0.5, dy=-14, anchor='middle', dx=0, boxed=False):
    """include：由基本案例指向被包含案例；extend：由延伸案例指向基本案例"""
    ca, cb = CASES[a], CASES[b]
    x1, y1 = edge_point(a, *(pa or cb[:2]))
    x2, y2 = edge_point(b, *(pb or ca[:2]))
    lines.append(
        f'<line x1="{x1:.1f}" y1="{y1:.1f}" x2="{x2:.1f}" y2="{y2:.1f}" stroke="{INK}" stroke-width="1.5" stroke-dasharray="8 5" marker-end="url(#open)"/>'
    )
    x, y = x1 + (x2 - x1) * at + dx, y1 + (y2 - y1) * at + dy
    s = f'«{kind}»' + (f' {note}' if note else '')
    w = sum(16 if ord(c) > 0x2E80 else 9 for c in s)
    left = {'middle': x - w / 2, 'start': x, 'end': x - w}[anchor]
    back = f'<rect x="{left-3:.1f}" y="{y-10:.1f}" width="{w+6}" height="20" fill="#f7f9fc"/>' if boxed else ''
    labels.append(back + text(x, y, s, 15.5, 400, anchor))


shapes.append(f'<rect x="258" y="16" width="1150" height="{H-32}" fill="none" stroke="{INK}" stroke-width="1.8"/>')
shapes.append(text(1390, 42, '北護課程通', 21, 700, 'end'))
for a, cases in (
    ('STU', ['UC-01', 'UC-02', 'UC-03', 'UC-04', 'UC-05']),
    ('ADM', ['UC-06']),
    ('SSO', ['UC-01']),
    ('EPO', ['UC-01']),
    ('GIS', ['UC-05']),
):
    for c in cases:
        aim = {('EPO', 'UC-01'): (900, 118)}.get((a, c))
        associate(a, c, aim)
associate('TEA', 'EXTRA', (1500, 322))
associate('SEL', 'UC-04', (900, 640))
associate('SEL', 'UC-03', (900, 480))

depend('RECENT', 'UC-02', 'extend', '［有搜尋紀錄］', pa=(700, 218), pb=(1000, 222), at=0.47)
depend('EXTRA', 'UC-02', 'extend', '［未符先修］', pa=(700, 304), pb=(1000, 284), at=0.36, dy=-24, dx=6)
depend('UC-02', 'CHECK', 'include', pa=(960, 380), pb=(760, 330), at=0.56, dy=0, boxed=True)
depend('UC-03', 'CHECK', 'include', pa=(1000, 418), pb=(760, 418))
depend('UC-04', 'CHECK', 'include', pa=(1000, 470), pb=(860, 560), at=0.42, dy=0, boxed=True)
depend('AUTO', 'UC-03', 'extend', '［有預選課程或學分缺額］', dy=0, dx=12, anchor='start')

for key, (cx, cy, rx, ry, uid, name, ext) in CASES.items():
    main = bool(uid)
    g = f'<ellipse cx="{cx}" cy="{cy}" rx="{rx}" ry="{ry}" fill="{"#fff" if main else "#eef4fb"}" stroke="{INK}" stroke-width="1.8"/>'
    if ext:
        half = rx * math.sqrt(1 - (14 / ry) ** 2)
        g += (
            f'<line x1="{cx-half:.1f}" y1="{cy+14}" x2="{cx+half:.1f}" y2="{cy+14}" stroke="{INK}" stroke-width="1.2"/>'
            + text(cx, cy - 35, uid, 15.5, 700, fill=NAVY)
            + text(cx, cy - 8, name, 20, 500)
            + text(cx, cy + 33, ext, 15)
        )
    elif main:
        g += text(cx, cy - 17, uid, 15.5, 700, fill=NAVY) + text(cx, cy + 11, name, 20 if len(name) < 17 else 19, 500)
    else:
        g += text(cx, cy, name, 19, 500, lh=1.2)
    shapes.append(g)
for name, x, y, stereo in ACTORS.values():
    y -= 6
    shapes.append(
        f'<circle cx="{x}" cy="{y-44}" r="13" fill="#fff" stroke="{INK}" stroke-width="2"/>'
        f'<path d="M{x},{y-31} V{y+4} M{x-24},{y-18} H{x+24} M{x},{y+4} L{x-19},{y+32} M{x},{y+4} L{x+19},{y+32}" stroke="{INK}" stroke-width="2" fill="none"/>'
        + (text(x, y + 46, f'«{stereo}»', 14.5, fill='#444') if stereo else '')
        + text(x, y + (68 if stereo else 52), name, 19, 700)
    )

# 圖例
lx, ly = 850, 838
g = [
    f'<rect x="{lx}" y="{ly}" width="540" height="82" fill="#fafafa" stroke="#999" stroke-dasharray="4 3"/>',
    f'<line x1="{lx+16}" y1="{ly+24}" x2="{lx+66}" y2="{ly+24}" stroke="{INK}" stroke-width="1.6"/>',
    text(lx + 78, ly + 24, '關聯', 15, anchor='start'),
    f'<line x1="{lx+140}" y1="{ly+24}" x2="{lx+196}" y2="{ly+24}" stroke="{INK}" stroke-width="1.5" stroke-dasharray="8 5" marker-end="url(#open)"/>',
    text(lx + 208, ly + 24, '«include»　指向一定會執行的案例', 15, anchor='start'),
    f'<line x1="{lx+140}" y1="{ly+56}" x2="{lx+196}" y2="{ly+56}" stroke="{INK}" stroke-width="1.5" stroke-dasharray="8 5" marker-end="url(#open)"/>',
    text(lx + 208, ly + 56, '«extend»　指向被延伸的案例，［ ］內為條件', 15, anchor='start'),
]
shapes.append(''.join(g))

svg = (
    f'<svg xmlns="http://www.w3.org/2000/svg" width="{W}" height="{H}" viewBox="0 0 {W} {H}" font-family="{FONT}">'
    '<defs><marker id="open" viewBox="0 0 12 12" refX="11" refY="6" markerWidth="11" markerHeight="11" orient="auto-start-reverse">'
    f'<path d="M1,1 L11,6 L1,11" fill="none" stroke="{INK}" stroke-width="1.6"/></marker></defs>'
    '<rect width="100%" height="100%" fill="#fff"/><rect x="258" y="16" width="1150" height="'
    + str(H - 32)
    + '" fill="#f7f9fc"/>'
    + '\n'.join(lines + shapes + labels)
    + '</svg>'
)
(OUT / '使用案例圖.svg').write_text(svg, encoding='utf-8')
print(
    f'{sum(1 for c in CASES.values() if c[4])} 個主要使用案例、{sum(1 for c in CASES.values() if not c[4])} 個包含／延伸案例、{len(ACTORS)} 個參與者'
)
