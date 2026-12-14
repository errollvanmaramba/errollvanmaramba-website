export function setupScramble(reduce) {
  // The real text stays selectable and accessible. A temporary canvas displays
  // shuffled glyphs over highlighted ranges without moving surrounding text.
  if (!window.Highlight || !window.CSS?.highlights || !window.IntersectionObserver || reduce.matches) return;
  const exclude = 'script, style, input, textarea, [role="status"], [role="alert"], .skip, .sr, .field-error, .matched-terms, [id^="review-"], .chat-address, [contenteditable]';
  const alpha = 'ABCDEFGHKNORSTUVXYZ';
  const symbols = '×#%+';
  const painted = new Highlight();
  CSS.highlights.set('evm-reveal', painted);
  const active = new Map();
  const last = new WeakMap();
  let frame = 0;
  const fine = matchMedia('(hover:hover) and (pointer:fine)');

  function finish(element) {
    const state = active.get(element);
    if (!state) return;
    state.glyphs.forEach(g => painted.delete(g.range));
    state.canvas.remove();
    if (state.relative) element.classList.remove('scramble-relative');
    active.delete(element);
  }
  function clear() {
    for (const element of active.keys()) finish(element);
  }
  function paint(now) {
    frame = 0;
    for (const [el,state] of active) {
      const {start,ctx,glyphs,duration,canvas} = state;
      if (!canvas.isConnected || now - start > duration || reduce.matches || !el.getClientRects().length) {
        finish(el);
        continue;
      }
      if (now < start || now - state.previous < 38) continue;
      state.previous = now;
      ctx.clearRect(0,0,canvas.width,canvas.height);
      const progress = (now - start) / duration;
      for (const g of glyphs) {
        if (progress < g.on || progress >= g.off) {
          if (g.visible) { painted.delete(g.range); g.visible = false; }
          continue;
        }
        if (!g.visible) { painted.add(g.range); g.visible = true; }
        const chars = g.numeric ? symbols : alpha;
        const ch = chars[Math.floor(Math.random() * chars.length)];
        ctx.fillText(g.lower ? ch.toLowerCase() : ch, g.x, g.y, g.width);
      }
    }
    if (active.size) frame = requestAnimationFrame(paint);
  }

  function play(el, replay = false) {
    if (reduce.matches || document.hidden || active.has(el) || !el.isConnected) return;
    const now = performance.now();
    if (now - (last.get(el) ?? -1000) < 850 || el.closest(exclude)) return;
    const parts = [...el.childNodes].filter(n=>n.nodeType === Node.TEXT_NODE && /[a-z0-9]/i.test(n.data));
    if (!parts.length) return;
    const style = getComputedStyle(el);
    const box = el.getBoundingClientRect();
    if (box.width < 2 || !box.height || box.bottom < 0 || box.top > innerHeight) return;
    const size = parseFloat(style.fontSize);
    const headline = size >= 30;
    const upper = style.textTransform === 'uppercase';
    const relative = style.position === 'static';
    const canvas = document.createElement('canvas');
    const scale = Math.min(2,devicePixelRatio);
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    canvas.className = 'scramble-paint';
    canvas.setAttribute('aria-hidden','true');
    if (relative) el.classList.add('scramble-relative');
    el.appendChild(canvas);
    const origin = canvas.getBoundingClientRect();
    const pad = Math.ceil(size * .21);
    const left = Math.floor(box.left-origin.left)-pad;
    const top = Math.floor(box.top-origin.top)-pad;
    const width = Math.ceil(box.width)+2*pad;
    const height = Math.ceil(box.height)+2*pad;
    canvas.style.cssText = `left:${left}px;top:${top}px;width:${width}px;height:${height}px`;
    canvas.width=Math.ceil(width*scale);
    canvas.height=Math.ceil(height*scale);
    ctx.scale(scale,scale);
    ctx.font = `${style.fontWeight} ${size}px ${style.fontFamily}`;
    ctx.fillStyle=style.color;
    ctx.textAlign='center';
    ctx.textBaseline='alphabetic';
    const fontMetrics = ctx.measureText('Mg');
    const baseline = (fontMetrics.fontBoundingBoxAscent - fontMetrics.fontBoundingBoxDescent) / 2 || size*.35;
    const glyphs = [];
    for (const part of parts) {
      for (const match of part.data.matchAll(/[a-z0-9]/ig)) {
        const range = new Range();
        range.setStart(part,match.index);
        range.setEnd(part,match.index+1);
        const b=range.getBoundingClientRect();
        if (!b.width || !b.height) continue;
        glyphs.push({
          range, x:b.left-origin.left-left+b.width/2, y:b.top-origin.top-top+b.height*.5+baseline,
          width:Math.max(1,b.width*.95), numeric:/\d/.test(match[0]), lower:!upper && /[a-z]/.test(match[0]),
        });
      }
    }
    const long = glyphs.length>32;
    glyphs.forEach((g,i) => {
      const x = i/Math.max(1,glyphs.length-1);
      const distance = headline ? Math.abs(2*x-1) : x;
      g.on = distance * (long ? .77 : .46);
      g.off = g.on + (long ? .18 : .44) + Math.random()*.05;
    });
    last.set(el,now);
    active.set(el,{canvas,ctx,glyphs,relative,previous:-100,
      start:performance.now(),duration:replay?245:headline?545:long?390:320});
    if (!frame) frame=requestAnimationFrame(paint);
  }
  const observer=new IntersectionObserver(entries=>{
    for (const entry of entries) {
      if (!entry.isIntersecting || entry.intersectionRect.height<1) continue;
      observer.unobserve(entry.target);
      const el=entry.target;
      const delay=el.closest('h1')?95:el.closest('.intro')?150:0;
      setTimeout(()=>play(el),delay);
    }
  }, {rootMargin:'0px 0px -4px 0px'});
  const watch = el => {
    if (!el.closest(exclude) && [...el.childNodes].some(n=>n.nodeType===3 && /[a-z0-9]/i.test(n.data))) observer.observe(el);
  };
  document.fonts.ready.then(()=>{
    if (reduce.matches) return;
    document.querySelectorAll('header *,main *,footer *,aside *,dialog *').forEach(watch);
  });
  document.addEventListener('pointerover',e=>{
    if (reduce.matches || !fine.matches || e.pointerType!=='mouse') return;
    const target=e.target.closest('nav a,.button,.line-link,.chat-launch,summary,.filters button,.focus-filters button');
    if (!target || target.contains(e.relatedTarget)) return;
    play(target,true);
    target.querySelectorAll('span:not(.job-date)').forEach(el=>play(el,true));
  });
  const changes = new MutationObserver(records=>{
    for (const record of records) {
      if ([...record.addedNodes].some(n=>n.nodeType===3)) watch(record.target);
    }
  });
  for (const el of document.querySelectorAll('#art-count,#art-type,#art-title,#all-projects span,#expand-jobs,#step-next span')) {
    changes.observe(el,{childList:true});
  }
  window.addEventListener('resize',clear,{passive:true});
  document.addEventListener('visibilitychange',clear);
  document.addEventListener('selectionchange',()=>{
    if (!getSelection()?.isCollapsed) clear();
  });
  reduce.addEventListener('change',()=>{ if(reduce.matches) clear(); });
}
