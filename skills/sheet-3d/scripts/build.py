#!/usr/bin/env python3
"""Turn a CSV/TSV of dated numbers into one self-contained 3D HTML page.

  python3 build.py data.csv -o report.html --title "Weekly numbers"
  python3 build.py - -o report.html < data.tsv       read from stdin
  python3 build.py -o index.html                     the empty tool (opens with sample data)

The page works offline, loads nothing from the network, and its CSP blocks all connections.
The full contents of the CSV are embedded in the page: whoever gets the file can read every row.
Python 3.8+ standard library only.
"""
import argparse, base64, hashlib, json, pathlib, sys

ASSETS = pathlib.Path(__file__).resolve().parent.parent / 'assets'
SCRIPTS = ['vendor/three.js', 'vendor/OrbitControls.js', 'parse.js', 'viewer.js', 'app.js']
# Picks the language and theme before first paint. A built page can fix the language with --lang.
BOOT = ("(function(){var d=document.documentElement,g=function(k){try{return localStorage.getItem(k)}catch(e){return null}},"
        "l=g('sheet3d-lang')||%s||(navigator.language||'en');d.lang=/^ko/i.test(l)?'ko':'en';"
        "d.dataset.theme=g('sheet3d-theme')==='light'?'light':'dark';})();")


def read(name):
    return (ASSETS / name).read_text(encoding='utf-8')


def decode(raw):
    for enc in ('utf-8-sig', 'cp949', 'latin-1'):  # Excel on Korean Windows saves CSV as cp949
        try:
            return raw.decode(enc)
        except UnicodeDecodeError:
            pass


def goal(text):
    """'Revenue=1000' · 'Ad spend=2000:down' · 'Churn=:down' (direction only)"""
    name, sep, rest = text.rpartition('=')
    value, _, good = rest.partition(':')
    if not sep or not name.strip() or good not in ('', 'up', 'down'):
        raise argparse.ArgumentTypeError('use NAME=NUMBER or NAME=NUMBER:down, got %r' % text)
    out = {}
    if value.strip():
        try:
            out['goal'] = float(value.replace(',', ''))
        except ValueError:
            raise argparse.ArgumentTypeError('%r is not a number' % value)
    if good:
        out['good'] = good
    return name.strip(), out


def build(data, lang=None):
    code = [BOOT % json.dumps(lang or '')] + [read(n) for n in SCRIPTS]
    for c in code:
        if '</script' in c.lower():
            raise SystemExit('a script contains </script and cannot be inlined')
    # Only these exact scripts may run. No network, no frames, no forms, no eval.
    hashes = ' '.join("'sha256-%s'" % base64.b64encode(hashlib.sha256(c.encode()).digest()).decode() for c in code)
    csp = ("default-src 'none'; script-src %s; style-src 'unsafe-inline'; img-src data: blob:; "
           "connect-src 'none'; base-uri 'none'; form-action 'none'" % hashes)
    # '<' is escaped so that nothing in the data can close the tag or start another one
    blob = json.dumps(data, ensure_ascii=False).replace('<', '\\u003c').replace('\u2028', '\\u2028').replace('\u2029', '\\u2029')
    html = read('template.html')
    parts = {
        '<!--CSP-->': '<meta http-equiv="Content-Security-Policy" content="%s">\n<script>%s</script>' % (csp, code[0]),
        '<!--STYLE-->': '<style>\n%s\n%s</style>' % (read('tokens.css'), read('app.css')),
        '<!--DATA-->': '<script type="application/json" id="sheet3d-data">%s</script>' % blob if data else '',
        '<!--SCRIPT-->': '\n'.join('<script>%s</script>' % c for c in code[1:]),
    }
    # Split on the template's own markers first, so text inside the data is never treated as a marker
    out = []
    while html:
        hits = [(html.find(m), m) for m in parts if m in html]
        if not hits:
            out.append(html)
            break
        at, mark = min(hits)
        out += [html[:at], parts[mark]]
        html = html[at + len(mark):]
    return ''.join(out)


def main():
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument('csv', nargs='?', help='CSV or TSV file, or - for stdin')
    p.add_argument('-o', '--out', required=True, help='HTML file to write')
    p.add_argument('--title', help='name shown at the top (default: the file name)')
    p.add_argument('--rows', help='rows to show first, comma separated (default: the first 8)')
    p.add_argument('--goal', action='append', type=goal, default=[], metavar='NAME=NUMBER[:down]', help='goal for a row; :down when lower is better')
    p.add_argument('--view', choices=['tr', 'group', 'z', 'sig'], default='tr', help='tr trend (default) · group values · z vs average · sig vs goal')
    p.add_argument('--period', type=int, help='how many recent dates to show first')
    p.add_argument('--lang', choices=['ko', 'en'], help='page language (default: the reader\'s browser)')
    p.add_argument('--force', action='store_true', help='overwrite the output file if it exists')
    a = p.parse_args()
    out, data = pathlib.Path(a.out), None
    if out.exists() and not a.force:
        raise SystemExit('%s already exists. Pass --force to overwrite it.' % out)
    if a.csv:
        raw = sys.stdin.buffer.read() if a.csv == '-' else pathlib.Path(a.csv).read_bytes()
        if len(raw) > 20 * 1024 * 1024:
            raise SystemExit('the CSV is over 20 MB')
        if raw[:2] == b'PK':
            raise SystemExit('this looks like an .xlsx file. Export the sheet as CSV first.')
        data = {'csv': decode(raw), 'name': a.title or ('' if a.csv == '-' else pathlib.Path(a.csv).stem), 'view': a.view, 'goals': dict(a.goal)}
        if a.rows:
            data['rows'] = [r.strip() for r in a.rows.split(',') if r.strip()]
        if a.period:
            data['period'] = a.period
    html = build(data, a.lang)
    out.write_text(html, encoding='utf-8')
    print('%s (%d KB)' % (out, len(html.encode()) // 1024))


if __name__ == '__main__':
    main()
