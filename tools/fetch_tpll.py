"""Fetch the Hardest Theoretically Possible Levels List (TPLL) and save a compact static copy to data/tpll.json.

Source: the TPLL's public Google Doc (owned by Wifty, Discord https://discord.gg/F5U8CQshJv). There is no API, so this
downloads the doc once as HTML (1 request) and reads "THE LIST": rank, name, creators, the FPS / click notation,
GD level ID, counter type and the showcase video (for the thumbnail).
Run from the repo root:   python -I tools/fetch_tpll.py
Card ids are 't' + a short hash of the level name and first creator, so they stay the same when ranks move.
"""
import hashlib, html, json, re, sys, time, urllib.parse, urllib.request
from html.parser import HTMLParser
from pathlib import Path

DOC = '1aywNImW5MrDB8XZcqfYH71pyGGy7ZplA6kyaRGQQHWU'
URL = 'https://docs.google.com/document/d/%s/export?format=html' % DOC
UA = 'ILLGachaDataRefresh/1.0 (fan-made card game; one-off list snapshot)'
OUT = Path(__file__).resolve().parent.parent / 'data' / 'tpll.json'
YT = re.compile(r'(?:youtu\.be/|[?&]v=|/shorts/|/embed/|/live/)([A-Za-z0-9_-]{11})')
ROLE = re.compile(r'^\s*(GP|C|D|F)(\s*,\s*(GP|C|D|F))*\s*$')
# md5 of each symbol picture's data URL -> the same maths written as text (read off the pictures by eye)
PICS = {'ebd55651': 'Ω_ω', '744f9527': 'Ω_ω', 'a84e27dc': 'ω^ω', 'fccefe66': 'Γ₀', '1bc083ac': 'ψ',
        '33096322': 'Σ(n=1..1000)', '705a61ca': '10^10^100', 'd93be7a6': 'F75↓2^31'}


class Doc(HTMLParser):
    """Flattens the doc into blocks: ('ol', start) / ('ul',) markers and runs of (text, kind, href)."""
    def __init__(self, css):
        super().__init__(convert_charrefs=True)
        self.out, self.stack, self.href = [], [], None
        # Google Docs puts sub/superscript in CSS classes: .c12{vertical-align:sub;...}
        self.sub = set(re.findall(r'\.(c\d+)\{[^}]*vertical-align:\s*sub', css))
        self.sup = set(re.findall(r'\.(c\d+)\{[^}]*vertical-align:\s*super', css))

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if tag == 'ol':
            self.out.append(('ol', int(a.get('start') or 1)))
        elif tag == 'ul':
            self.out.append(('ul',))
        elif tag == 'p':
            self.out.append(('p',))
        elif tag == 'span':
            cls = set((a.get('class') or '').split())
            self.stack.append('sub' if cls & self.sub else 'sup' if cls & self.sup else 't')
        elif tag == 'a':
            self.href = a.get('href')
        elif tag == 'img':                                  # the doc draws a few symbols as tiny pictures
            key = hashlib.md5((a.get('src') or '').encode()).hexdigest()[:8]
            self.out.append(('run', PICS.get(key, '?'), 'inh', None))

    def handle_endtag(self, tag):
        if tag == 'span' and self.stack:
            self.stack.pop()
        elif tag == 'a':
            self.href = None

    def handle_data(self, data):
        if data:
            self.out.append(('run', data.replace('\xa0', ' '), self.stack[-1] if self.stack else 't', self.href))


def real_url(href):
    if not href:
        return None
    q = urllib.parse.parse_qs(urllib.parse.urlparse(href).query).get('q')
    return q[0] if q and 'google.com/url' in href else href


def clean(s, n=60):
    return re.sub(r'\s+', ' ', str(s or '')).strip()[:n]


def parts(runs):
    """[(text, kind)] -> compact [[kind, text], ...] with neighbours of the same kind merged."""
    out = []
    for text, kind in runs:
        if kind == 'inh':                                   # a picture takes the style of the text before it
            kind = out[-1][0] if out else 't'
            if kind == 't' and out and out[-1][1].endswith('f'):   # ~f<picture>(n): the picture is the FGH subscript
                kind = 'sub'
        if not text:
            continue
        if out and out[-1][0] == kind:
            out[-1][1] += text
        else:
            out.append([kind, text])
    if out:
        out[0][1] = out[0][1].lstrip()
        out[-1][1] = out[-1][1].rstrip()
    return [p for p in out if p[1]]


