// Checks every page of the built site in a fresh browser, on a laptop and a phone screen, and lists anything off.
// Usage: node build/audit.cjs <site-url>      e.g. http://localhost:8790/
const { chromium } = require('C:/Users/Admin/edits/building100-video/node_modules/playwright-core');
const fs = require('fs'), path = require('path');
const base = process.argv[2] || 'http://localhost:8790/';
const SITE = path.resolve(__dirname, '..');
const PAGES = ['', 'spof/', 'shield/', 'brain/', 'copilot/'];
const SIZES = [['laptop', 1366, 768], ['phone', 375, 812]];
(async () => {
  const b = await chromium.launch({ channel: 'msedge', headless: true });
  const issues = [];
  for (const [size, w, h] of SIZES) for (const pg of PAGES) for (const part of ['', '1000950001']) {
    const ctx = await b.newContext({ viewport: { width: w, height: h }, isMobile: size === 'phone', hasTouch: size === 'phone' });
    const p = await ctx.newPage(), errs = [];
    p.on('pageerror', e => errs.push('pageerror: ' + e.message));
    p.on('console', m => { if (m.type() === 'error') errs.push('console: ' + m.text()); });
    p.on('requestfailed', r => errs.push('request failed: ' + r.url()));
    p.on('response', r => { if (r.status() >= 400) errs.push(r.status() + ' ' + r.url()); });
    await p.goto(base + pg + (part ? '#part=' + part : '')); await p.waitForTimeout(3200);
    const r = await p.evaluate(() => {
      const bars = document.querySelectorAll('nav.mrb'), bar = bars[0], H = bar ? bar.getBoundingClientRect().bottom : 0;
      const old = [...document.querySelectorAll('nav[aria-label="Materials Readiness suite"]')].filter(n => getComputedStyle(n).display !== 'none').length;
      // anything (other than the bar) drawn under the bar at the top of the page
      const under = [];
      for (const x of [40, innerWidth / 2, innerWidth - 40]) for (const y of [8, H - 6]) {
        const e = document.elementFromPoint(x, y); if (e && !e.closest('nav.mrb')) under.push(`${Math.round(x)},${Math.round(y)} ${e.tagName}#${e.id}.${String(e.className).slice(0, 30)}`);
      }
      const ov = document.documentElement.scrollWidth - innerWidth;
      const next = document.querySelector('.mrb-next'), chip = document.querySelector('.mrb-part');
      const links = [...document.querySelectorAll('a[href]')].map(a => a.getAttribute('href')).filter(h => h && !/^(https?:|mailto:|#|javascript:|data:|blob:)/.test(h));
      return { bars: bars.length, old, under, ov, next: next && next.getAttribute('href'), nextText: next && next.innerText.trim(), chip: chip && chip.innerText, links: [...new Set(links)], title: document.title };
    });
    const tag = `${size} /${pg}${part ? '#' + part : ''}`;
    if (errs.length) issues.push([tag, 'errors', errs.slice(0, 5)]);
    if (r.bars !== 1) issues.push([tag, 'bar count', r.bars]);
    if (r.old) issues.push([tag, 'old suite bar still visible', r.old]);
    if (r.under.length) issues.push([tag, 'hidden under the bar', r.under]);
    if (r.ov > 1) issues.push([tag, 'sideways scroll px', r.ov]);
    if (part && pg && !r.chip) issues.push([tag, 'no part chip', '']);
    for (const l of r.links) {           // every relative link must land on a file that exists
      const u = new URL(l, base + pg), rel = decodeURIComponent(u.pathname).replace(/^\//, ''), f = path.join(SITE, rel.endsWith('/') || !rel ? rel + 'index.html' : rel);
      if (!fs.existsSync(f)) issues.push([tag, 'broken link', l]);
    }
    console.log(tag.padEnd(28), 'next:', r.nextText, '->', r.next, '| chip:', r.chip || '-', '| links', r.links.length);
    await ctx.close();
  }
  await b.close();
  console.log('\nISSUES', issues.length); for (const i of issues) console.log(JSON.stringify(i));
})();
