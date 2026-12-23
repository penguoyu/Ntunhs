"""產生系統架構圖。

用法：python3 scripts/diagrams/architecture.py
API 的數量直接從 docs/api/openapi.yaml 計算。
"""

import html
import re
from pathlib import Path

DOCS = Path(__file__).resolve().parents[2] / "docs"

FONT = "'Noto Sans CJK TC','Noto Sans TC',sans-serif"
INK, NAVY, TEAL, GREY = '#1a1a1a', '#123F6B', '#0B6B5D', '#4F6B87'
N_API = len(
    re.findall(
        r'^    (?:get|post|put|patch|delete):$', (DOCS / 'api' / 'openapi.yaml').read_text(encoding='utf-8'), re.M
    )
)
o = []


def text(x, y, s, fs=15, weight=400, anchor='middle', fill=INK):
    rows = s.split('\n')
    for i, t in enumerate(rows):
        o.append(
            f'<text x="{x}" y="{y + (i - (len(rows) - 1) / 2) * fs * 1.32 + fs * 0.35:.1f}" font-size="{fs}" font-weight="{weight}" text-anchor="{anchor}" fill="{fill}">{html.escape(t)}</text>'
        )


def rect(x, y, w, h, fill='#fff', stroke=INK, dash=False, rx=8, sw=1.5):
    o.append(
        f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="{rx}" fill="{fill}" stroke="{stroke}" stroke-width="{sw}"'
        + (' stroke-dasharray="7 5"' if dash else '')
        + '/>'
    )


def arrow(pts, dash=False, both=False, color=INK):
    o.append(
        f'<path d="M{" L".join(f"{x},{y}" for x, y in pts)}" fill="none" stroke="{color}" stroke-width="1.7"'
        + (' stroke-dasharray="6 4"' if dash else '')
        + (' marker-start="url(#a)"' if both else '')
        + ' marker-end="url(#a)"/>'
    )


def chip(x, y, w, h, title, sub, fill, dash=False):
    rect(x, y, w, h, fill=fill, stroke=GREY if dash else 'none', dash=dash, rx=6, sw=1.3)
    text(x + w / 2, y + h / 2 - 12, title, 17, 700)
    text(x + w / 2, y + h / 2 + 13, sub, 14, fill='#2b2b2b')


W, H = 1500, 928
# 使用者
rect(20, 210, 130, 190, fill='#e8eef5')
text(85, 246, '使用者', 19, 700)
text(85, 305, '學生\n課程管理者', 17)
text(85, 366, '電腦或手機的\n瀏覽器', 14, fill='#333')

