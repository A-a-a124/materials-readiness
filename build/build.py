"""Builds the Materials Readiness site: the journey hub plus the four tools, joined by one shared bar.

The tools are copied as they are; only their cross-links are pointed at the site folders and the shared bar is added.
The hub's facts are read from the tools' own pages (extract.cjs), so the hub never says something a tool does not.
Run:  python build/build.py      (from the readiness-site folder)
"""
import contextlib, functools, http.server, json, re, shutil, socketserver, subprocess, sys, threading
from pathlib import Path

HERE = Path(__file__).resolve().parent
SITE = HERE.parent
ARAMCO = SITE.parent
TOOLS = {  # site folder: source page
    'spof': ARAMCO / 'spof/out/graph.html',
    'shield': ARAMCO / 'resilience-shield/out/dashboard.html',
    'brain': ARAMCO / 'materials-brain/out/genome_graph.html',
    'advisor': ARAMCO / 'procurement-advisor/out/advisor.html',
}
LINKS = {  # how the tools link to each other in the working folder, and where that lives on the site
    '../../spof/out/graph.html': '../spof/',
    '../../resilience-shield/out/dashboard.html': '../shield/',
    '../../materials-brain/out/genome_graph.html': '../brain/',
    '../../procurement-advisor/out/advisor.html': '../advisor/',
}
HEROES = ['1000950001', '1000950009', '1000950023']
NAMES = {'spof': '1 · SPOF Finder', 'shield': '2 · Resilience Shield', 'brain': '3 · Materials Brain', 'advisor': '4 · Procurement Advisor'}


@contextlib.contextmanager
def served(folder):
    """Serve a folder on a free local port for the headless-browser steps; yields the base URL."""
    class Quiet(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *a): pass
    with socketserver.ThreadingTCPServer(('127.0.0.1', 0), functools.partial(Quiet, directory=str(folder))) as srv:
        threading.Thread(target=srv.serve_forever, daemon=True).start()
        try:
            yield f'http://127.0.0.1:{srv.server_address[1]}/'
        finally:
            srv.shutdown()


def stamp():
    """A short fingerprint of the shared bar, added to its links so browsers never keep an old copy."""
    import hashlib
    return hashlib.sha1(b''.join((HERE / f).read_bytes() for f in ('flight.css', 'flight.js'))).hexdigest()[:8]


def copy_tools():
    (SITE / 'suite').mkdir(exist_ok=True)
    for f in ('flight.css', 'flight.js', 'icon.svg'):
        shutil.copy(HERE / f, SITE / 'suite' / f)
    for folder, src in TOOLS.items():
        html = src.read_text(encoding='utf-8')
        for old, new in LINKS.items():
            html = html.replace(old, new)
        # each tool's own (hidden) suite bar links to its own file name, which on the site is ./
        html = html.replace(f'data-href="{src.name}"', 'data-href="./"').replace(src.name, 'index.html')   # its own file is index.html on the site
        left = [m for m in re.findall(r"\.\./\.\./[\w-]+/out/[\w.]+\.html", html)]
        if left:
            sys.exit(f'{folder}: unmapped tool links {sorted(set(left))}')
        assert html.count('</head>') == 1 and html.rstrip().endswith('</html>'), folder
        html = re.sub(r'<title>[^<]*</title>', f'<title>{NAMES[folder]} · Materials Readiness</title>', html, count=1)
        icon = '' if re.search(r'rel="(shortcut )?icon"', html) else '<link rel="icon" href="../suite/icon.svg">\n'
        html = html.replace('</head>', icon + f'<link rel="stylesheet" href="../suite/flight.css?v={stamp()}">\n</head>', 1)
        i = html.rfind('</body>')
        html = html[:i] + f'<script src="../suite/flight.js?v={stamp()}" data-step="{folder}" data-root="../"></script>\n' + html[i:]
        (SITE / folder).mkdir(exist_ok=True)
        (SITE / folder / 'index.html').write_text(html, encoding='utf-8')
        print(f'  {folder:8} {len(html) // 1024:5} KB  <- {src.relative_to(ARAMCO)}')


def read_tools():
    """Let extract.cjs read, from every tool's own page, what it says about the hero parts."""
    out = HERE / 'raw_facts.json'
    with served(ARAMCO) as base:
        subprocess.run(['node', str(HERE / 'extract.cjs'), base, str(out)], check=True)
    raw = json.loads(out.read_text(encoding='utf-8'))
    if raw['errors']:
        sys.exit(f'page errors while reading the tools: {raw["errors"]}')
    return raw['facts']


def preview():
    """The picture shown when the link is shared in a chat or an email."""
    with served(SITE) as base:
        subprocess.run(['node', str(HERE / 'preview.cjs'), base, str(SITE / 'suite' / 'preview.png')], check=True)


def need(pattern, text, what):
    m = re.search(pattern, text)
    if not m:
        sys.exit(f'could not read {what} from: {text[:300]}')
    return m


