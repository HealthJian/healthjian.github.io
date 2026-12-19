/**
 * 更新日志页面交互脚本
 * 作者: HealthJian
 * 日期: 2025-05-19
 * 描述: 为更新日志页面提供交互增强功能
 */

// 当文档加载完成后执行
document.addEventListener('DOMContentLoaded', function() {
  initChangelogViewSwitch();

  // 创建滚动到顶部按钮
  const scrollTopBtn = document.createElement('div');
  scrollTopBtn.className = 'scroll-top';
  scrollTopBtn.innerHTML = '<i class="fas fa-arrow-up"></i>';
  document.body.appendChild(scrollTopBtn);
  
  // 监听滚动事件
  window.addEventListener('scroll', function() {
    if (window.pageYOffset > 300) {
      scrollTopBtn.classList.add('visible');
    } else {
      scrollTopBtn.classList.remove('visible');
    }
  });
  
  // 点击事件
  scrollTopBtn.addEventListener('click', function() {
    window.scrollTo({
      top: 0,
      behavior: 'smooth'
    });
  });
  
  initTimelineDetailsToggle();
  const nav = document.querySelector('.release-nav');
  const menu = document.getElementById('release-menu');
  function closeMenu() { menu.setAttribute('aria-expanded','false'); nav.classList.remove('open'); }
  menu.onclick = () => menu.setAttribute('aria-expanded', String(nav.classList.toggle('open')));
  document.addEventListener('click', e => { if (!nav.contains(e.target)) closeMenu(); });
  document.addEventListener('keydown', e => { if(e.key === 'Escape') closeMenu(); });
  const controls = nav.querySelectorAll('[data-theme],[data-lang]');
  function sync() {
    const theme = document.body.classList.contains('dark-mode') ? 'night' : 'day';
    controls.forEach(b => {
      const active = b.dataset.theme === theme || b.dataset.lang === getCurrentLangForTimeline();
      b.classList.toggle('active',active);
      b.setAttribute('aria-pressed',String(active));
    });
  }
  controls.forEach(b => b.onclick = () => {
    if (!b.classList.contains('active')) document.getElementById(b.dataset.theme ? 'theme-toggle' : 'lang-toggle').click();
    sync();
  });
  sync();
  new MutationObserver(sync).observe(document.body,{attributes:true,attributeFilter:['class']});
});

function initChangelogViewSwitch() {
  const tabs = document.querySelectorAll('.changelog-view-tab');
  const panels = document.querySelectorAll('[data-changelog-view-panel]');
  if (!tabs.length || !panels.length) return;

  const opened = new Set();
  function switchView(view) {
    document.querySelector('.changelog-header').hidden = view === 'journey';
    tabs.forEach(tab => {
      const isActive = tab.getAttribute('data-changelog-view') === view;
      tab.classList.toggle('active', isActive);
      tab.setAttribute('aria-selected', isActive ? 'true' : 'false');
    });

    panels.forEach(panel => {
      panel.hidden = panel.getAttribute('data-changelog-view-panel') !== view;
    });

    if (!opened.has(view)) {
      opened.add(view);
      document.dispatchEvent(new Event('open-' + view));
      if(view === 'feedback') {
        const placeholder = document.getElementById('lazy-feedback');
        const embed = document.createElement('script');
        for(const a of placeholder.attributes) if(a.name.startsWith('data-')) embed.setAttribute(a.name,a.value);
        embed.dataset.theme = document.body.classList.contains('dark-mode') ? 'dark_dimmed' : 'light';
        embed.dataset.lang = getCurrentLangForTimeline() === 'zh' ? 'zh-CN' : 'en';
        embed.crossOrigin = 'anonymous';
        embed.src = placeholder.dataset.src;
        placeholder.replaceWith(embed);
      }
    }
    if (view === 'journey') {
      requestAnimationFrame(() => window.dispatchEvent(new Event('resize')));
    }
  }

  tabs.forEach(tab => {
    tab.addEventListener('click', () => {
      switchView(tab.getAttribute('data-changelog-view'));
    });
  });

  tabs.forEach((tab,i) => tab.addEventListener('keydown', e => {
    const step = {ArrowLeft:-1,ArrowRight:1}[e.key];
    if(!step) return;
    e.preventDefault();
    const target = tabs[(i+step+tabs.length)%tabs.length];
    target.focus();
    target.click();
  }));
  switchView(location.hash === '#journey' ? 'journey' : 'logs');
}

function getCurrentLangForTimeline() {
  return document.body.classList.contains('en') ? 'en' : 'zh';
}

