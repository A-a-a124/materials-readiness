// Takes the picture that shows when the site link is shared (1200 x 630), from the built home page.
// Usage: node preview.cjs <home-page-url> <out.png>
const { chromium } = require('C:/Users/Admin/edits/building100-video/node_modules/playwright-core');
const [url, out] = process.argv.slice(2);
(async () => {
  const b = await chromium.launch({ channel: 'msedge', headless: true });
  const p = await b.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 });
  await p.goto(url); await p.waitForTimeout(4500);      // let the flock fly into the frame
  await p.screenshot({ path: out }); await b.close(); console.log('preview', out);
})();
