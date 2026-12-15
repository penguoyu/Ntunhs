"""
把 Material Symbols 圖示字型縮成「只含網站用到的圖示」。

原本的字型檔（node_modules/material-symbols/material-symbols-outlined.woff2）有 4MB、
包含三千多個圖示與可變粗細，網路慢時要好幾秒才下載完，期間圖示會顯示成英文字
（例如 admin_panel_settings）。這個腳本會：

1. 掃描 src/ 內所有字串，找出字型裡存在的圖示名稱；
2. 把可變字型固定成網站使用的樣式（FILL 0、wght 400、GRAD 0、opsz 24）；
3. 只保留這些圖示，輸出 src/assets/fonts/material-symbols-subset.woff2。

新增或更換圖示後重新執行：
    pip install fonttools brotli
    python scripts/subset_icons.py
"""
import re
import sys
from pathlib import Path

from fontTools.ttLib import TTFont
from fontTools.varLib import instancer
from fontTools import subset

ROOT = Path(__file__).resolve().parent.parent
SRC_FONT = ROOT / 'node_modules' / 'material-symbols' / 'material-symbols-outlined.woff2'
OUT_FONT = ROOT / 'src' / 'assets' / 'fonts' / 'material-symbols-subset.woff2'


def ligature_map(font: TTFont) -> dict[str, str]:
    """圖示名稱（例如 dark_mode）→ 字型中的 glyph 名稱"""
    cmap = font.getBestCmap()
    glyph_to_char = {g: chr(c) for c, g in cmap.items()}
    result: dict[str, str] = {}
    for lookup in font['GSUB'].table.LookupList.Lookup:
        for st in lookup.SubTable:
            if st.LookupType == 7:  # Extension
                st = st.ExtSubTable
            if getattr(st, 'LookupType', None) != 4:
                continue
            for first, ligs in st.ligatures.items():
                for lig in ligs:
                    chars = [glyph_to_char.get(g) for g in [first, *lig.Component]]
                    if None in chars:
                        continue
                    result[''.join(chars)] = lig.LigGlyph
    return result


def used_tokens() -> set[str]:
    tokens: set[str] = set()
    for path in (ROOT / 'src').rglob('*'):
        if path.suffix in {'.ts', '.tsx', '.css', '.json'} and 'generated' not in path.parts:
            tokens.update(re.findall(r'[a-z0-9_]{2,}', path.read_text(encoding='utf-8')))
    return tokens


def main() -> int:
    if not SRC_FONT.exists():
        print('找不到字型，請先執行 npm ci --legacy-peer-deps', file=sys.stderr)
        return 1
    font = TTFont(SRC_FONT)
    ligs = ligature_map(font)
    names = sorted(t for t in used_tokens() if t in ligs)
    print(f'字型共有 {len(ligs)} 個圖示，網站用到 {len(names)} 個')

    font = instancer.instantiateVariableFont(font, {'FILL': 0, 'wght': 400, 'GRAD': 0, 'opsz': 24})

    options = subset.Options()
    options.flavor = 'woff2'
    options.layout_features = ['liga', 'rlig', 'calt', 'ccmp']
    options.layout_closure = False
    options.notdef_outline = True
    options.name_IDs = ['*']
    sub = subset.Subsetter(options)
    # 保留組成圖示名稱需要的字元，加上每個圖示本身的 glyph
    chars = sorted({c for n in names for c in n})
    sub.populate(text=''.join(chars), glyphs=[ligs[n] for n in names])
    sub.subset(font)

    OUT_FONT.parent.mkdir(parents=True, exist_ok=True)
    font.flavor = 'woff2'
    font.save(OUT_FONT)
    print(f'已輸出 {OUT_FONT.relative_to(ROOT)}（{OUT_FONT.stat().st_size / 1024:.1f} KB）')
    return 0


if __name__ == '__main__':
    raise SystemExit(main())
