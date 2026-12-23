"""產生 DFD 環境圖與 0 階圖（Gane & Sarson 符號）。

用法：python3 scripts/diagrams/dfd.py
兩張圖都由 FLOWS 產生，所以一定互相平衡；check() 會檢查 DFD 的繪製規則。
"""

import html
from collections import defaultdict
from pathlib import Path

OUT = Path(__file__).resolve().parents[2] / "docs" / "系統分析"

FONT = "'Noto Sans CJK TC','Noto Sans TC',sans-serif"
INK = '#1a1a1a'

ENTITY = {
    'E1': '學生',
    'E2': '課程管理者',
    'E3': '校園 SSO\n認證伺服器',
    'E4': 'e-Portfolio\n學習歷程系統',
    'E5': '校方\n選課系統',
    'E6': '校園 GIS\n圖資系統',
}
PROCESS = {
    '1.0': '驗證身分',
    '2.0': '查詢與\n檢核課程',
    '3.0': '預排課表與\n登記志願',
    '4.0': '處理額滿候補\n與遞補',
    '5.0': '查詢教室與\n趕課路線',
    '6.0': '審查畢業學分',
    '7.0': '維護開課資料',
    '8.0': '管理使用者帳號',
}
STORE = {
    'D1': '使用者帳號',
    'D2': '開課課程',
    'D3': '預選課表與志願',
    'D4': '候補與通知紀錄',
    'D5': '搜尋與收藏紀錄',
    'D6': '修課紀錄與畢業門檻',
}

# (處理程序, 對象, 方向, 資料流名稱)；方向 in＝流入處理程序、out＝流出處理程序
FLOWS = [
    ('2.0', 'E1', 'in', '查詢條件'),
    ('2.0', 'E1', 'out', '課程清單與衝堂／先修標示'),
    ('3.0', 'E1', 'in', '預選、志願序與排課條件'),
    ('3.0', 'E1', 'out', '課表、排課方案與分發結果'),
    ('4.0', 'E1', 'in', '候補申請'),
    ('4.0', 'E1', 'out', '候補順位與遞補通知'),
    ('5.0', 'E1', 'in', '查詢的教室代碼'),
    ('5.0', 'E1', 'out', '教室位置與步行時間'),
    ('6.0', 'E1', 'in', '畢業審查請求'),
    ('6.0', 'E1', 'out', '學分缺額分析'),
    ('1.0', 'E1', 'in', '學生登入請求'),
    ('1.0', 'E1', 'out', '登入結果與預設系所'),
    ('1.0', 'E2', 'in', '管理者登入請求'),
    ('1.0', 'E2', 'out', '管理者登入結果'),
    ('7.0', 'E2', 'in', '課程檔案與單筆異動'),
    ('7.0', 'E2', 'out', '匯入差異與失敗明細'),
    ('8.0', 'E2', 'in', '帳號異動'),
    ('8.0', 'E2', 'out', '帳號清單與臨時密碼'),
    ('1.0', 'E3', 'out', '授權請求（PKCE）'),
    ('1.0', 'E3', 'in', '存取權杖（JWT）'),
    ('6.0', 'E4', 'out', '學號'),
    ('6.0', 'E4', 'in', '歷年修課紀錄與畢業門檻'),
    ('3.0', 'E5', 'out', '志願登記資料'),
    ('3.0', 'E5', 'in', '分發結果'),
    ('4.0', 'E5', 'in', '退選釋出名額'),
    ('4.0', 'E5', 'out', '遞補加選資料'),
    ('5.0', 'E6', 'out', '起點與終點教室'),
    ('5.0', 'E6', 'in', '教室座標與步道'),
    ('2.0', 'D5', 'in', '最近搜尋與收藏'),
    ('2.0', 'D5', 'out', '搜尋條件與收藏課程'),
    ('2.0', 'D6', 'in', '已及格科目'),
    ('2.0', 'D2', 'in', '課程資料與名額'),
    ('2.0', 'D3', 'in', '已排課程時段'),
    ('3.0', 'D6', 'in', '已及格科目與畢業門檻'),
    ('3.0', 'D2', 'in', '課程時段、學分與名額'),
    ('3.0', 'D3', 'in', '目前課表與志願序'),
    ('3.0', 'D3', 'out', '更新後的課表與志願序'),
    ('3.0', 'D4', 'out', '分發結果通知'),
    ('4.0', 'D4', 'in', '候補順位'),
    ('4.0', 'D4', 'out', '候補登記與遞補通知'),
    ('4.0', 'D3', 'in', '目前課表與學分'),
    ('4.0', 'D3', 'out', '遞補的課程'),
    ('4.0', 'D2', 'in', '課程時段與名額'),
    ('4.0', 'D6', 'in', '已及格科目'),
    ('6.0', 'D3', 'in', '本學期課表'),
    ('6.0', 'D2', 'in', '課程學分與類別'),
    ('6.0', 'D6', 'out', '更新的修課紀錄與門檻'),
    ('6.0', 'D6', 'in', '已修學分與畢業門檻'),
    ('5.0', 'D3', 'in', '當日課程順序'),
    ('5.0', 'D2', 'in', '上課時間與教室'),
    ('1.0', 'D1', 'in', '帳號、角色與密碼雜湊'),
    ('1.0', 'D1', 'out', '最後登入時間'),
    ('8.0', 'D1', 'in', '現有帳號'),
    ('8.0', 'D1', 'out', '帳號、角色與密碼異動'),
    ('7.0', 'D2', 'in', '現有課程'),
    ('7.0', 'D2', 'out', '新增、修改與刪除的課程'),
]


