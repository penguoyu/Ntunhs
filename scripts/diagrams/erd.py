"""產生 ERD（Crow's Foot 鴨掌符號）與資料字典。

用法：python3 scripts/diagrams/erd.py
圖和資料字典都由 E（實體）、R（關係）產生；check() 會檢查外鍵、型態、可空值是否和關係一致。
"""

import html
from pathlib import Path

OUT = Path(__file__).resolve().parents[2] / "docs" / "系統分析"

FONT = "'Noto Sans CJK TC','Noto Sans TC',sans-serif"
INK, NAVY = '#1a1a1a', '#123F6B'

# 實體：代號: (中文名, 英文表名, 說明, [(鍵, 欄位, 型態, 說明)])；鍵：PK 主鍵、FK 外鍵、U 唯一；型態後的 ? 表示可以是空值
E = {
    'RULE': (
        '畢業門檻',
        'graduation_rule',
        '各系各入學年度的應修學分，由 e-Portfolio 同步',
        [
            ('PK,FK', 'dept_code', 'CHAR(4)', '系所代碼'),
            ('PK', 'entry_year', 'SMALLINT', '適用的入學學年度，如 113'),
            ('PK', 'category', 'ENUM', '共同必修／專業必修／專業選修／通識'),
            ('', 'required_credits', 'TINYINT', '應修學分'),
        ],
    ),
    'SEARCH': (
        '搜尋紀錄',
        'search_history',
        '最近搜尋，每人保留 5 筆',
        [
            ('PK', 'search_id', 'INT', '流水號'),
            ('FK', 'user_id', 'VARCHAR(20)', '使用者'),
            ('', 'keyword', 'NVARCHAR(50)', '關鍵字'),
            ('', 'filters', 'JSON', '篩選條件'),
            ('', 'searched_at', 'DATETIME', '搜尋時間'),
        ],
    ),
    'NOTE': (
        '通知',
        'notification',
        '分發、遞補與系統通知，每人保留 20 則',
        [
            ('PK', 'notification_id', 'INT', '流水號'),
            ('FK', 'user_id', 'VARCHAR(20)', '使用者'),
            ('', 'kind', 'ENUM', 'success／info／warning'),
            ('', 'title', 'NVARCHAR(50)', '標題'),
            ('', 'content', 'NVARCHAR(200)', '內容'),
            ('', 'created_at', 'DATETIME', '通知時間'),
            ('', 'is_read', 'BOOLEAN', '是否已讀'),
        ],
    ),
    'PASSED': (
        '已修課程',
        'passed_course',
        '歷年修課紀錄，由 e-Portfolio 同步，用於先修檢核與畢業審查',
        [
            ('PK,FK', 'student_id', 'VARCHAR(10)', '學號'),
            ('PK', 'course_code', 'VARCHAR(10)', '課號'),
            ('PK', 'semester', 'CHAR(4)', '修課學期，如 1141'),
            ('', 'course_name', 'NVARCHAR(60)', '課名'),
            ('', 'category', 'ENUM', '認列的學分類別'),
            ('', 'credits', 'TINYINT', '學分'),
            ('', 'score', 'TINYINT', '成績'),
        ],
    ),
    'DEPT': (
        '系所／單位',
        'department',
        '系所、通識教育中心與行政單位',
        [
            ('PK', 'dept_code', 'CHAR(4)', '系所代碼'),
            ('', 'name', 'NVARCHAR(30)', '名稱'),
            ('', 'college', 'NVARCHAR(30)?', '所屬學院，行政單位為空值'),
        ],
    ),
    'USER': (
        '使用者',
        'user',
        '學生與課程管理者共用的登入帳號',
        [
            ('PK', 'user_id', 'VARCHAR(20)', '帳號（學生為學號）'),
            ('FK', 'dept_code', 'CHAR(4)', '所屬系所／單位'),
            ('', 'name', 'NVARCHAR(30)', '姓名'),
            ('U', 'email', 'VARCHAR(80)', '電子郵件，不可重複'),
            ('', 'phone', 'VARCHAR(20)?', '聯絡電話'),
            ('', 'role', 'ENUM', 'student／admin'),
            ('', 'status', 'ENUM', 'active／suspended'),
            ('', 'password_hash', 'VARCHAR(200)?', 'PBKDF2 加鹽雜湊，只用 SSO 登入的帳號為空值'),
            ('', 'last_login', 'DATETIME?', '最後登入時間'),
            ('', 'created_at', 'DATETIME', '建立時間'),
        ],
    ),
    'STUDENT': (
        '學生',
        'student',
        '學籍資料',
        [
            ('PK', 'student_id', 'VARCHAR(10)', '學號'),
            ('FK,U', 'user_id', 'VARCHAR(20)', '登入帳號，一個帳號至多一筆學籍'),
            ('', 'entry_year', 'SMALLINT', '入學學年度，決定適用的畢業門檻'),
            ('', 'grade', 'TINYINT', '年級'),
            ('', 'class_group', 'NVARCHAR(10)', '班級'),
            ('', 'credit_program', 'NVARCHAR(30)?', '修讀的學程，沒有申請為空值'),
        ],
    ),
    'FAV': (
        '收藏',
        'favorite',
        '學生收藏的課程（學生與課程的關聯實體）',
        [
            ('PK,FK', 'student_id', 'VARCHAR(10)', '學號'),
            ('PK,FK', 'course_id', 'VARCHAR(16)', '課程'),
            ('', 'created_at', 'DATETIME', '收藏時間'),
        ],
    ),
    'ITEM': (
        '志願項目',
        'plan_item',
        '課表裡的每一門課（預選課表與課程的關聯實體）',
        [
            ('PK,FK', 'plan_id', 'INT', '預選課表'),
            ('PK,FK', 'course_id', 'VARCHAR(16)', '課程'),
            ('', 'priority', 'TINYINT', '志願序'),
            ('', 'result', 'ENUM', '待分發／中選／未中選'),
        ],
    ),
    'PLAN': (
        '預選課表',
        'schedule_plan',
        '每位學生每學期每階段一份',
        [
            ('PK', 'plan_id', 'INT', '流水號'),
            ('FK', 'student_id', 'VARCHAR(10)', '學號'),
            ('', 'semester', 'CHAR(4)', '學期，如 1151'),
            ('', 'stage', 'ENUM', '初選登記／加退選'),
            ('', 'submitted_at', 'DATETIME?', '送出登記時間，未送出為空值'),
        ],
    ),
    'WAIT': (
        '候補紀錄',
        'waitlist',
        '額滿課程的候補登記（學生與課程的關聯實體）',
        [
            ('PK', 'waitlist_id', 'INT', '流水號'),
            ('FK', 'student_id', 'VARCHAR(10)', '學號'),
            ('FK', 'course_id', 'VARCHAR(16)', '課程'),
            ('', 'position', 'SMALLINT', '候補順位'),
            ('', 'joined_at', 'DATETIME', '登記時間'),
            ('', 'status', 'ENUM', '候補中／已遞補／已略過／已取消'),
        ],
    ),
    'COURSE': (
        '開課課程',
        'course',
        '每學期一筆，同一門課在不同學期是不同的 course_id',
        [
            ('PK', 'course_id', 'VARCHAR(16)', '開課編號'),
            ('', 'semester', 'CHAR(4)', '學期，如 1151'),
            ('', 'course_code', 'VARCHAR(10)', '課號'),
            ('FK', 'dept_code', 'CHAR(4)', '開課單位'),
            ('', 'name', 'NVARCHAR(60)', '課名'),
            ('', 'credits', 'TINYINT', '學分'),
            ('', 'category', 'ENUM', '修別，如專業必修'),
            ('', 'program', 'NVARCHAR(10)', '學制，如四技'),
            ('', 'grade', 'TINYINT', '開課年級'),
            ('', 'class_name', 'NVARCHAR(20)', '開課班級'),
            ('', 'capacity', 'SMALLINT', '名額上限'),
            ('', 'enrolled', 'SMALLINT', '已選人數'),
            ('', 'is_emi', 'BOOLEAN', '是否全英語授課'),
        ],
    ),
    'PREREQ': (
        '先修條件',
        'prerequisite',
        '同一 group_no 內任一科及格即可，不同組要全部符合',
        [
            ('PK,FK', 'course_id', 'VARCHAR(16)', '課程'),
            ('PK', 'group_no', 'TINYINT', '條件組別'),
            ('PK', 'required_name', 'NVARCHAR(60)', '先修科目名稱'),
        ],
    ),
    'BLDG': (
        '大樓',
        'building',
        '校園大樓與地圖座標，由校園 GIS 提供',
        [
            ('PK', 'building_code', 'CHAR(1)', '大樓代碼，如 G'),
            ('', 'name', 'NVARCHAR(20)', '名稱，如教學大樓'),
            ('', 'campus', 'NVARCHAR(10)', '校本部／城區部'),
            ('', 'map_x', 'DECIMAL(6,1)?', '地圖 X 座標'),
            ('', 'map_y', 'DECIMAL(6,1)?', '地圖 Y 座標'),
        ],
    ),
    'TEACHER': (
        '教師',
        'teacher',
        '授課教師',
        [
            ('PK', 'teacher_id', 'VARCHAR(10)', '教師編號'),
            ('FK', 'dept_code', 'CHAR(4)', '所屬系所／單位'),
            ('', 'name', 'NVARCHAR(30)', '姓名'),
            ('', 'title', 'NVARCHAR(20)?', '職稱'),
        ],
    ),
    'CT': (
        '授課',
        'course_teacher',
        '課程與教師的關聯實體，一門課可由多位教師合授',
        [
            ('PK,FK', 'course_id', 'VARCHAR(16)', '課程'),
            ('PK,FK', 'teacher_id', 'VARCHAR(10)', '教師'),
            ('', 'is_lead', 'BOOLEAN', '是否為主開課教師'),
        ],
    ),
    'SLOT': (
        '上課時段',
        'course_slot',
        '一門課一週可有多個時段；同一時段用兩間教室時記兩筆',
        [
            ('PK', 'slot_id', 'INT', '流水號'),
            ('FK', 'course_id', 'VARCHAR(16)', '課程'),
            ('FK', 'room_code', 'VARCHAR(8)?', '教室，未排教室為空值'),
            ('', 'weekday', 'TINYINT', '星期 1～7'),
            ('', 'start_period', 'TINYINT', '開始節次'),
            ('', 'end_period', 'TINYINT', '結束節次'),
        ],
    ),
    'ROOM': (
        '教室',
        'room',
        '教室代碼與樓層',
        [
            ('PK', 'room_code', 'VARCHAR(8)', '教室代碼，如 G303'),
            ('FK', 'building_code', 'CHAR(1)', '所在大樓'),
            ('', 'floor', 'TINYINT', '樓層，地下一樓記為 0'),
        ],
    ),
}

