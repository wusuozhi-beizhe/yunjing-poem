/* 四页共用嵌入桥接：主菜单 / 检测系统 / 知识科普 / 关于韵镜
 *   - 被 login.html 以 iframe 嵌入时：透出背景、转发指针坐标、请求父页切页
 *   - 独立双击打开时：零副作用；go() 退化为普通页面跳转
 *   - 无第三方依赖，加载顺序独立
 */
(function (global) {
  'use strict';

  // 测试桩与独立打开时 parent 缺失/等于自身：按非嵌入处理，零副作用
  var embedded = !!(global.parent && global.parent !== global);
  var activated = false;

  var PAGES = {
    menu: 'menu.html',
    detect: 'index.html',
    knowledge: 'knowledge.html',
    about: 'about.html'
  };

  function post(data) {
    if (!embedded) return;
    try { global.parent.postMessage(data, '*'); } catch (e) {}
  }

  /* 导航请求：由父页统一切换 iframe.src，保证视差与登录态不中断。
   * 独立打开时直接改本页地址，两个入口页仍可离线双击使用。 */
  function go(page, anchor) {
    var file = PAGES[page];
    if (!file) return false;
    if (!embedded) {
      global.location.href = file + (anchor ? '#' + encodeURIComponent(anchor) : '');
      return true;
    }
    post({ source: 'poem-frame', type: 'navigate', page: page, anchor: anchor || '' });
    return true;
  }

  function activate() {
    if (activated) return;
    activated = true;

    var root = document.documentElement;
    var body = document.body;

    // 让毛玻璃面板透视出身后山水；各页自带背景，嵌入时统一透明
    if (root && root.style) root.style.background = 'transparent';
    if (body && body.style) body.style.background = 'transparent';
    if (body && body.querySelectorAll) {
      var washes = body.querySelectorAll('.ink-wash');
      for (var i = 0; i < washes.length; i++) {
        if (washes[i].style) washes[i].style.display = 'none';
      }
    }
    if (root && root.classList) root.classList.add('is-embedded');

    // iframe 内指针坐标转发给父页，避免鼠标进入 iframe 后视差停摆
    var lastSent = 0;
    function forward(x, y) {
      var now = Date.now();
      if (now - lastSent < 15) return;
      lastSent = now;
      post({ source: 'poem-frame', x: x, y: y });
    }
    if (body && body.addEventListener) {
      body.addEventListener('mousemove', function (e) {
        forward(e.clientX, e.clientY);
      }, { passive: true });
      body.addEventListener('touchmove', function (e) {
        if (e.touches && e.touches.length) {
          forward(e.touches[0].clientX, e.touches[0].clientY);
        }
      }, { passive: true });
    }

    // 每次换页都会触发 ready，父页据此恢复 iframe 可见
    post({ source: 'poem-frame', type: 'ready' });
  }

  if (embedded) {
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', activate);
    } else {
      activate();
    }
  }

  global.FrameBridge = {
    embedded: embedded,
    go: go,
    pages: PAGES
  };
})(window);
