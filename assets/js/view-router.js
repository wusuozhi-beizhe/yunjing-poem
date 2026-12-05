/* 单文档视图路由：menu / detect / knowledge / about 四个视图同处一个文档，切换只改可见性。
 * 取代 iframe 时代的 frame-bridge 消息协议——DOM 常驻，状态天然不丢。
 *   - FrameBridge.go(page, anchor) 保持原接口，所有既有调用点无需改动
 *   - 锚点直接传给对应视图控制器（KnowledgeView / AboutView），同文档内滚动定位
 *   - 来源页在内存记录，供知识库返回按钮判定回主菜单还是检测系统
 *   - about 为独立说明模块，不与其他模块互联，唯一出口回主菜单
 *   - 独立打开各页 HTML 时由各自内联脚本兜底，本脚本只在单文档入口加载
 */
(function (global) {
  'use strict';

  var PAGES = { menu: 'menu', detect: 'detect', knowledge: 'knowledge', about: 'about' };
  var current = 'menu';
  var previous = 'menu';

  function view(page) { return document.getElementById('view-' + page); }

  function show(page, anchor) {
    if (!PAGES[page]) return false;
    var target = view(page);
    if (!target) return false;

    Object.keys(PAGES).forEach(function (name) {
      var el = view(name);
      if (!el) return;
      if (name === page) el.removeAttribute('hidden');
      else el.setAttribute('hidden', '');
    });

    previous = (page === current) ? previous : current;
    current = page;

    // 回主菜单：按既定策略清空检测页输入与结果，下次进入是全新检测
    if (page === 'menu' && global.DetectView && global.DetectView.reset) {
      global.DetectView.reset();
    }

    // 进入知识库：把来源与锚点交给知识库自己的视图控制器，同文档直接定位
    if (page === 'knowledge' && global.KnowledgeView && global.KnowledgeView.enter) {
      global.KnowledgeView.enter(previous, anchor || '');
    }

    // 进入关于页：把锚点交给 AboutView 自己定位；该模块独立，不接受来源参数
    if (page === 'about' && global.AboutView && global.AboutView.enter) {
      global.AboutView.enter(anchor || '');
    }

    // 切页后滚动各视图容器归位（知识库与关于页有锚点时由其自己设置）
    if (page !== 'knowledge' && page !== 'about') {
      var scroller = target.querySelector('.view-scroll') || target;
      if (scroller && typeof scroller.scrollTop === 'number') scroller.scrollTop = 0;
    }

    if (global.dispatchEvent) {
      global.dispatchEvent(new CustomEvent('viewchange', { detail: { page: page, from: previous } }));
    }
    return true;
  }

  global.FrameBridge = {
    embedded: true,
    pages: PAGES,
    go: function (page, anchor) { return show(page, anchor); },
    current: function () { return current; },
    previous: function () { return previous; },
    show: show
  };
})(window);
