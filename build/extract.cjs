// Reads, from each tool's own page, what it says about the hero parts, so the hub never disagrees with a tool.
// Usage: node extract.cjs <base-url> <out.json>   (the four tool outputs must be served at <base-url>)
const { chromium } = require('C:/Users/Admin/edits/building100-video/node_modules/playwright-core');
const fs = require('fs');
const [base, out] = process.argv.slice(2);
const HEROES = ['1000950001', '1000950009', '1000950023'];
const txt = s => (s || '').replace(/\s+/g, ' ').trim();
(async () => {
  const b = await chromium.launch({ channel: 'msedge', headless: true });
  const p = await b.newPage({ viewport: { width: 1440, height: 900 } });
  const errors = []; p.on('pageerror', e => errors.push(String(e)));
  const open = async (path, id) => { await p.goto(base + path + '#part=' + id); await p.waitForTimeout(2500); };
  const facts = {};
  for (const id of HEROES) {
    const f = facts[id] = {};
    await open('spof/out/graph.html', id);
    f.spof = await p.evaluate(() => { const d = document.querySelector('.drawer.on') || document.querySelector('.drawer');
      const t = s => (s || '').replace(/\s+/g, ' ').trim(), q = s => d && d.querySelector(s);
      return { text: t(d && d.innerText).slice(0, 900), title: t(q('h2')?.innerText), lead: t([...(d ? d.querySelectorAll('p') : [])].map(x => x.innerText).find(x => /runs out|could stop|If this part/i.test(x))) }; });
    await open('resilience-shield/out/dashboard.html', id);
    f.shield = await p.evaluate(() => ({ day: document.getElementById('num')?.innerText, until: document.getElementById('cnt-t')?.innerText.replace(/\s+/g, ' ').trim(),
      scenario: document.querySelector('.whycard .eyebrow')?.innerText.trim(), why: document.querySelector('.whycard')?.innerText.replace(/\s+/g, ' ').trim().slice(0, 500) }));
    await open('materials-brain/out/genome_graph.html', id);
    f.brain = await p.evaluate(() => ({ text: (document.getElementById('detail')?.innerText || '').replace(/\s+/g, ' ').trim().slice(0, 900) }));
    await open('procurement-copilot/out/copilot.html', id);
    f.copilot = await p.evaluate(() => { const t = s => (document.querySelector(s)?.innerText || '').replace(/\s+/g, ' ').trim();
      return { hero: t('.pass-hero'), grid: t('.pass-grid'), note: t('.pass-note'), stub: t('.pass-stub') }; });
  }
  fs.writeFileSync(out, JSON.stringify({ base, read: new Date().toISOString(), errors, facts }, null, 1));
  await b.close(); console.log('ok', errors.length ? errors : 'no page errors');
})();
