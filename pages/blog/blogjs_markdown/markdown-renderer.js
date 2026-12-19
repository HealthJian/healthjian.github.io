// Markdown渲染器模块
// 支持将Markdown文本渲染为HTML，并提供代码高亮和目录生成功能

class MarkdownRenderer {
    constructor() {
        this.tocItems = [];
        this.footnoteDefinitions = [];
        this._mermaidCounter = 0;
        this.currentLang = document.body.classList.contains('en') ? 'en' : 'zh';
        this.initializeRenderer();
        this.initializeMermaid();
    }

    // 初始化渲染器
    initializeRenderer() {
        // 检查是否已加载marked.js
        if (typeof marked === 'undefined') {
            console.warn('Marked.js未加载，将使用基础渲染功能');
            this.useBasicRenderer = true;
        } else {
            this.useBasicRenderer = false;
            this.configureMarked();
        }

        // 当前渲染的Markdown文件路径（用于图片相对路径修正）
        this.currentMarkdownFile = null;
    }

    // 初始化 Mermaid（仅配置，不触发渲染）
    initializeMermaid() {
        if (typeof mermaid !== 'undefined') {
            mermaid.initialize({
                startOnLoad: false,
                theme: document.body.classList.contains('dark-mode') ? 'dark' : 'default',
                securityLevel: 'strict',
                fontFamily: 'inherit'
            });
        }
    }

    // 渲染页面中所有 Mermaid 图表
    async renderMermaidDiagrams(container) {
        if (typeof mermaid === 'undefined') {
            console.warn('Mermaid 未加载，跳过图表渲染');
            return;
        }
        const nodes = container.querySelectorAll('pre.mermaid');
        if (nodes.length === 0) return;

        const isDark = document.body.classList.contains('dark-mode');
        mermaid.initialize({
            startOnLoad: false,
            theme: isDark ? 'dark' : 'default',
            securityLevel: 'strict',
            fontFamily: 'inherit'
        });

        try {
            await mermaid.run({ nodes: nodes });
            this.normalizeMermaidDiagramSize(container);
        } catch (err) {
            console.error('Mermaid 渲染失败:', err);
        }
    }

    // Mermaid 会给部分图表写入较小的内联 max-width，这里只在图表容器内放宽它。
    normalizeMermaidDiagramSize(container) {
        container.querySelectorAll('.mermaid-container svg').forEach(svg => {
            svg.style.width = '100%';
            svg.style.maxWidth = '100%';
            svg.style.height = '';
        });
    }

    // 配置marked.js
    configureMarked() {
        if (this.useBasicRenderer) return;

        // 配置marked选项
        marked.setOptions({
            langPrefix: 'hljs language-',
            breaks: true,
            gfm: true
        });

        // 自定义渲染器
        const renderer = new marked.Renderer();
        
        // 自定义标题渲染，生成目录（纯文本用于 slug / 目录，保留 HTML 用于正文标题）
        renderer.heading = (text, level) => {
            const plainText = String(text)
                .replace(/<[^>]+>/g, '')
                .replace(/&nbsp;/g, ' ')
                .replace(/&amp;/g, '&')
                .replace(/&lt;/g, '<')
                .replace(/&gt;/g, '>')
                .trim();
            const slug = this.generateSlug(plainText);

            this.tocItems.push({
                text: plainText,
                level: level,
                slug: slug
            });

            return `<h${level} id="${slug}">${text}</h${level}>`;
        };

        // 自定义代码块渲染
        renderer.code = (code, language) => {
            if (this.isSvgCodeBlock(code, language)) {
                return this.renderSvgCodeBlock(code);
            }

            // Mermaid 图表：输出占位容器，后续由 mermaid.run() 渲染
            if (language && language.toLowerCase() === 'mermaid') {
                const id = 'mermaid-' + (++this._mermaidCounter);
                return `<div class="mermaid-container"><pre class="mermaid" id="${id}">${this.escapeHtml(code)}</pre></div>`;
            }

            const validLang = language && /^[\w+-]+$/.test(language) && (!window.hljs || hljs.getLanguage(language)) ? language : 'plaintext';
            const highlightedCode = window.hljs ? hljs.highlight(code, { language: validLang }).value : this.escapeHtml(code);
            
            return `<div class="code-block">
                <div class="code-header">
                    <span class="code-language">${validLang}</span>
                    <button class="copy-code-btn" type="button" title="复制代码">
                        <i class="fas fa-copy"></i>
                    </button>
                </div>
                <pre><code class="${window.hljs ? 'hljs ' : ''}language-${validLang}">${highlightedCode}</code></pre>
            </div>`;
        };

        // 自定义表格渲染
        renderer.table = (header, body) => {
            return `<div class="table-wrapper">
                <table class="markdown-table">
                    <thead>${header}</thead>
                    <tbody>${body}</tbody>
                </table>
            </div>`;
        };

        // 自定义引用块渲染
        renderer.blockquote = (quote) => {
            return `<blockquote class="markdown-blockquote">
                <div class="quote-icon"><i class="fas fa-quote-left"></i></div>
                ${quote}
            </blockquote>`;
        };

        // 自定义图片渲染，修正路径问题
        renderer.image = (href, title, text) => {
            // 修正相对路径
            const correctedHref = this.correctImagePath(href);
            const titleAttr = title ? ` title="${this.escapeAttribute(title)}"` : '';
            const altAttr = text ? ` alt="${this.escapeAttribute(text)}"` : '';
            
            return `<img src="${this.escapeAttribute(correctedHref)}"${altAttr}${titleAttr} loading="lazy">`;
        };

        marked.use({ renderer });
        
        // 配置数学公式支持
        this.setupMathSupport();
    }

