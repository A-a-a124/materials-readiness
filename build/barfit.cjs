// Checks that the shared bar fits on one line at every common screen width, on the home page and a tool page.
const { chromium } = require('C:/Users/Admin/edits/building100-video/node_modules/playwright-core');
(async () => {
  const b = await chromium.launch({ channel: 'msedge', headless: true }); const bad = [];
  for (const pg of ['', 'advisor/']) for (let w = 360; w <= 1920; w += 40) {
    const p = await b.newPage({ viewport: { width: w, height: 800 } });
    await p.goto('http://localhost:8790/' + pg + '#part=1000950009'); await p.waitForTimeout(700);
    const r = await p.evaluate(() => { const bar = document.querySelector('nav.mrb'), n = document.querySelector('.mrb-next');
      return { over: bar.scrollWidth - bar.clientWidth, nextRight: n.getBoundingClientRect().right, w: innerWidth, h: bar.getBoundingClientRect().height }; });
    if (r.over > 0 || r.nextRight > r.w || r.h > 52) bad.push(pg + ' ' + w + ' ' + JSON.stringify(r));
    await p.close();
  }
  await b.close(); console.log(bad.length ? bad.join('\n') : 'bar fits at every width from 360 to 1920');
})();