def main():
    req = urllib.request.Request(URL, headers={'User-Agent': UA})
    with urllib.request.urlopen(req, timeout=120) as r:
        raw = r.read().decode('utf-8', 'replace')
    p = Doc(''.join(re.findall(r'<style[^>]*>(.*?)</style>', raw, re.S))); p.feed(raw)
    toks = p.out
    start = next(i for i, t in enumerate(toks) if t[0] == 'run' and t[1].strip() == 'THE LIST')
    levels, cur, mode = [], None, None
    for t in toks[start + 1:]:
        if t[0] == 'run' and t[1].strip().startswith('Notation legend'):
            break
        if t[0] == 'ol':
            cur = {'rank': t[1], 'runs': [], 'info': []}; levels.append(cur); mode = 'title'
        elif t[0] == 'ul':
            mode = 'info'
        elif t[0] == 'p':
            mode = None
        elif t[0] == 'run' and cur and mode:
            cur['runs' if mode == 'title' else 'info'].append(t[1:])
    rows, seen = [], set()
    for lv in levels:
        name = clean(''.join(x[0] for x in lv['runs'] if x[2]), 60)
        href = next((real_url(x[2]) for x in lv['runs'] if x[2]), None)
        rest = ''.join(x[0] for x in lv['runs'] if not x[2] and not ROLE.match(x[0]))
        if not name:                                  # no link: "Name by Creator"
            m = re.match(r'\s*(.+?)\s+by\s+(.+)$', rest)
            if not m:
                continue
            name, rest = clean(m.group(1)), ' by ' + m.group(2)
        by = re.sub(r'^\s*by\s+', '', rest.strip())
        creators = [clean(c, 40) for c in re.split(r'\s*(?:&|,|\band\b)\s*', by) if clean(c)]
        info_txt = ''.join(x[0] for x in lv['info'])
        label = 'Clicks' if info_txt.strip().lower().startswith('clicks') else 'FPS'
        # the notation is everything between "FPS:"/"Clicks:" and "ID:"
        note_runs, gd, typ, where = [], None, None, 'pre'
        buf = ''
        for text, kind, _ in lv['info']:
            buf += text
        m_id = re.search(r'ID:\s*([0-9]+|GMD|file)', buf)
        gd = m_id.group(1) if m_id and m_id.group(1).isdigit() else None
        m_ty = re.search(r'Type:\s*(.+)$', buf)
        typ = clean(m_ty.group(1), 40) if m_ty else None
        if typ:
            typ = re.sub(r'\s*(NONG:.*|\d)$', '', typ).strip() or None
        pos = 0
        for text, kind, _ in lv['info']:
            seg_start, pos = pos, pos + len(text)
            lo = buf.find(':') + 1
            hi = buf.find('ID:') if 'ID:' in buf else len(buf)
            a, b = max(seg_start, lo), min(pos, hi)
            if a < b:
                note_runs.append((buf[a:b], kind))
        note = parts(note_runs)
        if not note or sum(len(x[1]) for x in note) > 80:
            note = [['t', clean(''.join(x[1] for x in note), 80) or '?']]
        key = (name.lower() + '|' + (creators[0].lower() if creators else ''))
        lid = 't' + format(int(hashlib.sha1(key.encode('utf-8')).hexdigest()[:10], 16), 'x')[:7]
        if lid in seen:
            raise SystemExit('Duplicate card id for ' + name)
        seen.add(lid)
        m = YT.search(href or '')
        rows.append({'id': lid, 'rank': lv['rank'], 'name': name or 'Untitled', 'creators': creators[:8] or ['Unknown'],
                     'gdId': gd, 'yt': m.group(1) if m else None, 'unit': label, 'note': note, 'type': typ})
    rows.sort(key=lambda r: r['rank'])
    if len(rows) < 50:
        raise SystemExit('Only %d levels came back - not overwriting data/tpll.json' % len(rows))
    doc = {'source': 'The Hardest Theoretically Possible Levels List (TPLL) - https://docs.google.com/document/d/' + DOC,
           'fetched': time.strftime('%Y-%m-%dT%H:%M:%SZ', time.gmtime()), 'count': len(rows), 'levels': rows}
    OUT.write_text(json.dumps(doc, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
    print('Saved %d TPLL levels to %s (%d KB)' % (len(rows), OUT, OUT.stat().st_size // 1024))


if __name__ == '__main__':
    sys.exit(main())
