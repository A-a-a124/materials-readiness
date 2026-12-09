"""Builds the Materials Readiness site: the journey hub plus the four tools, joined by one shared bar.

The tools are copied as they are; only their cross-links are pointed at the site folders and the shared bar is added.
The hub's facts are read from the tools' own pages (extract.cjs), so the hub never says something a tool does not.
Run:  python build/build.py      (from the readiness-site folder)
"""
import functools, http.server, json, re, shutil, socketserver, subprocess, sys, threading
from pathlib import Path

HERE = Path(__file__).resolve().parent
SITE = HERE.parent
ARAMCO = SITE.parent
TOOLS = {  # site folder: source page
    'spof': ARAMCO / 'spof/out/graph.html',
    'shield': ARAMCO / 'resilience-shield/out/dashboard.html',
    'brain': ARAMCO / 'materials-brain/out/genome_graph.html',
    'copilot': ARAMCO / 'procurement-copilot/out/copilot.html',
}
LINKS = {  # how the tools link to each other in the working folder, and where that lives on the site
    '../../spof/out/graph.html': '../spof/',
    '../../resilience-shield/out/dashboard.html': '../shield/',
    '../../materials-brain/out/genome_graph.html': '../brain/',
    '../../procurement-copilot/out/copilot.html': '../copilot/',
}
HEROES = ['1000950001', '1000950009', '1000950023']


def copy_tools():
    (SITE / 'suite').mkdir(exist_ok=True)
    for f in ('flight.css', 'flight.js'):
        shutil.copy(HERE / f, SITE / 'suite' / f)
    for folder, src in TOOLS.items():
        html = src.read_text(encoding='utf-8')
        for old, new in LINKS.items():
            html = html.replace(old, new)
        left = [m for m in re.findall(r"\.\./\.\./[\w-]+/out/[\w.]+\.html", html)]
        if left:
            sys.exit(f'{folder}: unmapped tool links {sorted(set(left))}')
        assert html.count('</head>') == 1 and html.rstrip().endswith('</html>'), folder
        html = html.replace('</head>', '<link rel="stylesheet" href="../suite/flight.css">\n</head>', 1)
        i = html.rfind('</body>')
        html = html[:i] + f'<script src="../suite/flight.js" data-step="{folder}" data-root="../"></script>\n' + html[i:]
        (SITE / folder).mkdir(exist_ok=True)
        (SITE / folder / 'index.html').write_text(html, encoding='utf-8')
        print(f'  {folder:8} {len(html) // 1024:5} KB  <- {src.relative_to(ARAMCO)}')


def read_tools():
    """Serve the working folder on a free port and let extract.cjs read every tool's own answer for the hero parts."""
    class Quiet(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *a): pass
    handler = functools.partial(Quiet, directory=str(ARAMCO))
    with socketserver.TCPServer(('127.0.0.1', 0), handler) as srv:
        threading.Thread(target=srv.serve_forever, daemon=True).start()
        out = HERE / 'raw_facts.json'
        subprocess.run(['node', str(HERE / 'extract.cjs'), f'http://127.0.0.1:{srv.server_address[1]}/', str(out)], check=True)
        srv.shutdown()
    raw = json.loads(out.read_text(encoding='utf-8'))
    if raw['errors']:
        sys.exit(f'page errors while reading the tools: {raw["errors"]}')
    return raw['facts']


def need(pattern, text, what):
    m = re.search(pattern, text)
    if not m:
        sys.exit(f'could not read {what} from: {text[:300]}')
    return m