    isSvgCodeBlock(code, language) {
        const lang = String(language || '').toLowerCase();
        const trimmed = String(code || '').trim();
        return (lang === 'svg' || lang === 'html' || lang === 'xml')
            && /^<svg[\s>]/i.test(trimmed)
            && /<\/svg>$/i.test(trimmed);
    }

    renderSvgCodeBlock(code) {
        const svg = this.sanitizeSvg(code);
        return `<div class="svg-render-container">${svg}</div>`;
    }

    sanitizeSvg(svgText) {
        return String(svgText)
            .replace(/<script\b[\s\S]*?<\/script>/gi, '')
            .replace(/<foreignObject\b[\s\S]*?<\/foreignObject>/gi, '')
            .replace(/\s+on[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '')
            .replace(/\s+(?:href|xlink:href)\s*=\s*(["'])\s*javascript:[\s\S]*?\1/gi, '');
    }

    // 生成标题的slug
    generateSlug(text) {
        return text
            .toLowerCase()
            .replace(/[^\w\s\u4e00-\u9fa5]/g, '') // 保留中文字符
            .replace(/\s+/g, '-')
            .replace(/^-+|-+$/g, '');
    }

    // 修正图片路径
    correctImagePath(originalPath) {
        // 如果是绝对路径或完整URL，直接返回
        if (originalPath.startsWith('http://') || originalPath.startsWith('https://') || originalPath.startsWith('/')) {
            return originalPath;
        }

        // 将基于Markdown文件的相对路径解析为当前页面可用的路径
        try {
            // markdown 文件的完整 URL（相对于当前页面）
            const markdownFileUrl = this.currentMarkdownFile
                ? new URL(this.currentMarkdownFile, window.location.href)
                : new URL(window.location.href);

            // 取到 markdown 文件所在的目录
            const markdownDirUrl = new URL('./', markdownFileUrl);

            // 解析图片相对路径
            const resolvedUrl = new URL(originalPath, markdownDirUrl);

            // 返回相对于站点根的路径，避免包含协议/域名
            return resolvedUrl.pathname + resolvedUrl.search + resolvedUrl.hash;
        } catch (e) {
            console.warn('图片路径解析失败，使用原始路径', originalPath, e);
            return originalPath;
        }
    }

    // 配置数学公式支持
    setupMathSupport() {
        // 数学公式的正则表达式
        this.mathPatterns = {
            // 块级公式：$$...$$
            blockMath: /\$\$([\s\S]+?)\$\$/g,
            // 块级公式：\[...\]
            bracketBlockMath: /\\\[([\s\S]+?)\\\]/g,
            // 行内公式：$...$（但不匹配$$...$$）
            inlineMath: /(?<!\$)\$([^$\n]+?)\$(?!\$)/g,
            // 行内公式：\(...\)
            parenInlineMath: /\\\(((?:\\(?!\))|[^\\\n])+?)\\\)/g
        };
    }

    // 生成不会被 marked 当作强调语法处理的数学公式占位符
    createMathPlaceholder(type, index) {
        return `@@MATH-${type}-${index}@@`;
    }

    // 预处理数学公式
    preprocessMath(text) {
        let processedText = text;
        const mathBlocks = [];
        let blockIndex = 0;

        // 先处理块级公式
        processedText = processedText.replace(this.mathPatterns.blockMath, (match, formula) => {
            const placeholder = this.createMathPlaceholder('BLOCK', blockIndex);
            mathBlocks.push({
                type: 'block',
                formula: formula.trim(),
                placeholder: placeholder
            });
            blockIndex++;
            return placeholder;
        });

        processedText = processedText.replace(this.mathPatterns.bracketBlockMath, (match, formula) => {
            const placeholder = this.createMathPlaceholder('BLOCK', blockIndex);
            mathBlocks.push({
                type: 'block',
                formula: formula.trim(),
                placeholder: placeholder
            });
            blockIndex++;
            return placeholder;
        });

        // 再处理行内公式
        processedText = processedText.replace(this.mathPatterns.inlineMath, (match, formula) => {
            // 防误判：正文中的金额/价格区间（如 $1,900→$2,040）会被误认为行内公式，
            // 渲染出过宽且不可折行的 KaTeX 片段，撑破版心出现横向滚动条。
            // 特征：含中文、Markdown 链接/图片/加粗语法、破折号/箭头，或是不含任何
            // LaTeX 命令的自然语言短语——这些保持原文，不按公式处理。
            if (/[\u4e00-\u9fa5]|\]\(|!\[|\*\*|→|–|—/.test(formula)) {
                return match;
            }
            if (/[a-z]{3,}\s+[a-z]{3,}/i.test(formula) && !/\\[a-zA-Z]/.test(formula)) {
                return match;
            }
            const placeholder = this.createMathPlaceholder('INLINE', blockIndex);
            mathBlocks.push({
                type: 'inline',
                formula: formula.trim(),
                placeholder: placeholder
            });
            blockIndex++;
            return placeholder;
        });

        processedText = processedText.replace(this.mathPatterns.parenInlineMath, (match, formula) => {
            const placeholder = this.createMathPlaceholder('INLINE', blockIndex);
            mathBlocks.push({
                type: 'inline',
                formula: formula.trim(),
                placeholder: placeholder
            });
            blockIndex++;
            return placeholder;
        });

        return {
            text: processedText,
            mathBlocks: mathBlocks
        };
    }

    // 后处理数学公式
    postprocessMath(html, mathBlocks) {
        let processedHtml = html;

        mathBlocks.forEach(mathBlock => {
            const { type, formula, placeholder } = mathBlock;
            
            if (type === 'block') {
                // 块级公式
                const mathHtml = `<div class="math-block" data-formula="${this.escapeAttribute(formula)}">${this.escapeHtml(`$$${formula}$$`)}</div>`;
                processedHtml = processedHtml
                    .replace(`<p>${placeholder}</p>`, mathHtml)
                    .split(placeholder).join(mathHtml);
            } else if (type === 'inline') {
                // 行内公式
                const mathHtml = `<span class="math-inline" data-formula="${this.escapeAttribute(formula)}">${this.escapeHtml(`$${formula}$`)}</span>`;
                processedHtml = processedHtml.split(placeholder).join(mathHtml);
            }
        });

        return processedHtml;
    }

    // HTML转义
    escapeHtml(text) {
        const div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
    }

    escapeAttribute(text) {
        return this.escapeHtml(text).replace(/"/g, '&quot;');
    }

    // 提取形如 [^1^]: https://example.com 的文末参考文献定义
    extractFootnoteDefinitions(markdownText) {
        const lines = String(markdownText || '').split(/\r?\n/);
        const definitions = [];
        const contentLines = [];
        const definitionPattern = /^\[\^([^\]\r\n]+?)\^\]:\s*(.*)$/;
        let inFence = false;
        let fenceChar = '';
        let fenceLength = 0;

        for (let i = 0; i < lines.length; i++) {
            const line = lines[i];
            const fenceMatch = line.match(/^ {0,3}(`{3,}|~{3,})/);
            if (fenceMatch) {
                const marker = fenceMatch[1];
                if (!inFence) {
                    inFence = true;
                    fenceChar = marker[0];
                    fenceLength = marker.length;
                } else if (marker[0] === fenceChar && marker.length >= fenceLength) {
                    inFence = false;
                    fenceChar = '';
                    fenceLength = 0;
                }
                contentLines.push(line);
                continue;
            }

            if (inFence) {
                contentLines.push(line);
                continue;
            }

            const match = line.match(definitionPattern);
            if (!match) {
                contentLines.push(line);
                continue;
            }

            const id = match[1].trim();
            const bodyLines = [match[2].trim()];

            while (i + 1 < lines.length && /^(?: {2,}|\t)\S/.test(lines[i + 1])) {
                i++;
                bodyLines.push(lines[i].trim());
            }

            if (id) {
                definitions.push({
                    id,
                    content: bodyLines.join(' ').trim()
                });
            }
        }

        return {
            text: contentLines.join('\n'),
            definitions
        };
    }

    normalizeFootnoteId(id) {
        const encoded = encodeURIComponent(String(id || '').trim())
            .replace(/%/g, '')
            .toLowerCase()
            .replace(/[^a-z0-9_-]+/g, '-')
            .replace(/^-+|-+$/g, '');
        return encoded || 'ref';
    }

    getFootnoteTargetId(id) {
        return `md-footnote-${this.normalizeFootnoteId(id)}`;
    }

    getFootnoteRefId(id, index) {
        return `md-footnote-ref-${this.normalizeFootnoteId(id)}-${index}`;
    }

    isInsideFootnoteIgnoredNode(node) {
        let current = node && node.parentElement;
        while (current) {
            const tagName = current.tagName ? current.tagName.toLowerCase() : '';
            if (['a', 'code', 'pre', 'script', 'style', 'textarea', 'kbd', 'samp'].includes(tagName)) {
                return true;
            }
            if (current.classList && (
                current.classList.contains('math-inline') ||
                current.classList.contains('math-block') ||
                current.classList.contains('md-footnote-ref') ||
                current.classList.contains('markdown-footnotes')
            )) {
                return true;
            }
            current = current.parentElement;
        }
        return false;
    }

    createFootnoteReferenceElement(id, index) {
        const sup = document.createElement('sup');
        sup.className = 'md-footnote-ref';
        sup.id = this.getFootnoteRefId(id, index);

        const link = document.createElement('a');
        link.href = `#${this.getFootnoteTargetId(id)}`;
        link.setAttribute('data-footnote-ref', id);
        link.setAttribute('aria-label', `${this.currentLang === 'en' ? 'Reference' : '参考文献'} ${id}`);
        link.textContent = `[${id}]`;

        sup.appendChild(link);
        return sup;
    }

    replaceFootnoteReferences(container) {
        const markerPattern = /\[\^([^\]\r\n]+?)\^\]/g;
        const walker = document.createTreeWalker(
            container,
            NodeFilter.SHOW_TEXT,
            {
                acceptNode: (node) => {
                    if (this.isInsideFootnoteIgnoredNode(node)) return NodeFilter.FILTER_REJECT;
                    markerPattern.lastIndex = 0;
                    return markerPattern.test(node.nodeValue) ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT;
                }
            }
        );
        const nodes = [];
        while (walker.nextNode()) nodes.push(walker.currentNode);

        const refCounts = {};
        nodes.forEach((node) => {
            const text = node.nodeValue;
            const fragment = document.createDocumentFragment();
            let lastIndex = 0;
            markerPattern.lastIndex = 0;
            let match;

            while ((match = markerPattern.exec(text)) !== null) {
                const id = match[1].trim();
                if (match.index > lastIndex) {
                    fragment.appendChild(document.createTextNode(text.slice(lastIndex, match.index)));
                }

                const normalizedId = this.normalizeFootnoteId(id);
                refCounts[normalizedId] = (refCounts[normalizedId] || 0) + 1;
                fragment.appendChild(this.createFootnoteReferenceElement(id, refCounts[normalizedId]));
                lastIndex = markerPattern.lastIndex;
            }

            if (lastIndex < text.length) {
                fragment.appendChild(document.createTextNode(text.slice(lastIndex)));
            }

            node.parentNode.replaceChild(fragment, node);
        });
    }

    renderFootnoteContent(content) {
        const escaped = this.escapeHtml(content || '');
        const withMarkdownLinks = escaped.replace(/\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)/g, (match, label, href) => {
            return `<a href="${this.escapeAttribute(href)}">${label}</a>`;
        });
        return withMarkdownLinks.replace(/(^|[\s(>])(https?:\/\/[^\s<]+)/g, (match, prefix, url) => {
            return `${prefix}<a href="${this.escapeAttribute(url)}">${url}</a>`;
        });
    }

    appendFootnoteSection(container, definitions) {
        if (!definitions || definitions.length === 0) return;

        const seen = new Set();
        const section = document.createElement('section');
        section.className = 'markdown-footnotes';
        section.id = 'markdown-references';

        const heading = document.createElement('h2');
        heading.textContent = this.currentLang === 'en' ? 'References' : '参考文献';
        section.appendChild(heading);

        const list = document.createElement('ol');
        list.className = 'markdown-footnote-list';

        definitions.forEach((definition) => {
            const id = String(definition.id || '').trim();
            if (!id) return;

            const normalizedId = this.normalizeFootnoteId(id);
            if (seen.has(normalizedId)) return;
            seen.add(normalizedId);

            const item = document.createElement('li');
            item.id = this.getFootnoteTargetId(id);
            item.className = 'markdown-footnote-item';
            item.innerHTML = this.cleanArticle(`<span class="markdown-footnote-label">[${this.escapeHtml(id)}]</span> ${this.renderFootnoteContent(definition.content)}`);

            list.appendChild(item);
        });

        if (list.children.length > 0) {
            section.appendChild(list);
            container.appendChild(section);
        }
    }

    postprocessFootnotes(html, definitions) {
        const wrapper = document.createElement('div');
        wrapper.innerHTML = this.cleanArticle(html);
        this.replaceFootnoteReferences(wrapper);
        this.appendFootnoteSection(wrapper, definitions);
        return wrapper.innerHTML;
    }

    // 兼容常见 Markdown 写法中未完全按 LaTeX 转义的公式片段
    normalizeMathFormula(formula) {
        return String(formula).replace(/(^|[^\\])%/g, '$1\\%');
    }

    // 渲染Markdown内容
    async renderMarkdown(markdownText, targetElement, onContentReady) {
        try {
            // 重置目录项和 Mermaid 计数器
            this.tocItems = [];
            this.footnoteDefinitions = [];
            this._mermaidCounter = 0;

            let htmlContent;
            let mathBlocks = [];
            const footnoteResult = this.extractFootnoteDefinitions(markdownText);
            const markdownBody = footnoteResult.text;
            this.footnoteDefinitions = footnoteResult.definitions;
            
            if (this.useBasicRenderer) {
                // 基础渲染器也支持数学公式
                const mathResult = this.preprocessMath(markdownBody);
                const basicHtml = this.basicMarkdownRender(mathResult.text);
                htmlContent = this.postprocessMath(basicHtml, mathResult.mathBlocks);
                mathBlocks = mathResult.mathBlocks;
            } else {
                // 使用marked.js渲染
                const mathResult = this.preprocessMath(markdownBody);
                const markedHtml = marked(mathResult.text);
                htmlContent = this.postprocessMath(markedHtml, mathResult.mathBlocks);
                mathBlocks = mathResult.mathBlocks;
            }

            htmlContent = this.postprocessFootnotes(htmlContent, this.footnoteDefinitions);

            // 将渲染后的HTML插入到目标元素
            if (targetElement) {
                targetElement.replaceChildren(this.cleanArticle(htmlContent, true));
                onContentReady?.();
                targetElement.querySelectorAll('button.copy-code-btn').forEach(button => {
                    button.addEventListener('click', () => window.copyToClipboard(button));
                });
                
                if (typeof articleAssets !== 'undefined') await articleAssets.enhance(targetElement);
                // 重新初始化代码高亮
                if (typeof hljs !== 'undefined') {
                    targetElement.querySelectorAll('pre code:not(.hljs)').forEach((block) => {
                        hljs.highlightElement(block);
                    });
                }

                // 渲染数学公式
                if (targetElement.querySelector('.math-block,.math-inline')) await this.renderMathFormulas(targetElement);

                // 渲染 Mermaid 图表
                if (targetElement.querySelector('pre.mermaid')) await this.renderMermaidDiagrams(targetElement);

                // 为 Mermaid 图表添加全屏放大按钮
                this.setupMermaidFullscreen(targetElement);

                // 添加图片懒加载
                this.setupImageLazyLoading(targetElement);
                
                // 添加链接处理
                this.setupLinkHandling(targetElement);
            }

            return {
                html: htmlContent,
                toc: this.tocItems,
                mathBlocks: mathBlocks
            };
        } catch (error) {
            console.error('Markdown渲染失败:', error);
            throw error;
        }
    }

    // 基础Markdown渲染器（当marked.js不可用时）
    basicMarkdownRender(text) {
        return text
            // 标题
            .replace(/^### (.*$)/gim, '<h3>$1</h3>')
            .replace(/^## (.*$)/gim, '<h2>$1</h2>')
            .replace(/^# (.*$)/gim, '<h1>$1</h1>')
            // 粗体
            .replace(/\*\*(.*)\*\*/gim, '<strong>$1</strong>')
            // 斜体
            .replace(/\*(.*)\*/gim, '<em>$1</em>')
            // 代码块
            .replace(/```([\s\S]*?)```/gim, '<pre><code>$1</code></pre>')
            // 行内代码
            .replace(/`(.*?)`/gim, '<code>$1</code>')
            // 链接
            .replace(/\[([^\]]+)\]\(([^)]+)\)/gim, '<a href="$2">$1</a>')
            // 换行
            .replace(/\n/gim, '<br>');
    }

    // 生成目录 HTML：优先展示 h2；没有 h2 时用 h3 兜底。
    generateTOCHTML() {
        if (this.tocItems.length === 0) {
            return '<p class="no-toc">本文暂无目录</p>';
        }

        const esc = (s) => this.escapeHtml(String(s));
        const currentLang = document.body.classList.contains('en') ? 'en' : 'zh';
        const emptyText = currentLang === 'en' ? 'No table of contents available' : '本文暂无目录';
        const h2Items = this.tocItems.filter((item) => item.level === 2);
        const fallbackH3Items = h2Items.length === 0
            ? this.tocItems.filter((item) => item.level === 3)
            : [];
        const visibleItems = h2Items.length > 0 ? h2Items : fallbackH3Items;

        if (visibleItems.length === 0) {
            return `<p class="no-toc">${emptyText}</p>`;
        }

        let html = '<div class="toc-tree">';

        visibleItems.forEach((item) => {
            const levelClass = item.level === 2 ? 'toc-level-2 toc-leaf' : 'toc-level-3 toc-fallback';
            const linkClass = item.level === 2 ? 'toc-link toc-h2' : 'toc-link toc-h3';
            html += `<div class="toc-row ${levelClass}"><a href="#${item.slug}" class="${linkClass}" data-level="${item.level}">${esc(item.text)}</a></div>`;
        });

        html += '</div>';
        return html;
    }

    // 设置图片懒加载和错误处理
    setupImageLazyLoading(container) {
        const images = container.querySelectorAll('img');
        
        if ('IntersectionObserver' in window) {
            const imageObserver = new IntersectionObserver((entries, observer) => {
                entries.forEach(entry => {
                    if (entry.isIntersecting) {
                        const img = entry.target;
                        // 图片进入视口时，添加loaded类用于动画效果
                        img.classList.add('loaded');
                        img.classList.remove('lazy');
                        observer.unobserve(img);
                    }
                });
            });

            images.forEach(img => {
                // 为所有图片添加懒加载类
                img.classList.add('lazy');
                imageObserver.observe(img);
                
                // 添加加载成功事件
                img.addEventListener('load', () => {
                    img.classList.add('loaded');
                    img.classList.remove('lazy');
                });
                
                // 图片加载错误处理已在renderer中通过onerror属性处理
            });
        } else {
            // 不支持IntersectionObserver时，直接显示所有图片
            images.forEach(img => {
                img.classList.add('loaded');
                img.classList.remove('lazy');
            });
        }
    }

    // 设置链接处理
    setupLinkHandling(container) {
        const links = container.querySelectorAll('a');
        
        links.forEach(link => {
            const hrefAttr = link.getAttribute('href') || '';
            const isHashOnlyLink = hrefAttr.startsWith('#');
            const isSamePageHashLink = link.hash && (
                isHashOnlyLink ||
                (
                    link.hostname === window.location.hostname &&
                    link.pathname === window.location.pathname
                )
            );

            // 外部链接在新窗口打开
            if (link.hostname && link.hostname !== window.location.hostname) {
                link.target = '_blank';
                link.rel = 'noopener noreferrer';
            }
            
            // 内部锚点链接平滑滚动
            if (isSamePageHashLink) {
                link.addEventListener('click', (e) => {
                    e.preventDefault();
                    const targetId = link.hash.substring(1);
                    const targetElement = document.getElementById(targetId);
                    
                    if (targetElement) {
                        targetElement.scrollIntoView({
                            behavior: 'smooth',
                            block: 'start'
                        });
                        
                        // 更新URL
                        history.pushState(null, null, link.hash);
                    }
                });
            }
        });
    }

    cleanArticle(html, fragment = false) {
        if (!window.DOMPurify?.isSupported) throw new Error('Article sanitizer unavailable');
        return window.DOMPurify.sanitize(html, {
            USE_PROFILES: { html: true, svg: true, svgFilters: true },
            FORBID_TAGS: ['style', 'form', 'input', 'textarea', 'select', 'iframe', 'object', 'embed', 'foreignObject'],
            FORBID_ATTR: ['style', 'srcdoc', 'formaction', 'autofocus'],
            RETURN_DOM_FRAGMENT: fragment
        });
    }

    // Resolve relative links once, before any language lookup or request.
    articlePath(value) {
        const url = new URL(value, location.href);
        const path = decodeURIComponent(url.pathname);
        if (url.origin !== location.origin || !['https:', 'http:'].includes(url.protocol)
            || url.username || url.password || url.search || url.hash
            || !/^\/context\/(?:[\p{L}\p{N}_ .-]+\/)*[\p{L}\p{N}_ .-]+\.md$/u.test(path)
            || path.split('/').some(part => part === '.' || part === '..')) {
            throw new Error('Invalid article path');
        }
        return url.pathname;
    }

    async loadMarkdownFile(filePath) {
        const path = this.articlePath(filePath);
        const response = await fetch(path, { mode: 'same-origin', redirect: 'error' });
        if (!response.ok) throw new Error('Article HTTP ' + response.status);
        this.currentMarkdownFile = path;
        return response.text();
    }

    async loadTranslation(value, lang) {
        const base = this.articlePath(value);
        const match = base.match(/_(zh|en)(_\d+)?\.md$/i);
        const post = [window.BLOG_POSTS_DATA, window.GAMEBLOG_POSTS_DATA, window.TRAVELBLOG_POSTS_DATA].filter(Array.isArray).flat().find(row => {
            const md = new URL(row.url, location.href).searchParams.get('md');
            return md && new URL(md, location.href).pathname === base;
        });
        const preferred = match
            ? base.slice(0, match.index) + '_' + lang + (match[2] || '') + '.md'
            : base.replace(/\.md$/i, '_' + lang + '.md');
        let path = preferred;
        if ((!match && !post && base !== '/context/test.md') || post?.singleFile || (post?.availableLanguages && !post.availableLanguages.includes(lang))) path = base;
        let text;
        try {
            text = await this.loadMarkdownFile(path);
        } catch (error) {
            if (path === base) throw error;
            path = base;
            text = await this.loadMarkdownFile(base);
        }
        return { path, text, fallback: Boolean(match && preferred !== path) };
    }

    // 渲染数学公式
    async renderMathFormulas(container) {
        // 等待KaTeX加载完成
        if (typeof katex === 'undefined') {
            console.warn('KaTeX未加载，跳过数学公式渲染');
            return;
        }

        try {
            // 渲染块级数学公式
            const blockMathElements = container.querySelectorAll('.math-block');
            blockMathElements.forEach(element => {
                const formula = this.normalizeMathFormula(element.dataset.formula || '');
                if (formula) {
                    try {
                        // 使用 renderToString 返回 HTML 字符串并插入到元素中
                        const html = katex.renderToString(formula, {
                            displayMode: true,
                            throwOnError: false,
                            errorColor: '#cc0000',
                            strict: 'warn',
                            trust: false,
                            macros: {
                                "\\RR": "\\mathbb{R}",
                                "\\NN": "\\mathbb{N}",
                                "\\ZZ": "\\mathbb{Z}",
                                "\\QQ": "\\mathbb{Q}",
                                "\\CC": "\\mathbb{C}"
                            }
                        });
                        element.innerHTML = html;
                    } catch (error) {
                        console.error('块级数学公式渲染失败:', formula, error);
                        element.textContent = `渲染错误: ${formula}`;
                    }
                }
            });

            // 渲染行内数学公式
            const inlineMathElements = container.querySelectorAll('.math-inline');
            inlineMathElements.forEach(element => {
                const formula = this.normalizeMathFormula(element.dataset.formula || '');
                if (formula) {
                    try {
                        // 行内公式使用 renderToString 并保留为内联
                        const html = katex.renderToString(formula, {
                            displayMode: false,
                            throwOnError: false,
                            errorColor: '#cc0000',
                            strict: 'warn',
                            trust: false,
                            macros: {
                                "\\RR": "\\mathbb{R}",
                                "\\NN": "\\mathbb{N}",
                                "\\ZZ": "\\mathbb{Z}",
                                "\\QQ": "\\mathbb{Q}",
                                "\\CC": "\\mathbb{C}"
                            }
                        });
                        element.innerHTML = html;
                    } catch (error) {
                        console.error('行内数学公式渲染失败:', formula, error);
                        element.textContent = `渲染错误: ${formula}`;
                    }
                }
            });

            // 为数学公式添加复制功能
            this.addMathCopyFeature(container);

            console.log('数学公式渲染完成');
        } catch (error) {
            console.error('数学公式渲染失败:', error);
        }
    }

    // 为数学公式添加复制功能
    addMathCopyFeature(container) {
        const mathElements = container.querySelectorAll('.math-block, .math-inline');
        
        mathElements.forEach(mathEl => {
            mathEl.style.position = 'relative';
            mathEl.style.cursor = 'pointer';
            mathEl.title = '点击复制LaTeX代码';
            
            mathEl.addEventListener('click', () => {
                const formula = mathEl.dataset.formula || mathEl.textContent;
                
                if (navigator.clipboard) {
                    navigator.clipboard.writeText(formula).then(() => {
                        this.showMathCopySuccess(mathEl);
                    }).catch(err => {
                        console.error('复制失败:', err);
                        this.fallbackCopyText(formula);
                        this.showMathCopySuccess(mathEl);
                    });
                } else {
                    this.fallbackCopyText(formula);
                    this.showMathCopySuccess(mathEl);
                }
            });
        });
    }

    // 显示复制成功提示
    showMathCopySuccess(element) {
        const tooltip = document.createElement('div');
        tooltip.textContent = '已复制！';
        tooltip.className = 'math-copy-tooltip';
        tooltip.style.cssText = `
            position: absolute;
            top: -30px;
            left: 50%;
            transform: translateX(-50%);
            background: #333;
            color: white;
            padding: 4px 8px;
            border-radius: 4px;
            font-size: 12px;
            white-space: nowrap;
            z-index: 1000;
            pointer-events: none;
        `;
        
        element.appendChild(tooltip);
        
        setTimeout(() => {
            if (tooltip.parentNode) {
                tooltip.parentNode.removeChild(tooltip);
            }
        }, 2000);
    }

    // 降级复制文本方法
    fallbackCopyText(text) {
        const textArea = document.createElement('textarea');
        textArea.value = text;
        document.body.appendChild(textArea);
        textArea.select();
        document.execCommand('copy');
        document.body.removeChild(textArea);
    }

    // 渲染完成后为每个 Mermaid 图表注入全屏放大按钮
    setupMermaidFullscreen(container) {
        const mermaidContainers = container.querySelectorAll('.mermaid-container');
        if (mermaidContainers.length === 0) return;

        mermaidContainers.forEach(mc => {
            const svg = mc.querySelector('svg');
            if (!svg) return;

            const btn = document.createElement('button');
            btn.className = 'mermaid-fullscreen-btn';
            btn.type = 'button';
            const lang = document.body.classList.contains('en') ? 'en' : 'zh';
            btn.title = lang === 'en' ? 'View fullscreen' : '全屏查看';
            btn.innerHTML = '<i class="fas fa-expand" aria-hidden="true"></i>';
            mc.appendChild(btn);

            btn.addEventListener('click', () => this.openMermaidFullscreen(svg));
        });
    }

    // 打开 Mermaid 图表全屏查看器
    openMermaidFullscreen(svgElement) {
        const lang = document.body.classList.contains('en') ? 'en' : 'zh';

        const overlay = document.createElement('div');
        overlay.className = 'mermaid-fullscreen-overlay';

        // --- 顶部工具栏 ---
        const toolbar = document.createElement('div');
        toolbar.className = 'mermaid-fullscreen-toolbar';

        const zoomInfo = document.createElement('span');
        zoomInfo.className = 'mermaid-zoom-info';
        zoomInfo.textContent = '100%';

        const makeBtn = (icon, title) => {
            const b = document.createElement('button');
            b.type = 'button';
            b.title = title;
            b.innerHTML = '<i class="fas fa-' + icon + '" aria-hidden="true"></i>';
            return b;
        };

        const zoomOutBtn = makeBtn('search-minus', lang === 'en' ? 'Zoom out' : '缩小');
        const zoomInBtn  = makeBtn('search-plus',  lang === 'en' ? 'Zoom in'  : '放大');
        const resetBtn   = makeBtn('compress-arrows-alt', lang === 'en' ? 'Fit to screen' : '适应屏幕');
        const closeBtn   = makeBtn('times', lang === 'en' ? 'Close' : '关闭');

        toolbar.append(zoomInfo, zoomOutBtn, zoomInBtn, resetBtn, closeBtn);

        // --- SVG 视窗 ---
        const viewport = document.createElement('div');
        viewport.className = 'mermaid-fullscreen-viewport';

        const svgClone = svgElement.cloneNode(true);
        svgClone.style.cssText = 'max-width:none;max-height:none;';
        viewport.appendChild(svgClone);

        // --- 底部操作提示 ---
        const hint = document.createElement('div');
        hint.className = 'mermaid-fullscreen-hint';
        hint.textContent = lang === 'en'
            ? 'Scroll to zoom | Drag to pan | ESC to close'
            : '滚轮缩放 | 拖拽平移 | ESC 关闭';

        overlay.append(toolbar, viewport, hint);
        document.body.appendChild(overlay);
        document.body.style.overflow = 'hidden';

        requestAnimationFrame(() => overlay.classList.add('active'));

        // --- 缩放 / 平移状态 ---
        let scale = 1, translateX = 0, translateY = 0;
        let isDragging = false, hasDragged = false;
        let dragStartX, dragStartY, dragStartTX, dragStartTY;

        const updateTransform = () => {
            svgClone.style.transform =
                'translate(' + translateX + 'px,' + translateY + 'px) scale(' + scale + ')';
            zoomInfo.textContent = Math.round(scale * 100) + '%';
        };

        const getIntrinsicSize = () => {
            const vb = svgClone.getAttribute('viewBox');
            if (vb) {
                const p = vb.split(/[\s,]+/).map(Number);
                if (p.length >= 4 && p[2] > 0 && p[3] > 0) return { w: p[2], h: p[3] };
            }
            const wa = svgClone.getAttribute('width');
            const ha = svgClone.getAttribute('height');
            if (wa && ha && !String(wa).includes('%')) {
                const w = parseFloat(wa), h = parseFloat(ha);
                if (w > 0 && h > 0) return { w, h };
            }
            const rect = svgClone.getBoundingClientRect();
            return { w: rect.width || 800, h: rect.height || 600 };
        };

        const fitToViewport = () => {
            const vw = viewport.clientWidth * 0.92;
            const vh = viewport.clientHeight * 0.88;
            const s = getIntrinsicSize();
            scale = Math.min(vw / s.w, vh / s.h, 3);
            if (scale < 0.05) scale = 0.05;
            translateX = 0;
            translateY = 0;
            updateTransform();
        };

        requestAnimationFrame(fitToViewport);

        // 缩放操作
        const clampScale = (s) => Math.min(Math.max(s, 0.1), 5);

        zoomInBtn.addEventListener('click', () => {
            scale = clampScale(scale * 1.25);
            updateTransform();
        });
        zoomOutBtn.addEventListener('click', () => {
            scale = clampScale(scale / 1.25);
            updateTransform();
        });
        resetBtn.addEventListener('click', fitToViewport);

        viewport.addEventListener('wheel', (e) => {
            e.preventDefault();
            const factor = e.deltaY < 0 ? 1.1 : 1 / 1.1;
            scale = clampScale(scale * factor);
            updateTransform();
        }, { passive: false });

        // 鼠标拖拽平移
        viewport.addEventListener('mousedown', (e) => {
            if (e.button !== 0) return;
            isDragging = true;
            hasDragged = false;
            dragStartX = e.clientX;
            dragStartY = e.clientY;
            dragStartTX = translateX;
            dragStartTY = translateY;
            e.preventDefault();
        });

        const onMouseMove = (e) => {
            if (!isDragging) return;
            const dx = e.clientX - dragStartX;
            const dy = e.clientY - dragStartY;
            if (Math.abs(dx) > 3 || Math.abs(dy) > 3) hasDragged = true;
            translateX = dragStartTX + dx;
            translateY = dragStartTY + dy;
            updateTransform();
        };

        const onMouseUp = () => { isDragging = false; };

        document.addEventListener('mousemove', onMouseMove);
        document.addEventListener('mouseup', onMouseUp);

        // 触屏手势：单指拖拽 + 双指缩放
        let lastTouchDist = 0;

        viewport.addEventListener('touchstart', (e) => {
            if (e.touches.length === 1) {
                isDragging = true;
                hasDragged = false;
                dragStartX = e.touches[0].clientX;
                dragStartY = e.touches[0].clientY;
                dragStartTX = translateX;
                dragStartTY = translateY;
            } else if (e.touches.length === 2) {
                isDragging = false;
                lastTouchDist = Math.hypot(
                    e.touches[1].clientX - e.touches[0].clientX,
                    e.touches[1].clientY - e.touches[0].clientY
                );
            }
        }, { passive: true });

        viewport.addEventListener('touchmove', (e) => {
            e.preventDefault();
            if (e.touches.length === 1 && isDragging) {
                const dx = e.touches[0].clientX - dragStartX;
                const dy = e.touches[0].clientY - dragStartY;
                if (Math.abs(dx) > 3 || Math.abs(dy) > 3) hasDragged = true;
                translateX = dragStartTX + dx;
                translateY = dragStartTY + dy;
                updateTransform();
            } else if (e.touches.length === 2 && lastTouchDist > 0) {
                const dist = Math.hypot(
                    e.touches[1].clientX - e.touches[0].clientX,
                    e.touches[1].clientY - e.touches[0].clientY
                );
                scale = clampScale(scale * (dist / lastTouchDist));
                lastTouchDist = dist;
                updateTransform();
            }
        }, { passive: false });

        viewport.addEventListener('touchend', () => {
            isDragging = false;
            lastTouchDist = 0;
        });

        // 自动隐藏操作提示
        setTimeout(() => { hint.style.opacity = '0'; }, 4000);

        // --- 关闭逻辑 ---
        const closeOverlay = () => {
            overlay.classList.remove('active');
            document.body.style.overflow = '';
            document.removeEventListener('mousemove', onMouseMove);
            document.removeEventListener('mouseup', onMouseUp);
            document.removeEventListener('keydown', onKeyDown);
            setTimeout(() => overlay.remove(), 300);
        };

        closeBtn.addEventListener('click', closeOverlay);

        viewport.addEventListener('click', (e) => {
            if (e.target === viewport && !hasDragged) closeOverlay();
        });

        const onKeyDown = (e) => { if (e.key === 'Escape') closeOverlay(); };
        document.addEventListener('keydown', onKeyDown);
    }

    // 更新语言
    updateLanguage(lang) {
        this.currentLang = lang;
    }
}

// 全局辅助函数
window.copyToClipboard = function(button) {
    const codeBlock = button.parentElement.nextElementSibling.querySelector('code');
    const text = codeBlock.textContent;
    
    navigator.clipboard.writeText(text).then(() => {
        const originalIcon = button.innerHTML;
        button.innerHTML = '<i class="fas fa-check"></i>';
        button.style.color = '#28a745';
        
        setTimeout(() => {
            button.innerHTML = originalIcon;
            button.style.color = '';
        }, 2000);
    }).catch(err => {
        console.error('复制失败:', err);
        // 降级处理
        const textArea = document.createElement('textarea');
        textArea.value = text;
        document.body.appendChild(textArea);
        textArea.select();
        document.execCommand('copy');
        document.body.removeChild(textArea);
        
        const originalIcon = button.innerHTML;
        button.innerHTML = '<i class="fas fa-check"></i>';
        button.style.color = '#28a745';
        
        setTimeout(() => {
            button.innerHTML = originalIcon;
            button.style.color = '';
        }, 2000);
    });
};

// 导出到全局
window.MarkdownRenderer = MarkdownRenderer;