def facts_for(pid, f):
    s, sh, br, co = f['spof']['text'], f['shield'], f['brain']['text'], f['advisor']
    level, score = need(r'(CRITICAL|HIGH|WATCH|OK) (\d+)', s, 'SPOF score').groups()
    hold, safety = need(r'We hold (\d+) against a safety stock of (\d+)', s, 'stock').groups()
    country, lead = need(r'Only one supplier \(([^)]+)\) delivers it, in about (\d+) days', s, 'supplier').groups()
    machines = need(r'(\d+) critical machines? in (\d+) production units?', s, 'machines').group(1)
    shelf = 'false backup' if 'false backup' in s else need(r'It sits on one shelf \(([^)]+)\) in ([^.]+)\.', s, 'shelf').group(1)
    unit = need(r'until (.+?) U\d+ stops', sh['until'], 'unit').group(1)
    # the countdown must belong to this part's story: the part is named in the why-card and runs out on or after the stop day
    runs = int(need(r'runs out on day (\d+)', sh['why'] or '', 'run-out day').group(1))
    if pid not in (sh['why'] or '') or int(sh['day']) > runs:
        sys.exit(f'{pid}: Shield countdown {sh["day"]} does not match its why-card ({sh["why"][:200]})')
    ways = re.search(r'(\d+) way\(s\) to do its job', br)
    KINDS = r'(Standby machine|Repair a spare|Same part, other number|Safe substitute|Other warehouse|Equivalent)'
    opts = list(re.finditer(r'(Proven|Tested) ' + KINDS + r' ([^·]+?) · (\d+) avail\.', br))
    best = next((m for m in opts if int(m.group(4)) > 0), opts[0] if opts else None)
    theory = re.search(r'(\d+) theoretical match', br)
    hero = co['hero'] + ' ' + co['stub']
    decision = "Don't buy" if "Don't buy" in co['hero'] else 'Buy less' if 'BUY LESS' in co['stub'] else 'Buy' if 'BUY' in co['stub'] else None
    if not decision:
        sys.exit(f'{pid}: no Advisor decision in {hero}')
    qty = need(r'QUANTITY (\d+)', co['grid'], 'quantity').group(1) if decision != "Don't buy" else '0'
    landed = re.search(r'LANDED SAR ([\d.]+[KM])', co['grid'])
    saved = re.search(r'Buying would cost SAR ([\d.]+[KM])', co['note'])
    route = re.search(r'ROUTE RISK (.+?) Decision memo', co['stub'])
    needed = re.search(r'Buy only \d+ of the (\d+) needed', co['note'])
    # the money at stake: Shield's loss and cost to secure, and the downtime cost that Shield and Advisor must agree on
    money = ' '.join(sh.get('money') or [])
    risk = need(r'Production at risk:? SAR ([\d.]+[KMB])', money, 'production at risk').group(1)
    secure = need(r'Cost to secure now i? ?SAR ([\d.]+[kKMB])', money, 'cost to secure').group(1)
    perday = need(r'avoids SAR ([\d.]+[KMB]) per day', money, 'loss per day').group(1)
    downtime = need(r'SAR ([\d.]+[KMB])/day', co.get('downtime') or '', 'Advisor downtime').group(1)
    val = lambda v: float(v[:-1]) * {'K': 1e3, 'M': 1e6, 'B': 1e9}[v[-1].upper()]
    if abs(val(perday) - val(downtime)) > 1:
        sys.exit(f'{pid}: Shield says SAR {perday}/day lost, Advisor says SAR {downtime}/day')
    return {
        'id': pid, 'name': f['spof']['title'],
        'money': {'risk': risk, 'secure': secure, 'perday': perday, 'risk_sar': val(risk), 'secure_sar': val(secure)},
        'spof': {'level': level, 'score': int(score), 'spof': 'SINGLE POINT OF FAILURE' in s, 'hold': int(hold), 'safety': int(safety),
                 'country': country, 'lead': int(lead), 'machines': int(machines), 'shelf': shelf},
        'shield': {'day': int(sh['day']), 'unit': unit, 'scenario': sh['scenario']},
        'brain': {'ways': int(ways.group(1)) if ways else 0, 'best': best and {'conf': best.group(1), 'kind': best.group(2).strip(), 'ref': best.group(3), 'avail': int(best.group(4))},
                  'theory': int(theory.group(1)) if theory else 0},
        'advisor': {'decision': decision, 'qty': int(qty), 'landed': landed and landed.group(1), 'saved': saved and saved.group(1),
                    'route': route and route.group(1).strip(), 'needed': needed and int(needed.group(1)), 'conf': (re.search(r'CONFIDENCE (\w+)', co['hero']) or [None, None])[1]},
    }


def build_hub(facts):
    tpl = (HERE / 'hub.html').read_text(encoding='utf-8')
    data = json.dumps({'parts': facts}, ensure_ascii=False)
    assert tpl.count('/*FACTS*/null') == 1
    v = stamp()
    html = tpl.replace('/*FACTS*/null', data).replace('href="suite/flight.css"', f'href="suite/flight.css?v={v}"').replace('src="suite/flight.js"', f'src="suite/flight.js?v={v}"')
    (SITE / 'index.html').write_text(html, encoding='utf-8')


if __name__ == '__main__':
    print('Copying the four tools')
    copy_tools()
    print('Reading what each tool says about the hero parts')
    facts = [facts_for(pid, f) for pid, f in read_tools().items()]
    for x in facts:
        print('  ', x['id'], x['name'], '|', x['spof']['level'], x['spof']['score'], '| day', x['shield']['day'], x['shield']['unit'],
              '|', x['brain']['best'], '|', x['advisor']['decision'], x['advisor']['qty'])
    (HERE / 'facts.json').write_text(json.dumps(facts, ensure_ascii=False, indent=1), encoding='utf-8')
    build_hub(facts)
    preview()
    print('Built', SITE / 'index.html')
