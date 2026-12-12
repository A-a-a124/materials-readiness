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
  // wait for the panel that holds the answer, not a fixed time, so a slow PC reads the same thing as a fast one
  const open = async (path, id, ready) => { await p.goto(base + path + '#part=' + id);
    await p.waitForFunction(r => { const e = document.querySelector(r); return e && e.innerText.trim().length > 20; }, ready, { timeout: 15000 });
    await p.waitForTimeout(600);
    // counters animate up to their value: read only once the page has stopped changing for a second
    let last = '', same = 0;
    for (let i = 0; i < 40 && same < 4; i++) { const now = await p.evaluate(() => document.body.innerText.length + '|' + (document.getElementById('num')?.innerText || ''));
      same = now === last ? same + 1 : 0; last = now; await p.waitForTimeout(250); } };
  const facts = {};
  for (const id of HEROES) {
    const f = facts[id] = {};
    await open('spof/out/graph.html', id, '.drawer.on');
    f.spof = await p.evaluate(() => { const d = document.querySelector('.drawer.on') || document.querySelector('.drawer');
      const t = s => (s || '').replace(/\s+/g, ' ').trim(), q = s => d && d.querySelector(s);
      return { text: t(d && d.innerText).slice(0, 900), title: t(q('h2')?.innerText), lead: t([...(d ? d.querySelectorAll('p') : [])].map(x => x.innerText).find(x => /runs out|could stop|If this part/i.test(x))) }; });
    await open('resilience-shield/out/dashboard.html', id, '.whycard');
    f.shield = await p.evaluate(() => ({ day: document.getElementById('num')?.innerText, until: document.getElementById('cnt-t')?.innerText.replace(/\s+/g, ' ').trim(),
      scenario: document.querySelector('.whycard .eyebrow')?.innerText.trim(), money: document.body.innerText.replace(/\s+/g, ' ').match(/Production at risk:? SAR [\d.]+[KMB]|avoids SAR [\d.]+[KMB] per day|Cost to secure now i? ?SAR [\d.]+[kKMB]/g), why: document.querySelector('.whycard')?.innerText.replace(/\s+/g, ' ').trim().slice(0, 500) }));
    await open('materials-brain/out/genome_graph.html', id, '#detail');
    f.brain = await p.evaluate(() => ({ text: (document.getElementById('detail')?.innerText || '').replace(/\s+/g, ' ').trim().slice(0, 900) }));
    await open('procurement-advisor/out/advisor.html', id, '.pass-grid');
    f.advisor = await p.evaluate(() => { const t = s => (document.querySelector(s)?.innerText || '').replace(/\s+/g, ' ').trim();
      return { hero: t('.pass-hero'), grid: t('.pass-grid'), note: t('.pass-note'), stub: t('.pass-stub'), downtime: (document.body.innerText.match(/Downtime if missing SAR [\d.]+[KMB]\/day/) || [''])[0] }; });
  }
  fs.writeFileSync(out, JSON.stringify({ base, read: new Date().toISOString(), errors, facts }, null, 1));
  await b.close(); console.log('ok', errors.length ? errors : 'no page errors');
})();
