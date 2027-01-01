// ==UserScript==
// @name         复制网页保留原格式
// @namespace    https://workbuddy.local/
// @version      1.2.0
// @description  复制网页内容时把选中内容的 HTML 和样式完整写入剪贴板，粘贴到 Word/飞书/公众号等富文本编辑器可保留原格式；同时解除网站的禁止选中、禁止复制、右键限制。
// @author       WorkBuddy
// @match        *://*/*
// @include      file:///*
// @exclude      https://docs.google.com/*
// @run-at       document-start
// @grant        none
// @license      MIT
// ==/UserScript==

(function () {
  'use strict';

  /* ================= 配置区（按需修改） ================= */
  const INLINE_STYLES = true;  // 把网页的 CSS 样式内联到复制内容里（粘贴后格式一致的关键）
  const UNLOCK_SELECT = true;  // 解除网站的禁止选中（user-select: none）
  const UNLOCK_COPY   = true;  // 解除网站的复制劫持 / 右键菜单限制
  // 内联样式的最大元素数量：超过后退回快速克隆（保留 class、不做样式内联），避免大选区卡顿
  const MAX_INLINE_ELEMENTS = 2000;
  /* ===================================================== */

  // 需要内联的样式属性（覆盖常见排版需求）
  const STYLE_PROPS = [
    'color', 'background-color', 'background-image',
    'font-family', 'font-size', 'font-weight', 'font-style',
    'font-variant', 'text-transform',
    'line-height', 'text-align', 'text-decoration-line',
    'text-indent', 'letter-spacing', 'white-space',
    'margin-top', 'margin-bottom',
    'padding-top', 'padding-bottom', 'padding-left', 'padding-right',
    'border-width', 'border-style', 'border-color',
    'border-collapse', 'border-spacing',
    'width', 'max-width', 'vertical-align',
    'list-style-type'
  ];

  // 这些计算值等于默认值，内联只会徒增体积，直接跳过
  const SKIP_VALUES = new Set(['none', 'normal', 'auto', 'initial', 'inherit']);

  /* ---------- 1. 把实时计算样式内联到克隆节点 ---------- */
  function applyComputedStyle(src, dst) {
    if (!INLINE_STYLES || src.nodeType !== Node.ELEMENT_NODE) return;
    const cs = window.getComputedStyle(src);
    let css = '';
    for (const prop of STYLE_PROPS) {
      const v = cs.getPropertyValue(prop);
      if (v && !SKIP_VALUES.has(v)) css += prop + ':' + v + ';';
    }
    if (css) dst.style.cssText += css; // 追加赋值，保留原有行内样式，且一次解析
  }

  // 按选区递归克隆：保留与源节点的对应关系，才能正确内联样式
  // budget：元素计数器，超限时置 exceeded 并提前退出（由调用方回退快速克隆）
  function buildClone(node, range, budget) {
    if (node.nodeType === Node.TEXT_NODE) {
      let text = node.nodeValue;
      if (node === range.startContainer) text = text.slice(range.startOffset);
      if (node === range.endContainer) text = text.slice(0, range.endOffset);
      return document.createTextNode(text);
    }
    if (node.nodeType !== Node.ELEMENT_NODE) return null;

    if (budget) {
      budget.n++;
      if (budget.n > MAX_INLINE_ELEMENTS) {
        budget.exceeded = true;
        return null;
      }
    }

    const clone = node.cloneNode(false); // 浅克隆，保留标签和原有行内样式/class
    applyComputedStyle(node, clone);

    // 剔除无意义的 id 与事件属性，粘贴时更干净、更安全
    if (clone.removeAttribute) {
      clone.removeAttribute('id');
      for (const attr of Array.from(clone.attributes)) {
        if (/^on/i.test(attr.name)) clone.removeAttribute(attr.name);
      }
    }

    // 处理元素节点作为选区起点/终点时的偏移，避免把选区外的兄弟节点也克隆进来
    const children = node.childNodes;
    let i = 0;
    let end = children.length;
    if (node === range.startContainer) i = range.startOffset;
    if (node === range.endContainer) end = range.endOffset;

    for (; i < end; i++) {
      const child = children[i];
      if (!range.intersectsNode(child)) continue;
      const c = buildClone(child, range, budget);
      if (c) clone.appendChild(c);
    }
    return clone;
  }

  // 从一个 Range 构建克隆片段（内联样式路径）
  function buildFromRange(range, budget) {
    const frag = document.createDocumentFragment();
    const root = range.commonAncestorContainer;
    if (root.nodeType === Node.TEXT_NODE) {
      frag.appendChild(document.createTextNode(range.toString()));
      return frag;
    }
    const children = root.childNodes;
    let i = 0;
    let end = children.length;
    if (root === range.startContainer) i = range.startOffset;
    if (root === range.endContainer) end = range.endOffset;
    for (; i < end; i++) {
      const child = children[i];
      if (!range.intersectsNode(child)) continue;
      const c = buildClone(child, range, budget);
      if (c) frag.appendChild(c);
    }
    return frag;
  }

  /* ---------- 2. 拦截复制事件，写入富文本 ---------- */
  document.addEventListener('copy', function (e) {
    const sel = window.getSelection();
    // 输入框 / 空选区走浏览器默认行为
    if (!sel || sel.isCollapsed || sel.rangeCount === 0) return;
    if (!e.clipboardData) return;

    try {
      const container = document.createElement('div');
      for (let i = 0; i < sel.rangeCount; i++) {
        const range = sel.getRangeAt(i);
        if (!INLINE_STYLES) {
          container.appendChild(range.cloneContents()); // 关闭内联：直接快速克隆
          continue;
        }
        // 先递归克隆并计数，仅超限时才回退快速克隆（公共路径零额外克隆）
        const budget = { n: 0, exceeded: false };
        const frag = buildFromRange(range, budget);
        if (budget.exceeded) {
          container.appendChild(range.cloneContents());
        } else {
          container.appendChild(frag);
        }
      }

      const html = container.innerHTML;
      const text = sel.toString();
      if (!html && !text) return;

      e.preventDefault();
      e.stopImmediatePropagation(); // 阻止网站自己的复制劫持逻辑
      e.clipboardData.setData('text/html', html);
      e.clipboardData.setData('text/plain', text);
    } catch (err) {
      // 出错时静默回退到浏览器默认复制
      console.warn('[复制保留格式] 处理失败，已回退默认行为：', err);
    }
  }, true);

  /* ---------- 3. 解除禁止选中 ---------- */
  if (UNLOCK_SELECT) {
    const inject = () => {
      const style = document.createElement('style');
      style.textContent =
        'html * { -webkit-user-select: text !important; -moz-user-select: text !important; -ms-user-select: text !important; user-select: text !important; }';
      (document.head || document.documentElement).appendChild(style);
    };
    if (document.documentElement) inject();
    else document.addEventListener('DOMContentLoaded', inject, { once: true });
  }

  /* ---------- 4. 解除选择开始 / 右键菜单拦截 ---------- */
  if (UNLOCK_COPY) {
    ['selectstart', 'contextmenu', 'dragstart'].forEach(function (type) {
      document.addEventListener(type, function (e) {
        e.stopImmediatePropagation(); // 网站绑定的拦截处理器不会执行
      }, true);
    });
  }
})();
