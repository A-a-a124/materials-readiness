// Materials Readiness: the shared bar. Shows the four steps, where you are, the part you carry, and the next step.
// Each page loads it with <script src=".../suite/flight.js" data-step="spof|shield|brain|copilot|hub" data-root="../">.
(function () {
  const me = document.currentScript, here = me.dataset.step, root = me.dataset.root || '../';
  const STEPS = [
    { id: 'spof', n: 1, q: 'Weak spot', name: 'SPOF Finder', c: 'var(--c-spof)' },
    { id: 'shield', n: 2, q: 'Crisis', name: 'Resilience Shield', c: 'var(--c-shield)' },
    { id: 'brain', n: 3, q: 'Alternative', name: 'Materials Brain', c: 'var(--c-brain)' },
    { id: 'copilot', n: 4, q: 'Decision', name: 'Procurement Copilot', c: 'var(--c-copilot)' }];
  const NAMES = { '1000950001': 'Mech seal P-101A', '1000950009': 'Dry gas seal K-201', '1000950023': 'Turbine governor valve' };
  const idx = STEPS.findIndex(s => s.id === here);
  const store = { get: k => { try { return sessionStorage.getItem(k) } catch (e) { return null } }, set: (k, v) => { try { sessionStorage.setItem(k, v) } catch (e) {} } };
  const partOf = () => { const m = location.hash.match(/part=([^&]+)/); return m ? decodeURIComponent(m[1]) : '' };
  const url = (s, part) => root + s.id + '/' + (part ? '#part=' + encodeURIComponent(part) : '');
  const esc = t => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  let part = partOf() || (idx >= 0 ? '' : store.get('mr-part') || '');
  let from = +(store.get('mr-from') ?? -1);

  function render() {
    const cur = STEPS[idx], nx = STEPS[idx + 1];
    const steps = STEPS.map((s, i) => (i ? `<i class="mrb-link ${i <= idx ? 'done' : ''}" style="--a:${STEPS[i - 1].c};--b:${s.c}"></i>` : '') +
      `<a class="mrb-step ${i === idx ? 'on' : i < idx ? 'done' : ''}${i === idx && from !== idx ? ' arrive' : ''}" style="--c:${s.c}" href="${url(s, part)}" data-i="${i}"${i === idx ? ' aria-current="page"' : ''}>
        <b>${s.n}</b><span><small>${s.name}</small>${s.q}</span></a>`).join('');
    const next = idx < 0 ? `<a class="mrb-next" style="--c:${STEPS[0].c}" href="${url(STEPS[0], part)}" data-i="0"><span>Start the journey</span> →</a>`
      : nx ? `<a class="mrb-next" style="--c:${nx.c}" href="${url(nx, part)}" data-i="${idx + 1}"><span>Next: ${nx.q}</span> →</a>`
      : `<a class="mrb-next" style="--c:${cur.c}" href="${root}${part ? '#part=' + encodeURIComponent(part) : ''}"><span>Back to the journey</span> ↺</a>`;
    const chip = part ? `<span class="mrb-part" title="The part you carry between the tools">Part <b>${esc(NAMES[part] || part)}</b>${NAMES[part] ? ' · ' + esc(part) : ''}</span>` : '';
    let bar = document.querySelector('.mrb');
    if (!bar) { bar = document.createElement('nav'); bar.className = 'mrb'; bar.setAttribute('aria-label', 'Materials Readiness journey'); document.body.prepend(bar); }
    bar.innerHTML = `<a class="mrb-brand" href="${root}${part ? '#part=' + encodeURIComponent(part) : ''}" title="Back to the journey">
        <span class="mrb-mark">${STEPS.map(s => `<i style="background:${s.c}"></i>`).join('')}</span><span>Materials Readiness</span></a>
      <div class="mrb-steps">${steps}</div><div class="mrb-right">${chip}${next}</div>${idx >= 0 && from !== idx ? `<i class="mrb-wipe" style="--c:${cur.c}"></i>` : ''}`;
  }
  function start() {
    document.body.classList.add('mrb-on');
    render(); from = idx;   // animate the arrival once, not on every later redraw
    store.set('mr-from', String(idx));
    if (part) store.set('mr-part', part);
    // remember where the visitor leaves from, so the next page can animate the arrival
    document.addEventListener('click', e => { const a = e.target.closest('.mrb a[data-i]'); if (a) store.set('mr-from', String(idx)); }, true);
    // the tools change the hash, or rewrite it without an event, when another part is picked: follow it
    let last = location.hash;
    const follow = () => { if (location.hash === last) return; last = location.hash; const p = partOf(); if (p && p !== part) { part = p; store.set('mr-part', p); store.set('mr-from', String(idx)); render(); } };
    addEventListener('hashchange', follow); setInterval(follow, 700);
    // the home page tells the bar which part is picked there, so "Start the journey" carries it
    window.MRB = { setPart: p => { if (p && p !== part) { part = p; store.set('mr-part', p); render(); } } };
    // arriving mid-journey with a part: skip a tool's first-visit guide so the part shows at once (Help still opens it)
    const INTRO = { brain: '#guide' }[here];
    if (INTRO && part && store.get('mr-journey')) { let n = 0; const t = setInterval(() => { const g = document.querySelector(INTRO); if (g) g.style.display = 'none'; if (++n > 12) clearInterval(t); }, 150); }
    store.set('mr-journey', '1');
    // the tools' own drawers and panels were placed under their old, shorter bars: keep them below this one
    const H = parseInt(getComputedStyle(document.documentElement).getPropertyValue('--fl-h')) || 50;
    const SEL = 'body>*,aside,dialog,[role=dialog],[class*=drawer],[class*=modal],[class*=panel],[class*=card],[class*=sheet],[class*=toast]';
    const clear = () => document.querySelectorAll(SEL).forEach(el => {
      if (el.closest('.mrb')) return; const cs = getComputedStyle(el);
      if (cs.position !== 'fixed' && cs.position !== 'sticky') return;
      const top = parseFloat(cs.top);
      if (!(top >= 0 && top < H)) return;
      if (cs.position === 'fixed' && el.getBoundingClientRect().height < 60) return;   // small badges and toasts stay where they are
      el.style.setProperty('top', H + 'px', 'important');
      if (cs.position === 'fixed' && cs.bottom === '0px') el.style.setProperty('max-height', `calc(100vh - ${H}px)`, 'important');
    });
    clear(); new MutationObserver(() => { clearTimeout(clear.t); clear.t = setTimeout(clear, 120); }).observe(document.body, { childList: true, subtree: false, attributes: true, attributeFilter: ['class'] });
    document.addEventListener('click', () => setTimeout(clear, 60), true);
  }
  if (document.body) start(); else addEventListener('DOMContentLoaded', start);
})();