class Canvas:
    def __init__(self, w, h):
        self.w, self.h = w, h
        self.lines, self.shapes, self.labels = [], [], []

    def text(self, x, y, s, fs=17, weight=400, anchor='middle', fill=INK):
        lines = s.split('\n')
        return ''.join(
            f'<text x="{x:.1f}" y="{y + (i - (len(lines) - 1) / 2) * fs * 1.3 + fs * 0.35:.1f}" font-size="{fs}" '
            f'font-weight="{weight}" text-anchor="{anchor}" fill="{fill}">{html.escape(t)}</text>'
            for i, t in enumerate(lines)
        )

    def entity(self, x0, y0, x1, y1, name, dup=False, fs=23):
        w, h = x1 - x0, y1 - y0
        g = (
            f'<rect x="{x0+6}" y="{y0+6}" width="{w}" height="{h}" fill="#9aa8b8"/>'
            f'<rect x="{x0}" y="{y0}" width="{w}" height="{h}" fill="#e8eef5" stroke="{INK}" stroke-width="1.8"/>'
        )
        if dup:
            g += f'<line x1="{x1-24}" y1="{y1}" x2="{x1}" y2="{y1-24}" stroke="{INK}" stroke-width="1.8"/>'
        self.shapes.append(g + self.text((x0 + x1) / 2, (y0 + y1) / 2, name, fs, 500))

    def process(self, x0, y0, x1, y1, pid, name, band=36, fs=24):
        w, h = x1 - x0, y1 - y0
        self.shapes.append(
            f'<rect x="{x0}" y="{y0}" width="{w}" height="{h}" rx="16" fill="#fff" stroke="{INK}" stroke-width="1.8"/>'
            f'<line x1="{x0}" y1="{y0+band}" x2="{x1}" y2="{y0+band}" stroke="{INK}" stroke-width="1.3"/>'
            + self.text((x0 + x1) / 2, y0 + band / 2, pid, 20 if band > 30 else 13, 500)
            + self.text((x0 + x1) / 2, y0 + band + (h - band) / 2, name, fs, 500)
        )

    def store(self, x0, y0, x1, y1, sid, name, dup=False, idw=54, fs=21):
        w, h = x1 - x0, y1 - y0
        g = (
            f'<rect x="{x0}" y="{y0}" width="{w}" height="{h}" fill="#fff"/><rect x="{x0}" y="{y0}" width="{idw}" height="{h}" fill="#eee"/>'
            f'<path d="M{x1},{y0} H{x0} V{y1} H{x1}" fill="none" stroke="{INK}" stroke-width="1.8"/>'
            f'<line x1="{x0+idw}" y1="{y0}" x2="{x0+idw}" y2="{y1}" stroke="{INK}" stroke-width="1.3"/>'
        )
        if dup:
            g += f'<line x1="{x0+9}" y1="{y0}" x2="{x0+9}" y2="{y1}" stroke="{INK}" stroke-width="1.3"/>'
        self.shapes.append(
            g
            + self.text(x0 + (idw + (9 if dup else 0)) / 2, (y0 + y1) / 2, sid, 20 if fs > 15 else 13, 500)
            + self.text(x0 + idw + (w - idw) / 2, (y0 + y1) / 2, name, fs, 500)
        )

    def arrow(self, x1, y1, x2, y2, label, below=False, fs=20):
        self.lines.append(
            f'<path d="M{x1:.1f},{y1:.1f} L{x2:.1f},{y2:.1f}" fill="none" stroke="{INK}" stroke-width="1.5" marker-end="url(#arr)"/>'
        )
        if label:
            self.labels.append(self.text((x1 + x2) / 2, (y1 + y2) / 2 + (17 if below else -14), label, fs))

    def svg(self):
        return (
            f'<svg xmlns="http://www.w3.org/2000/svg" width="{self.w}" height="{self.h}" viewBox="0 0 {self.w} {self.h}" font-family="{FONT}">'
            '<defs><marker id="arr" viewBox="0 0 10 10" refX="9.5" refY="5" markerWidth="9" markerHeight="9" orient="auto-start-reverse">'
            f'<path d="M0,0 L10,5 L0,10 z" fill="{INK}"/></marker></defs><rect width="100%" height="100%" fill="#fff"/>'
            + '\n'.join(self.lines + self.shapes + self.labels)
            + '</svg>'
        )