# 前端
SX, SW = 200, 740
rect(SX, 20, SW, 612, fill='#f7f9fc', stroke=NAVY, sw=2.2)
text(SX + SW / 2, 44, '北護課程通：單頁式網頁應用（React 19、TypeScript、Vite、響應式）', 18, 700, fill=NAVY)
LAYERS = [
    (
        '介面層',
        'src/App.tsx、src/components',
        66,
        '#e3edf7',
        [
            ('選課工作區', '搜尋・篩選・週課表'),
            ('自動排課', '三種不衝堂方案'),
            ('課程詳情', '歷年開課・每週進度'),
            ('畢業審查', '學分缺額'),
            ('教室地圖', '趕課步行路線'),
            ('候補與通知', '額滿登記・遞補結果'),
            ('登入與帳號', 'SSO・密碼・分享課表'),
            ('管理後台', '開課・匯入・帳號・監控'),
        ],
    ),
    (
        '邏輯層',
        'src/lib（不依賴 React，可單元測試）',
        276,
        '#e3edf7',
        [
            ('schedule.ts', '衝堂・先修・分發'),
            ('autoSchedule.ts', '自動排課'),
            ('courseSearch.ts', '關鍵字搜尋'),
            ('audit.ts', '畢業審查'),
            ('campus.ts', '教室與路線'),
            ('waitlist.ts', '候補遞補'),
            ('mockOAuth.ts', 'OAuth・PKCE・JWT'),
            ('courseImport.ts', '匯入檢查'),
        ],
    ),
    (
        '資料層',
        'src/data、src/lib/storage.ts',
        486,
        '#e0f0ec',
        [
            ('115-1 開課', '771 門（JSON）'),
            ('110～114 歷年', '開課紀錄（JSON）'),
            ('學籍與門檻', '示範學生・學程'),
            ('localStorage', '帳號・課表・候補・搜尋'),
        ],
    ),
]
for name, path, y, fill, items in LAYERS:
    rows = (len(items) + 3) // 4
    h = 38 + rows * 72 + 8
    rect(SX + 14, y, SW - 28, h, stroke='#8ba3bc')
    text(SX + 30, y + 20, name, 17, 700, 'start', NAVY)
    text(SX + 92, y + 20, path, 14, 400, 'start', GREY)
    for i, (t, s) in enumerate(items):
        chip(SX + 26 + (i % 4) * 173, y + 38 + (i // 4) * 72, 166, 64, t, s, fill)
mid = SX + SW / 2
for y0, y1, label in ((256, 276, '呼叫'), (466, 486, '讀寫')):
    arrow([(mid, y0), (mid, y1)])
    text(mid + 12, (y0 + y1) / 2, label, 13.5, anchor='start', fill='#333')
arrow([(150, 305), (SX, 305)], both=True)
text(175, 290, 'HTTPS', 13, fill='#333')

# 後端（規劃）
BX, BW = 990, 210
rect(BX, 20, BW, 528, stroke=GREY, dash=True, sw=1.8)
text(BX + BW / 2, 46, '後端（規劃）', 18, 700, fill=GREY)
for i, (t, s) in enumerate(
    [
        ('REST API', f'{N_API} 支・JWT 驗證'),
        ('SSE 推播', '名額・候補順位'),
        ('Redis 快取', '熱門課程・剩餘名額'),
        ('關聯式資料庫', 'ERD 18 個實體'),
    ]
):
    chip(BX + 16, 74 + i * 92, BW - 32, 74, t, s, '#fff', dash=True)
text(BX + BW / 2, 494, '原型沒有後端，\n由邏輯層在瀏覽器\n直接執行', 14, fill='#444')
arrow([(SX + SW, 300), (BX, 300)], dash=True, both=True)

# 外部系統
EX, EW = 1250, 230
EXT = [
    ('校園 SSO', 'OAuth 2.0 登入', '原型：模擬授權伺服器'),
    ('e-Portfolio', '修課紀錄・畢業門檻', '原型：示範資料'),
    ('校方選課系統', '名額・志願分發', '原型：模擬抽籤分發'),
    ('校園 GIS', '教室座標・步道', '原型：依校本部地圖自製'),
]
for i, (t, s, p) in enumerate(EXT):
    y = 20 + i * 134
    rect(EX, y, EW, 126, fill='#e8eef5')
    text(EX + EW / 2, y + 28, t, 18, 700)
    text(EX + EW / 2, y + 62, s, 15)
    text(EX + EW / 2, y + 94, p, 14, fill=TEAL)
    arrow([(BX + BW, y + 63), (EX, y + 63)], dash=True, both=True)
rect(EX, 566, EW, 66, fill='#e8eef5')
text(EX + EW / 2, 586, 'Google 地圖', 17, 700)
text(EX + EW / 2, 611, '城區部導航（開新分頁）', 14)
arrow([(SX + SW, 599), (EX, 599)])
text((SX + SW + EX) / 2, 585, '外部連結', 13.5, fill='#333')

# 檢測與部署
CY = 672
rect(SX, CY, W - 20 - SX, 176, stroke=TEAL, sw=2)
text(SX + 16, CY + 22, '持續整合與部署（GitHub Actions）', 17, 700, 'start', TEAL)
cy, ch = CY + 62, 92
chip(SX + 16, cy, 146, ch, 'GitHub 儲存庫', 'main 分支', '#e0f0ec')
gx, gw = SX + 206, 640
rect(gx, cy - 14, gw, ch + 28, fill='none', stroke=TEAL, dash=True)
for i, (t, s) in enumerate(
    [
        ('品質檢查', '型別・lint・單元測試'),
        ('原始碼與套件掃描', 'CodeQL・Semgrep\nnpm audit・gitleaks'),
        ('網站掃描', 'OWASP ZAP\n掃描 localhost'),
    ]
):
    x = gx + 12 + i * 208
    rect(x, cy, 200, ch, fill='#e0f0ec', stroke='none', rx=6)
    two = '\n' in s
    text(x + 100, cy + (22 if two else 32), t, 17, 700)
    text(x + 100, cy + (60 if two else 60), s, 14, fill='#2b2b2b')
chip(gx + gw + 44, cy, 160, ch, '全部通過才部署', '有中風險以上就停', '#e0f0ec')
px = gx + gw + 44 + 160 + 44
chip(px, cy, W - 20 - 16 - px, ch, 'GitHub Pages', 'HTTPS 靜態網站', '#e0f0ec')
for x0, x1 in ((SX + 162, gx), (gx + gw, gx + gw + 44), (px - 44, px)):
    arrow([(x0, cy + ch / 2), (x1, cy + ch / 2)])
end = px + 60
arrow([(end, cy + ch), (end, 880), (85, 880), (85, 400)], color=TEAL)
text((85 + end) / 2, 898, '使用者開啟 penguoyu.github.io/Ntunhs', 15, fill=TEAL)

# 圖例
lx = SX + 850
for x, dash, label in ((lx, False, '已實作'), (lx + 120, True, '規劃中，原型以模擬代替')):
    o.append(
        f'<line x1="{x}" y1="652" x2="{x+42}" y2="652" stroke="{INK}" stroke-width="1.7"'
        + (' stroke-dasharray="6 4"' if dash else '')
        + '/>'
    )
    text(x + 50, 652, label, 14, anchor='start')

svg = (
    f'<svg xmlns="http://www.w3.org/2000/svg" width="{W}" height="{H-12}" viewBox="0 0 {W} {H-12}" font-family="{FONT}">'
    f'<defs><marker id="a" viewBox="0 0 10 10" refX="9.5" refY="5" markerWidth="8" markerHeight="8" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" fill="{INK}"/></marker></defs>'
    '<rect width="100%" height="100%" fill="#fff"/>' + '\n'.join(o) + '</svg>'
)
(DOCS / '系統分析' / '系統架構圖.svg').write_text(svg, encoding='utf-8')
print(f'API {N_API} 支')
