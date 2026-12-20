"""Validate the static Storybook preview and its size budgets after each build."""
import gzip
import json
from pathlib import Path
import re

SITE = Path('test-results/storybook/site')
# Decimal bytes, minified and compressed. Only these hashed tooling chunks get exceptions.
TOOLS = {
    'axe': (690_000, 196_000),
    'DocsRenderer': (720_000, 230_000),
    'iframe': (1_200_000, 350_000),
}
DEFAULT = (500_000, 180_000)
TOTAL = (3_050_000, 925_000)
MODULES = {'/src/ui.tsx', '/src/Workspace.stories.tsx',
           '/@storybook/addon-docs/', '/@storybook/addon-a11y/'}


def check_size(name, raw, compressed, limits):
    if raw > limits[0] or compressed > limits[1]:
        raise ValueError(f'{name} exceeds budget: {raw}/{limits[0]} bytes, '
                         f'{compressed}/{limits[1]} gzip bytes')


def budget(entries):
    rows = []
    exceptions = set()
    for path, raw, compressed in entries:
        match = re.fullmatch(r'assets/(axe|DocsRenderer|iframe)-[A-Za-z0-9_-]+\.js', path)
        limits = DEFAULT
        if match and raw > DEFAULT[0]:
            key = match[1]
            if key in exceptions:
                raise ValueError(f'Multiple oversized {key} chunks')
            exceptions.add(key)
            limits = TOOLS[key]
        check_size(path, raw, compressed, limits)
        rows.append(dict(file=path, bytes=raw, gzip=compressed, limits=limits))
    if not rows:
        raise ValueError('Missing preview JavaScript')
    raw = sum(row['bytes'] for row in rows)
    compressed = sum(row['gzip'] for row in rows)
    check_size('Combined preview JavaScript', raw, compressed, TOTAL)
    return dict(bytes=raw, gzip=compressed, limits=TOTAL, chunks=rows)


def inspect(site):
    modules = json.loads((site / 'qualification.json').read_text())
    if not all(modules.get(key) is True for key in MODULES):
        raise ValueError('Missing component, story or addon in preview graph')
    paths = sorted(p for p in (site / 'assets').rglob('*') if p.suffix in ('.js', '.mjs'))
    if not paths:
        raise ValueError('Missing preview assets')
    paths.extend(sorted(p for p in site.iterdir() if p.suffix in ('.js', '.mjs')))
    entries = []
    for path in paths:
        if path.resolve() != path.absolute() or not path.is_file() or not path.stat().st_size:
            raise ValueError(f'Invalid asset {path.name}')
        content = path.read_bytes()
        entries.append((path.relative_to(site).as_posix(), len(content),
                        len(gzip.compress(content, compresslevel=6, mtime=0))))
    return budget(entries)


if __name__ == '__main__':
    report = inspect(SITE)
    (SITE.parent / 'preview-sizes.json').write_text(json.dumps(report, indent=2) + '\n')
    print(f"Preview JS: {report['bytes']:,} bytes, {report['gzip']:,} gzip bytes")