function getTimelineToggleLabel(isExpanded, lang) {
  if (lang === 'en') {
    return isExpanded ? 'Collapse' : 'View Details';
  }
  return isExpanded ? '收起详情' : '展开详情';
}

function refreshArchiveGroupHeightFromChild(child) {
  const archiveBody = child.closest('.archive-group-items');
  if (!archiveBody || archiveBody.classList.contains('collapsed')) return;

  requestAnimationFrame(() => {
    archiveBody.style.maxHeight = archiveBody.scrollHeight + 'px';
  });
}

function initTimelineDetailsToggle() {
  const timelineItems = document.querySelectorAll('.timeline-item');
  if (!timelineItems.length) return;

  timelineItems.forEach((item, index) => {
    const content = item.querySelector('.timeline-content');
    const list = content ? content.querySelector('ul') : null;
    if (!content || !list) return;

    // 避免重复初始化
    if (content.querySelector('.timeline-toggle-btn')) return;

    const details = document.createElement('div');
    details.className = 'timeline-details is-collapsed';
    details.id = `timeline-details-${index}`;
    details.appendChild(list);
    content.appendChild(details);

    const toggleBtn = document.createElement('button');
    toggleBtn.type = 'button';
    toggleBtn.className = 'timeline-toggle-btn';
    toggleBtn.setAttribute('aria-expanded', 'false');
    toggleBtn.setAttribute('aria-controls', details.id);

    const textSpan = document.createElement('span');
    textSpan.className = 'timeline-toggle-text';
    const icon = document.createElement('i');
    icon.className = 'fas fa-chevron-down';

    toggleBtn.appendChild(textSpan);
    toggleBtn.appendChild(icon);
    content.appendChild(toggleBtn);

    function syncToggleLabel() {
      const isExpanded = details.classList.contains('is-expanded');
      const lang = getCurrentLangForTimeline();
      textSpan.textContent = getTimelineToggleLabel(isExpanded, lang);
      icon.className = isExpanded ? 'fas fa-chevron-up' : 'fas fa-chevron-down';
      toggleBtn.setAttribute('aria-expanded', isExpanded ? 'true' : 'false');
    }

    toggleBtn.addEventListener('click', function() {
      const isExpanded = details.classList.contains('is-expanded');
      details.classList.toggle('is-expanded', !isExpanded);
      details.classList.toggle('is-collapsed', isExpanded);
      syncToggleLabel();
      refreshArchiveGroupHeightFromChild(details);
    });

    details.addEventListener('transitionend', function(event) {
      if (event.propertyName === 'max-height') {
        refreshArchiveGroupHeightFromChild(details);
      }
    });

    // 默认收起（显示摘要）
    if(index === 0) details.className = 'timeline-details is-expanded';
    syncToggleLabel();
    item._syncTimelineToggleLabel = syncToggleLabel;
  });

  // 监听语言切换（body class 变化）后刷新按钮文案
  const langObserver = new MutationObserver(() => {
    timelineItems.forEach(item => {
      if (typeof item._syncTimelineToggleLabel === 'function') {
        item._syncTimelineToggleLabel();
      }
    });
  });

  langObserver.observe(document.body, {
    attributes: true,
    attributeFilter: ['class']
  });
}

// 根据页面滚动位置添加淡入效果
window.addEventListener('scroll', function() {
  const timelineItems = document.querySelectorAll('.timeline-item');
  const windowHeight = window.innerHeight;
  
  timelineItems.forEach(item => {
    const itemPosition = item.getBoundingClientRect().top;
    
    // 当元素即将进入视口时添加显示效果
    if (itemPosition < windowHeight - 100) {
      item.classList.add('show');
    }
  });
});

