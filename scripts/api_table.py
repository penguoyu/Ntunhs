"""依 docs/api/openapi.yaml 更新 API規格書.md 的端點表與數量，讓兩份文件保持一致。

用法：pip install pyyaml && python3 scripts/api_table.py
"""

import re
from pathlib import Path

import yaml

API = Path(__file__).resolve().parents[1] / 'docs' / 'api'
METHODS = ('get', 'post', 'put', 'patch', 'delete')
BEGIN = '<!-- 端點表開始：由 scripts/api_table.py 產生，請修改 openapi.yaml 後重新執行 -->'
END = '<!-- 端點表結束 -->'


def program(op):
    """把 x-prototype 縮短成檔名與函式名稱"""
    if op.get('x-status') == 'planned':
        return '規劃，原型尚未實作'
    text = re.sub(r'（[^）]*）', '', op['x-prototype'])
    text = re.sub(r'src/(components|lib|data)/|src/', '', text)
    return '、'.join(f'`{part}`' for part in text.split('、'))


def main():
    spec = yaml.safe_load((API / 'openapi.yaml').read_text(encoding='utf-8'))
    order = [tag['name'] for tag in spec['tags']]
    ops = [(path, method, item[method]) for path, item in spec['paths'].items() for method in METHODS if method in item]
    ops.sort(key=lambda row: order.index(row[2]['tags'][0]))
    planned = sum(op.get('x-status') == 'planned' for *_, op in ops)

    table = ['| 分類 | 方法 | 路徑 | 用途 | 需求 | 原型程式 |', '|---|---|---|---|---|---|']
    for path, method, op in ops:
        needs = '、'.join(op['x-requirement']).replace('FR-ADM', 'ADM')
        table.append(f"| {op['tags'][0]} | {method.upper()} | `{path}` | {op['summary']} | {needs} | {program(op)} |")

    doc = API / 'API規格書.md'
    text = doc.read_text(encoding='utf-8')
    text = re.sub(f'{re.escape(BEGIN)}.*?{re.escape(END)}', lambda _: '\n'.join([BEGIN, '', *table, '', END]), text, flags=re.S)
    size = f"{len(spec['paths'])} 個路徑、{len(ops)} 支 API（{len(ops) - planned} 支的邏輯已在原型實作，{planned} 支為規劃）"
    text = re.sub(r'(?<=\| 規模 \| ).*?(?= \|)', size, text)
    doc.write_text(text, encoding='utf-8')
    print(size)


if __name__ == '__main__':
    main()
