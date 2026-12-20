/* HealthJian 2.4 — shared shell. Existing page controllers keep their own state. */
(() => {
  'use strict';
  const script = document.currentScript;
  const root = new URL('../', script.src);
  const kind = document.documentElement.dataset.hj;
  const old = document.querySelector('.site-header .navbar,.release-nav,.mdx-navbar,.navbar');
  if (!getComputedStyle(document.documentElement).getPropertyValue("--hj-font") || !kind || !old || document.querySelector('.hj-nav')) return;
  const entries = [
    ['home','index.html','首页','Home'],
    ['blog','pages/blog.html','博客','Blog'],
    ['projects','pages/project/project.html','项目','Projects'],
    ['links','pages/links.html','链接','Links'],
    ['about','pages/about.html','关于','About'],
    ['resume','resume/src/common.html','简历','Résumé'],
    ['categories','pages/categories.html','文章分类','Categories'],
    ['log','pages/changelog.html','更新日志','Changelog'],
    ['leisure','pages/blog/noval/novel.html','娱乐与休闲','Leisure'],
    ['gallery','pages/project/personalgallery.html','个人图集','Gallery'],
    ['data','pages/project/datacenter.html','数据中心','Data center'],
    ['demo','pages/demo/index.html','实验演示','Demos']
  ];
  const external = [
    ['github','https://github.com/CaiNiaojian','GitHub','GitHub'],
    ['email','mailto:gaojian1573@foxmail.com','邮件联系','Email'],
    ['steam','https://steamcommunity.com/profiles/76561199031176587/','Steam','Steam']
  ];
  const active = ({reader:'blog',post:'blog',novel:'leisure'})[kind] || kind;
  const create = (tag,cls) => {
    const el = document.createElement(tag);
    if (cls) el.className = cls;
    return el;
  };
  const localized = [];
  const label = (el,zh,en,attr) => {
    localized.push(lang => {
      const value = lang === 'en' ? en : zh;
      if (attr) el.setAttribute(attr,value);
      else el.textContent = value;
    });
    return el;
  };
  const icon = path => {
    const svg = document.createElementNS('http://www.w3.org/2000/svg','svg');
    svg.setAttribute('aria-hidden','true');
    svg.setAttribute('viewBox','0 0 24 24');
    const p = document.createElementNS(svg.namespaceURI,'path');
    p.setAttribute('d',path);
    svg.append(p);
    return svg;
  };
  const icons = {
    day:'M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0 M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5',
    night:'M21 13A9 9 0 1 1 11 3a7.5 7.5 0 0 0 10 10Z',
    menu:'M3 4h7v6H3zM14 4h7v6h-7zM3 14h7v6H3zM14 14h7v6h-7z',
    close:'M5 5l14 14M19 5 5 19',
    email:'M3 5h18v14H3zM3 6l9 7 9-7',
    github:'M9 21v-4c-4 1-4-2-6-2m12 6v-4c0-1-.3-1.7-1-2 4-.4 7-2 7-7 0-1.4-.5-2.5-1.5-3.5.3-1 .3-2-.1-3-1.5 0-3 .7-4.2 1.5Q12 2 8.8 3C7.6 2.2 6 1.5 4.6 1.5q-.6 1.5-.1 3C3.5 5.5 3 6.6 3 8c0 5 3 6.6 7 7-.7.3-1 1-1 2'
  };
  function link([key,url,zh,en],symbol=false) {
    const a = create('a');
    a.href = new URL(url,root).href;
    if (key === active) a.setAttribute('aria-current',url === location.pathname.slice(1)?'page':'location');
    if (url.startsWith('https:')) { a.target='_blank'; a.rel='noopener'; }
    if(symbol) { a.append(icon(icons[key])); label(a,zh,en,'aria-label'); }
    else label(a,zh,en);
    return a;
  }
  function brand() {
    const a = create('a','hj-brand');
    a.href = root.href;
    a.setAttribute('aria-label','HealthJian Blog');
    const img = create('img');
    img.alt=''; img.width=34; img.height=34;
    const text=create('strong'); text.textContent='HealthJian';
    a.append(img,text);
    return a;
  }
  const nav = create('nav','hj-nav');
  label(nav,'主导航','Main navigation','aria-label');
  const primary=create('div','hj-primary');
  primary.append(...entries.slice(0,6).map(row=>link(row)));
  const social=create('div','hj-social');
  social.append(link(external[0],true),link(external[1],true));
  const button=(zh,en,path) => {
    const b=label(create('button'),zh,en,'aria-label');
    b.type='button';
    if(path) b.append(icon(path));
    return b;
  };
  const theme=create('div','hj-segment'),language=create('div','hj-segment');
  const choices=[];
  function option(group,key,value,zh,en,text) {
    const b=button(zh,en,icons[value]);
    if(text) b.textContent=text;
    b.dataset[key]=value;
    b.onclick=()=>{
      if(b.getAttribute('aria-pressed')==='true') return;
      const isTheme=key==='hjTheme';
      const selector=isTheme ? '[data-theme="'+value+'"]' : '[data-lang="'+value+'"]';
      // Forward to the original handlers: particles, code highlighting, translations and filters.
      const control=old.querySelector(selector) || document.getElementById(isTheme?'theme-toggle':'lang-toggle');
      control?.click();
      sync();
    };
    choices.push([b,key,value]);
    group.append(b);
  }
  option(theme,'hjTheme','day','日间模式','Light mode');
  option(theme,'hjTheme','night','夜间模式','Dark mode');
  option(language,'hjLang','zh','中文','Chinese','中');
  option(language,'hjLang','en','英文','English','EN');
  const open=button('站点菜单','Site menu',icons.menu);
  open.id='hj-menu';open.setAttribute('aria-haspopup','dialog');open.setAttribute('aria-controls','hj-dialog');
  open.setAttribute('aria-expanded','false');
  nav.append(brand(),primary,social,theme,language,open);
  const dialog=create('dialog','hj-dialog');
  dialog.id='hj-dialog';dialog.setAttribute('aria-labelledby','hj-menu-title');
  const bar=create('div','hj-bar');
  const title=label(create('h2'),'站点导航','Explore');
  title.id='hj-menu-title';
  const close=button('关闭','Close',icons.close);
  close.id='hj-close';close.autofocus=true;
  bar.append(title,close);
  const grid=create('div','hj-menu-grid');
  grid.append(...entries.map(row=>link(row)));
  const contacts=create('div','hj-contacts');
  contacts.append(...external.map(row=>link(row)));
  dialog.append(bar,grid,contacts);
  open.onclick=()=>{dialog.showModal();open.setAttribute('aria-expanded','true')};
  close.onclick=()=>dialog.close();
  dialog.onclose=()=>{ open.setAttribute('aria-expanded','false');open.focus({preventScroll:true}); };
  dialog.onclick=e=>{
    const bounds=dialog.getBoundingClientRect();
    if(e.target===dialog && (e.clientX<bounds.left || e.clientX>bounds.right || e.clientY<bounds.top || e.clientY>bounds.bottom)) dialog.close();
  };

  const foot=create('footer','hj-foot');
  const content=create('div','hj-foot-inner');
  const info=create('div','hj-signature');
  info.append(brand());
  const copy=create('small');
  copy.textContent='© 2025–'+new Date().getFullYear()+' CaiNiaojian & HealthJian';
  info.append(copy);
  const previous=document.querySelector('footer');
  const clock=previous?.querySelector('.footer-clock-section');
  if(clock) info.append(clock);
  const back=previous?.querySelector('#post-back-link');
  if(back) info.append(back);
  content.append(info);
  for (const [zh,en,items] of [
    ['阅读','Read',[entries[1],entries[6],entries[8],entries[7]]],
    ['探索','Explore',[entries[2],entries[9],entries[10],entries[11]]],
    ['联系','Connect',[entries[4],entries[3],entries[5],...external]]
  ]) {
    const group=create('div','hj-col');
    group.append(label(create('strong'),zh,en),...items.map(row=>link(row)));
    content.append(group);
  }
  const up=label(create('button','hj-up'),'回到顶部 ↑','Back to top ↑');
  up.type='button';up.onclick=()=>{window.scrollTo({top:0,behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});nav.querySelector('a').focus({preventScroll:true})};
  info.append(up);
  foot.append(content);
  function sync(){
    const dark=document.body.classList.contains('dark-mode');
    const lang=document.body.classList.contains('en')?'en':'zh';
    for(const set of localized) set(lang);
    for(const [b,key,v] of choices) b.setAttribute('aria-pressed',String(v===(key==='hjTheme'?(dark?'night':'day'):lang)));
    for(const section of [nav,foot]) {
      const logo=section.querySelector('.hj-brand img');
      const src=new URL('images/'+(dark?'crycat_night.avif':'githubherofigureimage.png'),root).href;
      if(logo.src!==src)logo.src=src;
    }
  }
  sync();
  new MutationObserver(sync).observe(document.body,{attributes:true,attributeFilter:['class']});
  old.closest('.site-header,.mdx-navbar-wrap')?.classList.add('hj-original');
  old.classList.add('hj-original');
  document.body.prepend(nav,dialog);
  if(previous) previous.replaceWith(foot);
  else document.body.append(foot);
  document.documentElement.classList.add('hj-ready');
})();