# 關係：(父, 子, 父端, 子端, 名稱, 外鍵欄位)；one＝恰好一、zone＝零或一、many＝零或多、mone＝一或多
R = [
    ('DEPT', 'RULE', 'one', 'many', '訂定', 'dept_code'),
    ('DEPT', 'USER', 'one', 'many', '隸屬', 'dept_code'),
    ('DEPT', 'COURSE', 'one', 'many', '開設', 'dept_code'),
    ('DEPT', 'TEACHER', 'one', 'many', '聘任', 'dept_code'),
    ('USER', 'SEARCH', 'one', 'many', '留下', 'user_id'),
    ('USER', 'NOTE', 'one', 'many', '收到', 'user_id'),
    ('USER', 'STUDENT', 'one', 'zone', '身分為', 'user_id'),
    ('STUDENT', 'PASSED', 'one', 'many', '修畢', 'student_id'),
    ('STUDENT', 'FAV', 'one', 'many', '收藏', 'student_id'),
    ('STUDENT', 'PLAN', 'one', 'many', '建立', 'student_id'),
    ('STUDENT', 'WAIT', 'one', 'many', '登記', 'student_id'),
    ('PLAN', 'ITEM', 'one', 'many', '包含', 'plan_id'),
    ('COURSE', 'ITEM', 'one', 'many', '被選為', 'course_id'),
    ('COURSE', 'FAV', 'one', 'many', '被收藏', 'course_id'),
    ('COURSE', 'WAIT', 'one', 'many', '排有', 'course_id'),
    ('COURSE', 'PREREQ', 'one', 'many', '要求', 'course_id'),
    ('COURSE', 'CT', 'one', 'mone', '安排', 'course_id'),
    ('TEACHER', 'CT', 'one', 'many', '擔任', 'teacher_id'),
    ('COURSE', 'SLOT', 'one', 'mone', '排定', 'course_id'),
    ('ROOM', 'SLOT', 'zone', 'many', '供用', 'room_code'),
    ('BLDG', 'ROOM', 'one', 'many', '設有', 'building_code'),
]