// Read directly from the bilingual release archive. Keep same-day entries distinct.
document.addEventListener('open-journey', () => {
  const panel = document.querySelector('#journey');
  const years = panel.querySelector('.journey-years');
  const order = panel.querySelector('.journey-order');
  const list = panel.querySelector('ol');
  const more = panel.querySelector('.journey-more');
  const range = document.querySelector('#journey-range');
  const rows = [...document.querySelectorAll('.changelog-timeline .timeline-item')].map(item => ({
    item, date:item.querySelector('.timeline-date').textContent.trim(),
    version:item.querySelector('.release-version')?.textContent || ''
  })).sort((a,b) => b.date.localeCompare(a.date));
  let year = '', oldest = false, limit = 6;
  const expanded = new Set();
  const create = (tag,text) => {
    const el = document.createElement(tag);
    if (text) el.textContent = text;
    return el;
  };
  for (const key of ['', ...new Set(rows.map(r => r.date.slice(0,4)))]) {
    const button = create('button',key);
    button.type = 'button';
    button.dataset.year = key;
    button.onclick = () => { year = key; limit = 6; draw(); };
    years.append(button);
  }

  function draw() {
    const en = getCurrentLangForTimeline() === 'en';
    const translate = el => el?.getAttribute(en ? 'data-en' : 'data-zh') || el?.textContent.trim() || '';
    const selected = rows.filter(row => row.date.startsWith(year));
    if (oldest) selected.reverse();
    range.textContent = rows.at(-1).date.slice(0,4) + ' — ' + rows[0].date.slice(0,4) +
      '   /   ' + (en ? rows.length + ' updates' : rows.length + ' 次更新');
    years.firstChild.textContent = en ? 'All' : '全部';
    for(const btn of years.children) btn.setAttribute('aria-pressed',String(btn.dataset.year === year));
    order.textContent = oldest ? (en ? '↑ Oldest first' : '↑ 从最早开始') : (en ? '↓ Newest first' : '↓ 从最新开始');
    list.replaceChildren();
    for(const row of selected.slice(0,limit)) {
      const {item,date,version} = row;
      const entry = create('li');
      const time = create('time',date);
      time.dateTime = date;
      const details = create('details');
      const summary = create('summary');
      const title = create('h2',translate(item.querySelector('h2')));
      if(version) title.prepend(create('small',version));
      summary.append(title);
      const lead = translate(item.querySelector('.timeline-content > p'));
      if (lead) summary.append(create('p',lead));
      const changes = create('ul');
      for (const line of item.querySelectorAll('.timeline-content li')) {
        const label = line.querySelector('strong[data-zh]');
        const change = create('li');
        if (label) change.append(create('strong',translate(label)), ' ',translate(line.querySelector('span')));
        else change.textContent = translate(line);
        changes.append(change);
      }
      details.append(summary,changes);
      details.open = expanded.has(item);
      details.ontoggle = () => {
        if(details.isConnected) details.open ? expanded.add(item) : expanded.delete(item);
      };
      entry.append(time,details);
      list.append(entry);
    }
    more.hidden = limit >= selected.length;
    more.textContent = (en ? 'Show more' : '继续浏览') + ' · ' + list.children.length + ' / ' + selected.length;
  }
  order.onclick = () => { oldest = !oldest; limit = 6; draw(); };
  more.onclick = () => {
    const next = limit;
    limit += 6;
    draw();
    list.children[next]?.querySelector('summary').focus({preventScroll:true});
  };
  window.addEventListener('sitewide-language-change',draw);
  draw();
}, {once:true});