def flow_label(process, target, direction):
    found = [n for p, t, d, n in FLOWS if (p, t, d) == (process, target, direction)]
    assert len(found) == 1, (process, target, direction, found)
    return found[0]


def level0():
    c = Canvas(2060, 1322)
    # 欄位的左右邊界
    EL, PL, SX, PR, ER = (20, 132), (400, 620), (882, 1142), (1404, 1624), (1896, 2034)
    PB = {
        '2.0': (PL, 50, 352),
        '6.0': (PL, 400, 806),
        '5.0': (PL, 846, 1062),
        '1.0': (PL, 1096, 1302),
        '3.0': (PR, 128, 452),
        '4.0': (PR, 480, 806),
        '7.0': (PR, 872, 1010),
        '8.0': (PR, 1052, 1190),
    }
    for pid, ((x0, x1), y0, y1) in PB.items():
        c.process(x0, y0, x1, y1, pid, PROCESS[pid])

    drawn = []

    def link(pid, target, direction, y, edge, below=False):
        """處理程序與左右兩側之間的水平資料流；edge 為對方靠近處理程序那一側的 x"""
        (x0, x1), top, bottom = PB[pid]
        assert top <= y <= bottom, (pid, target, y)
        near = x0 if edge < x0 else x1
        a, b = (edge, near) if direction == 'in' else (near, edge)
        c.arrow(a, y, b, y, flow_label(pid, target, direction), below)
        drawn.append((pid, target, direction))

    # 外部實體；重複畫出的每一個都加斜線
    shadow = 6
    c.entity(EL[0], 50, EL[1], 1172, '學\n生', dup=True)
    c.entity(EL[0], 1202, EL[1], 1302, '課程\n管理者', dup=True)
    c.entity(ER[0], 128, ER[1], 342, '學生', dup=True)
    c.entity(ER[0], 376, ER[1], 560, ENTITY['E5'])
    c.entity(ER[0], 594, ER[1], 806, '學生', dup=True)
    c.entity(ER[0], 872, ER[1], 1190, '課程\n管理者', dup=True)
    l_edge, r_edge = EL[1] + shadow, ER[0]
    for pid, y in (('2.0', 192), ('6.0', 594), ('5.0', 946), ('1.0', 1118)):
        link(pid, 'E1', 'in', y, l_edge)
        link(pid, 'E1', 'out', y + 34, l_edge)
    link('1.0', 'E2', 'in', 1234, l_edge)
    link('1.0', 'E2', 'out', 1268, l_edge)
    for pid, ent, y in (('3.0', 'E1', 218), ('4.0', 'E1', 684), ('7.0', 'E2', 934), ('8.0', 'E2', 1112)):
        link(pid, ent, 'in', y, r_edge)
        link(pid, ent, 'out', y + 34, r_edge)
    link('3.0', 'E5', 'out', 402, r_edge)
    link('3.0', 'E5', 'in', 436, r_edge)
    link('4.0', 'E5', 'in', 504, r_edge)
    link('4.0', 'E5', 'out', 538, r_edge)

    # 中間欄：資料儲存與只和左側處理程序往來的外部系統
    sl, sr = SX

    def store(sid, y, h=46):
        return c.store(sl, y - h / 2, sr, y + h / 2, sid, STORE[sid], dup=sid in ('D2', 'D3', 'D6'))

    store('D5', 86)
    link('2.0', 'D5', 'in', 74, sl)
    link('2.0', 'D5', 'out', 98, sl, below=True)
    store('D6', 168)
    link('2.0', 'D6', 'in', 168, sl)
    link('3.0', 'D6', 'in', 168, sr)
    store('D2', 240)
    link('2.0', 'D2', 'in', 240, sl)
    link('3.0', 'D2', 'in', 240, sr)
    store('D3', 318)
    link('2.0', 'D3', 'in', 318, sl)
    link('3.0', 'D3', 'in', 306, sr)
    link('3.0', 'D3', 'out', 330, sr, below=True)
    # 同一列：左半 e-Portfolio（只和 6.0 往來）、右半 D4（只和 3.0、4.0 往來）
    mid = (sl + sr) / 2
    c.entity(sl, 420, mid - 12, 520, 'e-Portfolio\n學習歷程\n系統', fs=19)
    link('6.0', 'E4', 'out', 456, sl)
    link('6.0', 'E4', 'in', 484, sl, below=True)
    c.store(mid + 4, 408, sr, 540, 'D4', '候補與\n通知紀錄', idw=40, fs=19)
    link('3.0', 'D4', 'out', 434, sr)
    link('4.0', 'D4', 'in', 496, sr)
    link('4.0', 'D4', 'out', 520, sr, below=True)
    store('D3', 604)
    link('6.0', 'D3', 'in', 604, sl)
    link('4.0', 'D3', 'in', 592, sr)
    link('4.0', 'D3', 'out', 616, sr, below=True)
    store('D2', 684)
    link('6.0', 'D2', 'in', 684, sl)
    link('4.0', 'D2', 'in', 684, sr)
    store('D6', 762)
    link('6.0', 'D6', 'in', 750, sl)
    link('6.0', 'D6', 'out', 774, sl, below=True)
    link('4.0', 'D6', 'in', 762, sr)
    store('D3', 872)
    link('5.0', 'D3', 'in', 872, sl)
    store('D2', 946)
    link('5.0', 'D2', 'in', 946, sl)
    link('7.0', 'D2', 'in', 934, sr)
    link('7.0', 'D2', 'out', 958, sr, below=True)
    c.entity(sl, 1000, sr, 1060, ENTITY['E6'].replace('\n', ' '), fs=22)
    link('5.0', 'E6', 'out', 1018, sl)
    link('5.0', 'E6', 'in', 1042, sl, below=True)
    store('D1', 1124)
    link('1.0', 'D1', 'in', 1112, sl)
    link('1.0', 'D1', 'out', 1136, sl, below=True)
    link('8.0', 'D1', 'in', 1112, sr)
    link('8.0', 'D1', 'out', 1136, sr, below=True)
    c.entity(sl, 1210, sr, 1270, ENTITY['E3'].replace('\n', ' '), fs=22)
    link('1.0', 'E3', 'out', 1228, sl)
    link('1.0', 'E3', 'in', 1252, sl, below=True)

    # 每一條資料流剛好畫一次
    want = sorted((p, t, d) for p, t, d, _ in FLOWS)
    assert sorted(drawn) == want, set(want) ^ set(drawn)
    legend(c, 1180, 1216)
    return c