CW, GAP, RH, HH = 292, 112, 25, 35
COLS = [24 + i * (CW + GAP) for i in range(5)]
POS = {  # 實體: (欄, 上緣 y)
    'RULE': (0, 28),
    'SEARCH': (0, 194),
    'NOTE': (0, 384),
    'PASSED': (0, 624),
    'DEPT': (1, 28),
    'USER': (1, 194),
    'STUDENT': (1, 536),
    'FAV': (2, 138),
    'ITEM': (2, 278),
    'PLAN': (2, 466),
    'WAIT': (2, 650),
    'COURSE': (3, 78),
    'PREREQ': (3, 498),
    'BLDG': (3, 672),
    'TEACHER': (4, 28),
    'CT': (4, 218),
    'SLOT': (4, 368),
    'ROOM': (4, 610),
}


def box(k):
    col, y = POS[k]
    return COLS[col], y, COLS[col] + CW, y + HH + RH * len(E[k][3])


out_lines, out_marks, out_boxes, out_text = [], [], [], []


def text(x, y, s, fs, weight=400, anchor='start', fill=INK, extra=''):
    return f'<text x="{x:.1f}" y="{y + fs * 0.35:.1f}" font-size="{fs}" font-weight="{weight}" text-anchor="{anchor}" fill="{fill}"{extra}>{html.escape(s)}</text>'