// ========== 月度归档分组 ==========
(function() {
  function initArchiveGroups() {
    const timeline = document.querySelector('.changelog-timeline');
    if (!timeline) return;
    const items = Array.from(timeline.querySelectorAll(':scope > .timeline-item'));
    if (!items.length) return;

    const MONTH_NAMES_ZH = ['1月','2月','3月','4月','5月','6月','7月','8月','9月','10月','11月','12月'];
    const MONTH_NAMES_EN = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];

    const groups = new Map();
    items.forEach(item => {
      const dateText = item.querySelector('.timeline-date')?.textContent.trim() || '';
      const match = dateText.match(/^(\d{4})-(\d{2})/);
      const key = match ? `${match[1]}-${match[2]}` : 'other';
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(item);
    });


    groups.forEach((groupItems, key) => {
      const wrapper = document.createElement('div');
      wrapper.className = 'archive-group';
      wrapper.setAttribute('data-ym', key);

      const header = document.createElement('button');
      header.className = 'archive-group-header';

      const toggle = document.createElement('span');
      toggle.className = 'archive-group-toggle';
      toggle.innerHTML = '<i class="fas fa-chevron-down"></i>';

      const label = document.createElement('span');
      label.className = 'archive-group-label';
      const [y, m] = key.split('-');
      const mi = parseInt(m, 10) - 1;
      label.setAttribute('data-zh', `${y} 年 ${MONTH_NAMES_ZH[mi]}`);
      label.setAttribute('data-en', `${MONTH_NAMES_EN[mi]} ${y}`);
      const lang = getCurrentLangForTimeline();
      label.textContent = lang === 'en' ? `${MONTH_NAMES_EN[mi]} ${y}` : `${y} 年 ${MONTH_NAMES_ZH[mi]}`;

      const count = document.createElement('span');
      count.className = 'archive-group-count';
      const countZh = `${groupItems.length} 条`;
      const countEn = groupItems.length === 1 ? '1 entry' : `${groupItems.length} entries`;
      count.setAttribute('data-zh', countZh);
      count.setAttribute('data-en', countEn);
      count.textContent = lang === 'en' ? countEn : countZh;

      header.appendChild(toggle);
      header.appendChild(label);
      header.appendChild(count);

      const body = document.createElement('div');
      body.className = 'archive-group-items';

      const firstItem = groupItems[0];
      timeline.insertBefore(wrapper, firstItem);
      wrapper.appendChild(header);
      wrapper.appendChild(body);
      groupItems.forEach(it => body.appendChild(it));

      const shouldCollapse = key !== groups.keys().next().value;
      header.setAttribute('aria-expanded', String(!shouldCollapse));
      if (shouldCollapse) {
        header.classList.add('collapsed');
        body.classList.add('collapsed');
        body.style.maxHeight = '0px';
      } else {
        body.style.maxHeight = body.scrollHeight + 'px';
      }

      header.addEventListener('click', () => {
        const isCollapsed = header.classList.contains('collapsed');
        header.setAttribute('aria-expanded',String(isCollapsed));
        if (isCollapsed) {
          header.setAttribute('aria-expanded','true');
          header.classList.remove('collapsed');
          body.classList.remove('collapsed');
          body.style.maxHeight = body.scrollHeight + 'px';
        } else {
          header.classList.add('collapsed');
          body.style.maxHeight = body.scrollHeight + 'px';
          requestAnimationFrame(() => {
            body.style.maxHeight = '0px';
            body.classList.add('collapsed');
          });
        }
      });
    });

    const langObs = new MutationObserver(() => {
      const lang = getCurrentLangForTimeline();
      timeline.querySelectorAll('.archive-group-label').forEach(el => {
        el.textContent = el.getAttribute(`data-${lang}`) || el.getAttribute('data-zh');
      });
      timeline.querySelectorAll('.archive-group-count').forEach(el => {
        el.textContent = el.getAttribute(`data-${lang}`) || el.getAttribute('data-zh');
      });
    });
    langObs.observe(document.body, { attributes: true, attributeFilter: ['class'] });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initArchiveGroups);
  } else {
    initArchiveGroups();
  }
})();