def legend(c, x, y):
    c.shapes.append(
        f'<rect x="{x}" y="{y}" width="854" height="92" fill="#fafafa" stroke="#999" stroke-dasharray="4 3"/>'
        + c.text(x + 14, y + 20, '圖例（Gane & Sarson 符號）', 15, 700, 'start')
    )

    def t(tx, ty, s):
        return c.shapes.append(c.text(tx, ty, s, 13.5, 400, 'start'))

    c.entity(x + 16, y + 42, x + 86, y + 76, '外部實體', dup=True, fs=13.5)
    t(x + 102, y + 52, '系統範圍外的人或系統')
    t(x + 102, y + 71, '斜線：重複畫出')
    c.process(x + 250, y + 34, x + 330, y + 80, '2.0', '處理程序', band=17, fs=13.5)
    t(x + 342, y + 52, '上格為編號')
    t(x + 342, y + 71, '下格為動詞片語')
    c.store(x + 452, y + 42, x + 552, y + 74, 'D1', '資料儲存', dup=True, idw=32, fs=13.5)
    t(x + 562, y + 52, '左格為編號')
    t(x + 562, y + 71, '多一條直線：重複畫出')
    c.shapes.append(f'<path d="M{x+716},{y+50} H{x+836}" stroke="{INK}" stroke-width="1.5" marker-end="url(#arr)"/>')
    t(x + 716, y + 71, '資料流（箭頭為流向）')


