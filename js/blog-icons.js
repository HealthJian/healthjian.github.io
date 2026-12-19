// Only the five outlines actually used by the blog index.
function paintBlogIcons() {
  const paths = {
    search: 'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0M15 15l6 6',
    list: 'M3 6h1m4 0h13M3 12h1m4 0h13M3 18h1m4 0h13',
    'layout-grid': 'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
    'arrow-right': 'M4 12h16m-7-7 7 7-7 7',
    'chevron-up': 'M5 16l7-7 7 7'
  };
  document.querySelectorAll('i[data-lucide]').forEach(icon => {
    const svg = document.createElementNS('http://www.w3.org/2000/svg','svg');
    const path = document.createElementNS(svg.namespaceURI,'path');
    path.setAttribute('d',paths[icon.dataset.lucide]);
    svg.append(path);
    for(const [k,v] of Object.entries({class:icon.className,viewBox:'0 0 24 24',fill:'none',stroke:'currentColor','stroke-width':2,'stroke-linecap':'round','stroke-linejoin':'round','aria-hidden':true})) svg.setAttribute(k,v);
    icon.replaceWith(svg);
  });
}
paintBlogIcons();