// ========== 全文搜索 ==========
(function() {
  function initChangelogSearch() {
    const input = document.getElementById('changelogSearch');
    const clearBtn = document.getElementById('changelogSearchClear');
    const statsEl = document.getElementById('changelogSearchStats');
    const countEl = document.getElementById('changelogSearchCount');
    if (!input) return;

    let debounceTimer = null;

    function getSearchableText(item) {
      return [item.querySelector('.timeline-date'), item.querySelector('.timeline-content')]
        .map(node => node?.textContent || '').join(' ').toLowerCase();
    }

    function escapeRegExp(str) {
      return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    }

    function highlightText(node, regex) {
      if (node.nodeType === 3) {
        const text = node.textContent;
        regex.lastIndex = 0;
        if (!regex.test(text)) return;
        const frag = document.createDocumentFragment();
        let lastIdx = 0;
        text.replace(regex, (match, offset) => {
          if (offset > lastIdx) frag.appendChild(document.createTextNode(text.slice(lastIdx, offset)));
          const mark = document.createElement('mark');
          mark.className = 'changelog-highlight';
          mark.textContent = match;
          frag.appendChild(mark);
          lastIdx = offset + match.length;
        });
        if (lastIdx < text.length) frag.appendChild(document.createTextNode(text.slice(lastIdx)));
        node.parentNode.replaceChild(frag, node);
      } else if (node.nodeType === 1 && node.tagName !== 'MARK') {
        Array.from(node.childNodes).forEach(child => highlightText(child, regex));
      }
    }

    function clearHighlights() {
      document.querySelectorAll('.changelog-highlight').forEach(mark => {
        const parent = mark.parentNode;
        parent.replaceChild(document.createTextNode(mark.textContent), mark);
        parent.normalize();
      });
    }

    function doSearch() {
      const keyword = input.value.trim();
      clearHighlights();
      const allItems = document.querySelectorAll('.changelog-timeline .timeline-item');
      const allGroups = document.querySelectorAll('.changelog-timeline .archive-group');

      if (!keyword) {
        clearBtn.style.display = 'none';
        statsEl.style.display = 'none';
        allItems.forEach(it => it.classList.remove('search-hidden'));
        allGroups.forEach(g => g.classList.remove('search-hidden'));
        return;
      }

      clearBtn.style.display = '';
      const lowerKw = keyword.toLowerCase();
      const regex = new RegExp(escapeRegExp(keyword), 'gi');
      let matchCount = 0;

      allItems.forEach(item => {
        const text = getSearchableText(item);
        const exactVersion = /^v?\d+\.\d+\.\d+$/.test(lowerKw) &&
          document.getElementById('v' + lowerKw.replace(/^v/,'').replaceAll('.','-'));
        if (exactVersion ? item === exactVersion : text.includes(lowerKw)) {
          item.classList.remove('search-hidden');
          matchCount++;
          const content = item.querySelector('.timeline-content');
          if (content) highlightText(content, regex);
          const dateEl = item.querySelector('.timeline-date');
          if (dateEl) highlightText(dateEl, regex);
          const details = item.querySelector('.timeline-details');
          if (details && details.classList.contains('is-collapsed')) {
            details.classList.remove('is-collapsed');
            details.classList.add('is-expanded');
            if (typeof item._syncTimelineToggleLabel === 'function') item._syncTimelineToggleLabel();
          }
        } else {
          item.classList.add('search-hidden');
        }
      });

      allGroups.forEach(group => {
        const visibleItems = group.querySelectorAll('.timeline-item:not(.search-hidden)');
        if (visibleItems.length === 0) {
          group.classList.add('search-hidden');
        } else {
          group.classList.remove('search-hidden');
          const header = group.querySelector('.archive-group-header');
          const body = group.querySelector('.archive-group-items');
          if (header && header.classList.contains('collapsed')) {
            header.setAttribute('aria-expanded','true');
          header.classList.remove('collapsed');
            body.classList.remove('collapsed');
            body.style.maxHeight = body.scrollHeight + 'px';
          }
        }
      });

      const lang = getCurrentLangForTimeline();
      if (lang === 'en') {
        countEl.textContent = `Found ${matchCount} result${matchCount !== 1 ? 's' : ''}`;
      } else {
        countEl.textContent = `找到 ${matchCount} 条匹配结果`;
      }
      statsEl.style.display = matchCount >= 0 ? '' : 'none';
    }

    input.addEventListener('input', () => {
      clearTimeout(debounceTimer);
      debounceTimer = setTimeout(doSearch, 250);
    });

    clearBtn.addEventListener('click', () => {
      input.value = '';
      doSearch();
      input.focus();
    });

    function syncSearchLanguage() {
      const lang = getCurrentLangForTimeline();
      input.placeholder = lang === 'en'
        ? input.getAttribute('data-placeholder-en')
        : input.getAttribute('data-placeholder-zh');
      if (input.value.trim()) doSearch();
    }
    syncSearchLanguage();
    const langObs = new MutationObserver(syncSearchLanguage);
    langObs.observe(document.body, { attributes: true, attributeFilter: ['class'] });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initChangelogSearch);
  } else {
    initChangelogSearch();
  }
})();

// ========== Giscus 主题 & 语言同步 ==========
(function() {
  function getGiscusTheme() {
    return document.body.classList.contains('dark-mode') ? 'dark_dimmed' : 'light';
  }

  function getGiscusLang() {
    return getCurrentLangForTimeline() === 'en' ? 'en' : 'zh-CN';
  }

  function sendGiscusMessage(msg) {
    const iframe = document.querySelector('iframe.giscus-frame');
    if (!iframe) return;
    iframe.contentWindow.postMessage({ giscus: msg }, 'https://giscus.app');
  }

  function syncGiscusTheme() {
    sendGiscusMessage({ setConfig: { theme: getGiscusTheme() } });
  }

  function syncGiscusLang() {
    sendGiscusMessage({ setConfig: { lang: getGiscusLang() } });
  }

  function initGiscusSync() {
    const themeBtn = document.getElementById('theme-toggle');
    if (themeBtn) {
      themeBtn.addEventListener('click', () => {
        setTimeout(syncGiscusTheme, 100);
      });
    }

    const observer = new MutationObserver((mutations) => {
      for (const m of mutations) {
        if (m.attributeName === 'class') {
          syncGiscusTheme();
          syncGiscusLang();
          break;
        }
      }
    });
    observer.observe(document.body, { attributes: true, attributeFilter: ['class'] });

    window.addEventListener('message', (e) => {
      if (e.origin !== 'https://giscus.app') return;
      if (!(typeof e.data === 'object' && e.data.giscus)) return;
      if (e.data.giscus.discussion) {
        syncGiscusTheme();
        syncGiscusLang();
      }
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initGiscusSync);
  } else {
    initGiscusSync();
  }
})();