def context():
    """環境圖：只取 FLOWS 中和外部實體往來的資料流，所以一定和 0 階圖平衡"""
    flows = defaultdict(list)
    for p, t, d, n in FLOWS:
        if t in ENTITY:
            flows[t].append((d, n))
    W, L, P0, P1, R = 1560, (24, 194), 530, 1010, (1348, 1534)
    step = 37
    c = Canvas(W, 800)
    top, bottom = 24, 772
    for ents, x_edge in ((('E1', 'E2'), 'l'), (('E3', 'E4', 'E5', 'E6'), 'r')):
        rows = [len(flows[e]) for e in ents]
        pad, gap = 22, 0
        s = step if x_edge == 'l' else 52
        heights = [n * s + (pad if x_edge == 'l' else 14) for n in rows]
        gap = (bottom - top - sum(heights)) / (len(ents) - 1)
        y = top
        for e, n, h in zip(ents, rows, heights):
            x0, x1 = L if x_edge == 'l' else R
            c.entity(x0, y, x1, y + h, ENTITY[e])
            first = y + h / 2 - (n - 1) * s / 2 + 5
            # 流入在上、流出在下，看得出一組請求與回應
            for i, (d, name) in enumerate(sorted(flows[e], key=lambda f: f[0] != 'in') if x_edge == 'l' else flows[e]):
                yy = first + i * s
                a, b = (x1 + 6, P0) if x_edge == 'l' else (x0, P1)
                if d == 'out':
                    a, b = b, a
                c.arrow(a, yy, b, yy, name, fs=20)
            y += h + gap
    c.process(P0, top, P1, bottom, '0', '北護課程通\n（課程查詢與選課輔助系統）', band=44, fs=30)
    return c


def check():
    """DFD 規則：程序有進有出、儲存有寫有讀、外部實體不直接碰資料儲存、名稱不重複"""
    for p in PROCESS:
        dirs = {d for q, _, d, _ in FLOWS if q == p}
        assert dirs == {'in', 'out'}, p
    for s in STORE:
        dirs = {d for _, t, d, _ in FLOWS if t == s}
        assert dirs == {'in', 'out'}, s
    ext = [n for _, t, _, n in FLOWS if t in ENTITY]
    assert len(ext) == len(set(ext)), [n for n in ext if ext.count(n) > 1]
    print(
        f'{len(PROCESS)} 個處理程序、{len(STORE)} 個資料儲存、{len(ENTITY)} 個外部實體、{len(FLOWS)} 條資料流（對外 {len(ext)} 條），規則檢查通過'
    )


if __name__ == '__main__':
    check()
    (OUT / 'DFD_0階圖.svg').write_text(level0().svg(), encoding='utf-8')
    (OUT / 'DFD_環境圖.svg').write_text(context().svg(), encoding='utf-8')
