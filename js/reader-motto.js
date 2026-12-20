// Compact particle lettering for the two Markdown readers.
(() => {
  const canvas = document.querySelector('.reader-motto');
  const btn = document.getElementById('md-sidebar-drawer-btn');
  const panel = document.getElementById('md-sidebar');
  if (!canvas || !btn || !panel) return;
  const ctx = canvas.getContext('2d');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let dots = [], frame = 0, start = 0, active = false;
  let pointer = null;
  function paint(now) {
    frame = 0;
    if (!active || document.hidden || panel.inert) return;
    const t = reduced.matches ? 1 : Math.min(1, (now - start) / 950);
    const spread = Math.pow(1 - t, 3);
    ctx.clearRect(0,0,canvas.clientWidth,canvas.clientHeight);
    ctx.fillStyle = document.body.classList.contains('dark-mode') ? '#abd4ef' : '#75624b';
    ctx.beginPath();
    for (const p of dots) {
      const dx = pointer ? p.x - pointer.x : 0, dy = pointer ? p.y - pointer.y : 0;
      const force = pointer ? Math.max(0,1 - Math.hypot(dx,dy)/36) ** 2 : 0;
      const x = p.x + spread*p.vx + dx*force, y = p.y + spread*p.vy + dy*force;
      ctx.moveTo(x+.68,y);
      ctx.arc(x,y,.68,0,2*Math.PI);
    }
    ctx.fill();
    if (t < 1) frame = requestAnimationFrame(paint);
  }
  function rebuild() {
    const en = document.body.classList.contains('en');
    panel.inert = btn.getAttribute('aria-expanded') === 'false';
    btn.title = en ? (panel.inert ? 'Show table of contents' : 'Hide table of contents') :
      (panel.inert ? '展开目录' : '收起目录');
    btn.setAttribute('aria-label',btn.title);
    cancelAnimationFrame(frame);
    frame = 0;
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!active || document.hidden || panel.inert || w < 120) return;
    canvas.width = 2*w;
    canvas.height = 2*h;
    ctx.setTransform(2,0,0,2,0,0);
    const lines = en ? ['Chasing dreams past','mountains and seas,','the road is long,','stride on boldly.'] :
      ['山海寻梦，不觉其远','前路迢迢，阔步而行'];
    ctx.font = en ? '600 15px Georgia, serif' : '600 '+Math.min(22,w/10)+'px "KaiTi",serif';
    ctx.textAlign='center';
    ctx.textBaseline='middle';
    lines.forEach((line,i)=>ctx.fillText(line,w/2+(i%2 ? 5 : -5),en ? 18+i*22 : 32+i*37,w-16));
    const data = ctx.getImageData(0,0,2*w,2*h).data;
    dots = [];
    for(let y=0;y<2*h;y+=3) for(let x=0;x<2*w;x+=3) {
      if (data[4*(y*2*w+x)+3]>85) dots.push({x:x/2,y:y/2,vx:Math.random()*50-25,vy:Math.random()*42-21});
    }
    pointer = null;
    start = performance.now();
    paint(start);
  }
  canvas.addEventListener('pointermove', e=>{
    if (reduced.matches || e.pointerType==='touch') return;
    pointer={x:e.offsetX,y:e.offsetY};
    if(!frame) frame=requestAnimationFrame(paint);
  });
  canvas.addEventListener('pointerleave',()=>{pointer=null;if(!frame) frame=requestAnimationFrame(paint)});
  const observer = new MutationObserver(rebuild);
  observer.observe(document.body,{attributes:true,attributeFilter:['class']});
  observer.observe(btn,{attributes:true,attributeFilter:['aria-expanded']});
  document.addEventListener('visibilitychange',rebuild);
  new IntersectionObserver(([entry])=>{active=entry.isIntersecting;rebuild()}).observe(canvas);
  new ResizeObserver(rebuild).observe(canvas);
  rebuild();
})();