def symbol(x, y, dx, dy, kind):
    """在實體邊緣 (x, y) 朝外 (dx, dy) 畫出基數符號"""

    def p(along, across):
        return (x + dx * along + dy * across, y + dy * along + dx * across)

    def seg(a, b):
        return out_marks.append(
            f'<path d="M{a[0]:.1f},{a[1]:.1f} L{b[0]:.1f},{b[1]:.1f}" stroke="{INK}" stroke-width="1.6"/>'
        )

    def bar(d):
        return seg(p(d, -8), p(d, 8))

    def circle(d):
        return out_marks.append(
            f'<circle cx="{p(d, 0)[0]:.1f}" cy="{p(d, 0)[1]:.1f}" r="5.5" fill="#fff" stroke="{INK}" stroke-width="1.6"/>'
        )

    if kind in ('many', 'mone'):
        seg(p(15, 0), p(0, -9))
        seg(p(15, 0), p(0, 9))
        circle(21) if kind == 'many' else bar(20)
    elif kind == 'one':
        bar(8)
        bar(14)
    else:
        bar(8)
        circle(17)


def connect(a, b, pts, label, lx, ly, anchor='middle'):
    rel = next(r for r in R if (r[0], r[1]) == (a, b))
    drawn.add((a, b))
    out_lines.append(
        '<path d="M'
        + ' L'.join(f'{x:.1f},{y:.1f}' for x, y in pts)
        + f'" fill="none" stroke="{INK}" stroke-width="1.5"/>'
    )
    for (x0, y0), (x1, y1), kind in ((pts[0], pts[1], rel[2]), (pts[-1], pts[-2], rel[3])):
        n = abs(x1 - x0) + abs(y1 - y0)
        symbol(x0, y0, (x1 - x0) / n, (y1 - y0) / n, kind)
    assert label == rel[4]
    out_text.append(text(lx, ly, label, 15, 400, anchor))


def straight(a, b, y):
    """左右相鄰兩欄之間的水平線"""
    A, B = box(a), box(b)
    assert max(A[1], B[1]) <= y <= min(A[3], B[3]), (a, b, y)
    x0, x1 = (A[2], B[0]) if A[0] < B[0] else (A[0], B[2])
    connect(a, b, [(x0, y), (x1, y)], next(r[4] for r in R if (r[0], r[1]) == (a, b)), (x0 + x1) / 2, y - 12)