def facts_for(pid, f):
    s, sh, br, co = f['spof']['text'], f['shield'], f['brain']['text'], f['copilot']
    level, score = need(r'(CRITICAL|HIGH|WATCH|OK) (\d+)', s, 'SPOF score').groups()
    hold, safety = need(r'We hold (\d+) against a safety stock of (\d+)', s, 'stock').groups()
    country, lead = need(r'Only one supplier \(([^)]+)\) delivers it, in about (\d+) days', s, 'supplier').groups()
    machines = need(r'(\d+) critical machines? in (\d+) production units?', s, 'machines').group(1)
    shelf = 'false backup' if 'false backup' in s else need(r'It sits on one shelf \(([^)]+)\) in ([^.]+)\.', s, 'shelf').group(1)
    unit = need(r'until (.+?) U\d+ stops', sh['until'], 'unit').group(1)
    ways = re.search(r'(\d+) way\(s\) to do its job', br)
    KINDS = r'(Standby machine|Repair a spare|Same part, other number|Safe substitute|Other warehouse|Equivalent)'
    opts = list(re.finditer(r'(Proven|Tested) ' + KINDS + r' ([^·]+?) · (\d+) avail\.', br))
    best = next((m for m in opts if int(m.group(4)) > 0), opts[0] if opts else None)
    theory = re.search(r'(\d+) theoretical match', br)
    hero = co['hero'] + ' ' + co['stub']
    decision = "Don't buy" if "Don't buy" in co['hero'] else 'Buy less' if 'BUY LESS' in co['stub'] else 'Buy' if 'BUY' in co['stub'] else None
    if not decision:
        sys.exit(f'{pid}: no Copilot decision in {hero}')
    qty = need(r'QUANTITY (\d+)', co['grid'], 'quantity').group(1) if decision != "Don't buy" else '0'
    landed = re.search(r'LANDED SAR ([\d.]+[KM])', co['grid'])
    saved = re.search(r'Buying would cost SAR ([\d.]+[KM])', co['note'])
    route = re.search(r'ROUTE RISK (.+?) Decision memo', co['stub'])
    needed = re.search(r'Buy only \d+ of the (\d+) needed', co['note'])
    return {
        'id': pid, 'name': f['spof']['title'],
        'spof': {'level': level, 'score': int(score), 'spof': 'SINGLE POINT OF FAILURE' in s, 'hold': int(hold), 'safety': int(safety),
                 'country': country, 'lead': int(lead), 'machines': int(machines), 'shelf': shelf},
        'shield': {'day': int(sh['day']), 'unit': unit, 'scenario': sh['scenario']},
        'brain': {'ways': int(ways.group(1)) if ways else 0, 'best': best and {'conf': best.group(1), 'kind': best.group(2).strip(), 'ref': best.group(3), 'avail': int(best.group(4))},
                  'theory': int(theory.group(1)) if theory else 0},
        'copilot': {'decision': decision, 'qty': int(qty), 'landed': landed and landed.group(1), 'saved': saved and saved.group(1),
                    'route': route and route.group(1).strip(), 'needed': needed and int(needed.group(1)), 'conf': (re.search(r'CONFIDENCE (\w+)', co['hero']) or [None, None])[1]},
    }


def build_hub(facts):
    tpl = (HERE / 'hub.html').read_text(encoding='utf-8')
    data = json.dumps({'parts': facts}, ensure_ascii=False)
    assert tpl.count('/*FACTS*/null') == 1
    (SITE / 'index.html').write_text(tpl.replace('/*FACTS*/null', data), encoding='utf-8')


if __name__ == '__main__':
    print('Copying the four tools')
    copy_tools()
    print('Reading what each tool says about the hero parts')
    facts = [facts_for(pid, f) for pid, f in read_tools().items()]
    for x in facts:
        print('  ', x['id'], x['name'], '|', x['spof']['level'], x['spof']['score'], '| day', x['shield']['day'], x['shield']['unit'],
              '|', x['brain']['best'], '|', x['copilot']['decision'], x['copilot']['qty'])
    (HERE / 'facts.json').write_text(json.dumps(facts, ensure_ascii=False, indent=1), encoding='utf-8')
    build_hub(facts)
    print('Built', SITE / 'index.html')
