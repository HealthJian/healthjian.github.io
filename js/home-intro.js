// One Markdown document. The optional English section starts on a line of its own.
(() => {
  const card = document.getElementById('home-intro');
  if (!card) return;
  const root = card.querySelector('.digital-garden');
  const help = card.querySelector('.intro-help');
  const language = () => document.body.classList.contains('en') ? 'en' : 'zh';
  let sections, failed = false;

  function render() {
    const lang = language();
    if (failed) {
      root.textContent = lang === 'en' ? 'Introduction unavailable.' : '暂时无法加载介绍。';
      help.hidden = false;
      return;
    }
    if (!sections) return;
    const key = sections[lang] ? lang : 'zh';
    root.lang = key;
    const source = sections[key];
    if (!window.marked || !window.DOMPurify?.isSupported) {
      root.textContent = source;
      root.style.whiteSpace = 'pre-wrap';
      return;
    }
    const content = DOMPurify.sanitize(marked.parse(source, {gfm:true}), {
      RETURN_DOM_FRAGMENT:true,
      ALLOWED_TAGS:['p','br','em','strong','del','a','ul','ol','li','blockquote','code','pre','hr','h1','h2','h3','h4','h5','h6'],
      ALLOWED_ATTR:['href','title','start'], ALLOW_DATA_ATTR:false, ALLOW_ARIA_ATTR:false
    });
    for (const link of content.querySelectorAll('a[href]')) {
      if (!['https:', 'http:', 'mailto:'].includes(link.protocol)) link.removeAttribute('href');
    }
    root.replaceChildren(content);
  }

  function library(src) {
    return new Promise(resolve => {
      const tag = document.createElement('script');
      tag.src = src;
      tag.onload = tag.onerror = resolve;
      document.head.append(tag);
    });
  }

  async function start() {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 9000);
    try {
      const res = await fetch(card.dataset.source, {cache:'no-cache', signal:controller.signal});
      if (!res.ok) throw new Error('Missing introduction');
      const raw = await res.text();
      const [zh,en] = raw.split(/^<!--\s*en\s*-->\s*$/im);
      if (!zh.trim() || /^\s*<!doctype html/i.test(zh)) throw new Error('Invalid introduction');
      sections = {zh:zh.trim(), en:en?.trim()};
      await Promise.all([library('js/vendor/marked-15.0.12.min.js'),library('js/vendor/purify.min.js')]);

    } catch {
      failed = true;
    } finally {
      clearTimeout(timer);
      render();
      root.setAttribute('aria-busy','false');
    }
  }
  window.addEventListener('sitewide-language-change', render);
  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver(entries => {
      if (entries.some(e => e.isIntersecting)) { observer.disconnect(); start(); }
    }, {rootMargin:'650px'});
    observer.observe(card);
  } else start();
})();
