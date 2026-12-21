"""Bundle the local viewer for an offline file:// smoke test or handoff."""
import re
import sys
from pathlib import Path

base = Path(__file__).resolve().parent


def inline(match):
    name = match.group(1)
    source = (base / name).read_text(encoding='utf-8')
    if name == 'three.min.js':
        source = '/*\n' + (base / 'THREE-LICENSE.txt').read_text(encoding='utf-8') + '*/\n' + source
    assert '</script' not in source.lower()
    return '<script>\n' + source + '\n</script>'


if __name__ == '__main__':
    src = (base / 'index.html').read_text(encoding='utf-8')
    html = re.sub(r'<script src="([^"]+)"></script>', inline, src)
    Path(sys.argv[1]).write_text(html, encoding='utf-8')