def vertical(a, b, x_off=0):
    """同一欄上下相鄰的垂直線"""
    A, B = box(a), box(b)
    x = (A[0] + A[2]) / 2 + x_off
    y0, y1 = (A[3], B[1]) if A[1] < B[1] else (A[1], B[3])
    connect(a, b, [(x, y0), (x, y1)], next(r[4] for r in R if (r[0], r[1]) == (a, b)), x + 16, (y0 + y1) / 2, 'start')


drawn = set()


def build():
    straight('DEPT', 'RULE', 98)
    vertical('DEPT', 'USER')
    dx = box('DEPT')[2]
    connect('DEPT', 'TEACHER', [(dx, 52), (box('TEACHER')[0], 52)], '聘任', dx + GAP / 2, 40)
    connect('DEPT', 'COURSE', [(dx, 108), (box('COURSE')[0], 108)], '開設', dx + GAP / 2, 96)
    straight('USER', 'SEARCH', 280)
    straight('USER', 'NOTE', 440)
    vertical('USER', 'STUDENT')
    straight('STUDENT', 'PASSED', 680)
    sx, fx = box('STUDENT')[2], box('FAV')[0]
    connect(
        'STUDENT',
        'FAV',
        [(sx, 556), (sx + GAP / 2, 556), (sx + GAP / 2, 196), (fx, 196)],
        '收藏',
        sx + GAP / 2 - 10,
        380,
        'end',
    )
    straight('STUDENT', 'PLAN', 604)
    straight('STUDENT', 'WAIT', 700)
    vertical('PLAN', 'ITEM')
    straight('COURSE', 'FAV', 196)
    straight('COURSE', 'ITEM', 350)
    cx, wx = box('COURSE')[0], box('WAIT')[2]
    connect(
        'COURSE',
        'WAIT',
        [(cx, 412), (cx - GAP / 2, 412), (cx - GAP / 2, 742), (wx, 742)],
        '排有',
        cx - GAP / 2 + 10,
        580,
        'start',
    )
    vertical('COURSE', 'PREREQ')
    straight('COURSE', 'CT', 272)
    vertical('TEACHER', 'CT')
    straight('COURSE', 'SLOT', 412)
    vertical('ROOM', 'SLOT')
    straight('BLDG', 'ROOM', 696)
    assert drawn == {(r[0], r[1]) for r in R}, {(r[0], r[1]) for r in R} ^ drawn

    for k, (zh, en, _, cols) in E.items():
        x0, y0, x1, y1 = box(k)
        g = [
            f'<rect x="{x0}" y="{y0}" width="{CW}" height="{y1-y0}" fill="#fff" stroke="{INK}" stroke-width="1.5"/>',
            f'<rect x="{x0}" y="{y0}" width="{CW}" height="{HH}" fill="{NAVY}" stroke="{INK}" stroke-width="1.5"/>',
            f'<text x="{(x0+x1)/2}" y="{y0+HH/2+6.5}" text-anchor="middle"><tspan font-size="18.5" font-weight="700" fill="#fff">{html.escape(zh)}</tspan>'
            f'<tspan font-size="14.5" fill="#dbe8f5" dx="8">{en}</tspan></text>',
        ]
        for i, (key, name, typ, _) in enumerate(cols):
            y = y0 + HH + RH * i + RH / 2
            shown = key.replace(',U', '').replace('U', '')
            if shown:
                g.append(text(x0 + 8, y, shown, 12.5, 700, fill='#7a4d00'))
            g.append(
                text(
                    x0 + 55,
                    y,
                    name,
                    16,
                    700 if 'PK' in key else 400,
                    extra=' text-decoration="underline"' if 'PK' in key else '',
                )
            )
            g.append(text(x1 - 8, y, typ.rstrip('?'), 13.5, 400, 'end', '#4a4a4a'))
        out_boxes.append(''.join(g))
    # 圖例
    lx, ly = COLS[4], 742
    out_boxes.append(
        f'<rect x="{lx}" y="{ly}" width="{CW}" height="92" fill="#fafafa" stroke="#999" stroke-dasharray="4 3"/>'
    )
    for i, (kind, name) in enumerate((('one', '恰好一'), ('zone', '零或一'), ('mone', '一或多'), ('many', '零或多'))):
        x, y = lx + 14 + (i % 2) * 142, ly + 26 + (i // 2) * 32
        out_boxes.append(f'<path d="M{x},{y-10} V{y+10}" stroke="{INK}" stroke-width="3"/>')
        out_boxes.append(f'<path d="M{x},{y} H{x+46}" stroke="{INK}" stroke-width="1.5"/>')
        symbol(x, y, 1, 0, kind)
        out_boxes.append(text(x + 56, y, name, 15))
    out_boxes.append(text(lx + 14, ly + 80, 'PK 主鍵（加底線）　FK 外鍵', 13))
    W, H = COLS[4] + CW + 24, 858
    return (
        f'<svg xmlns="http://www.w3.org/2000/svg" width="{W}" height="{H}" viewBox="0 0 {W} {H}" font-family="{FONT}">'
        '<rect width="100%" height="100%" fill="#fff"/>'
        + '\n'.join(out_lines + out_boxes + out_marks + out_text)
        + '</svg>'
    )


def check():
    """每條關係的外鍵都存在且型態與父表主鍵相同；每個 FK 欄位都有對應的關係；可空值與「零或一」一致"""
    used = set()
    for parent, child, pe, _, name, fk in R:
        c = next(col for col in E[child][3] if col[1] == fk)
        p = next(col for col in E[parent][3] if col[1] == fk and 'PK' in col[0])
        assert 'FK' in c[0], (parent, child, fk)
        assert c[2].rstrip('?') == p[2], (parent, child, c[2], p[2])
        assert c[2].endswith('?') == (pe == 'zone'), (parent, child, '可空值')
        used.add((child, fk))
    fks = {(k, c[1]) for k, v in E.items() for c in v[3] if 'FK' in c[0]}
    assert fks == used, fks ^ used
    print(f'{len(E)} 個實體、{len(R)} 條關係、{sum(len(v[3]) for v in E.values())} 個欄位，外鍵檢查通過')


STORES = [
    ('D1 使用者帳號', ['USER', 'STUDENT', 'DEPT']),
    ('D2 開課課程', ['COURSE', 'SLOT', 'PREREQ', 'TEACHER', 'CT', 'ROOM', 'BLDG']),
    ('D3 預選課表與志願', ['PLAN', 'ITEM']),
    ('D4 候補與通知紀錄', ['WAIT', 'NOTE']),
    ('D5 搜尋與收藏紀錄', ['SEARCH', 'FAV']),
    ('D6 修課紀錄與畢業門檻', ['PASSED', 'RULE']),
]


def dictionary():
    """資料字典（Markdown）"""
    assert sorted(k for _, ks in STORES for k in ks) == sorted(E)
    kinds = {'one': '1', 'zone': '0..1', 'many': '0..*', 'mone': '1..*'}
    md = [
        '# 資料字典',
        '',
        f'對應 [ERD](ERD.svg) 的 {len(E)} 個實體，依 [DFD 0 階圖](DFD_0階圖.svg) 的資料儲存分組。',
        '圖和這份字典由同一份定義產生，欄位名稱與型態一致。「可空值」欄打勾表示可以沒有資料。',
        '',
    ]
    for store, ks in STORES:
        md += [f'## {store}', '']
        for k in ks:
            zh, en, desc, cols = E[k]
            md += [
                f'### {zh} `{en}`',
                '',
                desc + '。',
                '',
                '| 欄位 | 型態 | 鍵 | 可空值 | 說明 |',
                '|---|---|---|---|---|',
            ]
            for key, name, typ, note in cols:
                key = key.replace('U', '唯一').replace(',', '、')
                md.append(f'| `{name}` | {typ.rstrip("?")} | {key} | {"✓" if typ.endswith("?") else ""} | {note} |')
            md.append('')
    md += ['## 關係一覽', '', '| 父實體 | 基數 | 關係 | 基數 | 子實體 | 外鍵 |', '|---|---|---|---|---|---|']
    md += [
        f'| {E[a][0]} | {kinds[ea]} | {name} | {kinds[eb]} | {E[b][0]} | `{E[b][1]}.{fk}` |'
        for a, b, ea, eb, name, fk in R
    ]
    return '\n'.join(md) + '\n'


if __name__ == '__main__':
    check()
    (OUT / 'ERD.svg').write_text(build(), encoding='utf-8')
    (OUT / '資料字典.md').write_text(dictionary(), encoding='utf-8')
