// Start the parser early. Additional tools depend on the sanitized article.
const articleAssets = (() => {
  const pending = new Map();
  function script(url) {
    return new Promise((resolve,reject) => {
      const node = document.createElement('script');
      const timer = setTimeout(() => { node.remove(); reject(new Error(url)); }, 4000);
      node.onload = () => { clearTimeout(timer); resolve(); };
      node.onerror = () => { clearTimeout(timer); reject(new Error(url)); };
      if(url.endsWith('/katex.min.js')) {
        node.integrity = 'sha384-XjKyOOlGwcjNTAIQHIpgOno0Hl1YQqzUOEleOLALmuqehneUG+vnGctmUb0ZY0l8';
        node.crossOrigin = 'anonymous';
      }
      node.src = url;
      document.head.append(node);
    });
  }
  function load(name,primary,mirror) {
    if(window[name]) return Promise.resolve();
    if(!pending.has(name)) {
      pending.set(name,script(primary).catch(() => script(mirror)).catch(() => {
        pending.delete(name);
        console.warn('Using text fallback for ' + name);
      }));
    }
    return pending.get(name);
  }
  function style(id,url,disabled=false) {
    if(document.getElementById(id)) return;
    const link = document.createElement('link');
    if(id === 'article-katex') {
      link.integrity = 'sha384-n8MVd4RsNIU0tAv4ct0nTaAbDJwPJzDEaqSD1odI+WdtXRGWt2kTvGFasHpSy3SV';
      link.crossOrigin = 'anonymous';
    }
    Object.assign(link,{id,rel:'stylesheet',href:url,disabled});
    document.head.append(link);
  }
  const cdn = 'https://cdnjs.cloudflare.com/ajax/libs/';
  const npm = 'https://cdn.jsdelivr.net/npm/';
  const mirror = 'https://unpkg.com/';
  return {
    core:load('marked',cdn+'marked/2.1.3/marked.min.js',mirror+'marked@2.1.3/marked.min.js'),
    async enhance(root) {
      const jobs = [];
      if(root.querySelector('pre code')) {
        const dark = document.body.classList.contains('dark-mode');
        const base = cdn+'highlight.js/11.7.0/';
        style('hljs-light',base+'styles/atom-one-light.min.css',dark);
        style('hljs-dark',base+'styles/atom-one-dark.min.css',!dark);
        jobs.push(load('hljs',base+'highlight.min.js',mirror+'@highlightjs/cdn-assets@11.7.0/highlight.min.js'));
      }
      if(root.querySelector('.math-block,.math-inline')) {
        const base = 'katex@0.16.9/dist/katex.min.';
        style('article-katex',npm+base+'css');
        jobs.push(load('katex',npm+base+'js',mirror+base+'js'));
      }
      if(root.querySelector('pre.mermaid')) {
        const path = 'mermaid@10.9.0/dist/mermaid.min.js';
        jobs.push(load('mermaid',npm+path,mirror+path));
      }
      await Promise.all(jobs);
    }
  };
})();
