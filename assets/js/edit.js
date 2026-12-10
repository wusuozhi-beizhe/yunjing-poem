/* 模块④：逐句修改页（同页切换，用户自行换字）
 * 依赖：data.js / engine.js / app.js（window.MainView）
 */
(function () {
  'use strict';

  var Data = window.PoemData;
  var Engine = window.ScoreEngine;

  /* ---------- 三轨分流的公共小工具 ----------
   * 词轨：应然平仄取词谱字位流，字音取词林正韵字典；
   * 古体：无应然谱，字音取诗轨字表，只做宽松口径重评；
   * 近体：沿用原有格律谱与 RhythmRules.detect。 */
  function trackOf(result) {
    if (!result) return 'jintai';
    if (result.track === 'ci' || (Engine && Engine.ciIsFormId && Engine.ciIsFormId(result.formId))) return 'ci';
    if (result.track === 'guti' || (Engine && Engine.guIsFormId && Engine.guIsFormId(result.formId))) return 'guti';
    return 'jintai';
  }

  function ciFormatOf(result) {
    if (!result || !result.ci || !Engine || !Engine.ciGetFormats) return null;
    var list = Engine.ciGetFormats(result.ci.name);
    return list[result.ci.formatIndex || 0] || list[0] || null;
  }

  /* 古体重算入参：当初选「系统自动识别」的按 __auto__ 重新识别，
   * 并把当时的体裁白名单一起带回，避免改字数后沿用旧体裁或放宽识别范围。 */
  function guFormIdOf(base) {
    if (!base) return null;
    return (base.autoForm && Engine && Engine.AUTO_FORM_VALUE)
      ? Engine.AUTO_FORM_VALUE : base.formId;
  }

  function guOptsOf(base) {
    if (base && base.autoForm && base.guAllowedForms && base.guAllowedForms.length) {
      return { allowedForms: base.guAllowedForms.slice() };
    }
    return {};
  }

  /* 词谱字位 → 全局字序的句 / 列映射（与 ciBuildLines 同源） */
  function ciSlotMap(workLines, format) {
    if (!Engine || !Engine.ciBuildLines || !format) return null;
    return Engine.ciBuildLines(workLines.join('').split(''), format).lineMap;
  }

  function ciSlotAt(map, format, lineIndex, charIndex) {
    if (!map || !format) return -1;
    for (var i = 0; i < map.length; i++) {
      if (map[i].line === lineIndex && map[i].col === charIndex) return i;
    }
    return -1;
  }

  function lookupForTrack(ch, track) {
    if (track === 'ci') {
      var P = window.CiPolyphoneData;
      if (!P || !P.has(ch)) {
        return { 已知: false, 平仄: '', 拼音: '', 多音: false, 手动指定: false, 读音数: 0 };
      }
      var opts = P.toneOptions(ch) || [];
      var rs = P.readings(ch) || [];
      return {
        已知: true,
        平仄: opts.length === 1 ? opts[0] : '多',
        拼音: rs.length ? rs[0].pinyin : '',
        多音: opts.length > 1, 手动指定: false, 读音数: opts.length,
        读音: rs
      };
    }
    return Data.lookupChar(ch);
  }

  var currentLineIndex = -1;   // 当前修改第几句（0 基）
  var currentSpan = null;      // 当前选中片段：{ startIndex, length }（在可评分字序列中）
  var currentMode = 'char';    // 'char' 单字 | 'word' 词组
  var workingLines = [];       // 修改中的诗句行（Bug1 后为纯字句，无标点）

  /* 拖拽换位状态（批次③）：仅单字模式；浮层跟随、原字留影、朱线插入、松手 splice */
  var drag = null;             // 当前拖拽会话
  var justDragged = false;     // 吞掉拖拽后紧随的那一次 click，避免误选字
  var dragRaf = 0;             // pointermove 的 rAF 节流句柄
  var LONG_PRESS_MS = 320;     // 长按阈值
  var MOVE_TOLERANCE = 8;      // 超出该位移则视为误触，取消长按计时

  /* 批次④：自定义换字分析状态（只分析，不直接替换 workingLines） */
  var customActive = false;
  var customTarget = '';
  var customExpected = '';
  var lastChangeNote = '';     // 本次修改摘要，返回主界面时用于评分更新反馈
  var activeReadingChar = '';  // 当前正在指定读音的多音字（改动页开关）
  var activeRhymeChar = '';    // 当前正在指定韵部的跨韵部字

  /* 引导词加粗：冒号一并放进 strong.lead */
  function appendLead(host, lead, rest) {
    var el = document.createElement('strong');
    el.className = 'lead';
    el.textContent = lead;
    host.appendChild(el);
    if (rest) host.appendChild(document.createTextNode(rest));
  }

  function isPunctuation(ch) {
    return /[，。！？、；：,.!?;:（）()「」『』《》\s]/.test(ch);
  }

  /* 取某行中非标点的字序列，以及每个字在原字符串中的位置 */
  function lineCharsWithPos(line) {
    var out = [];
    line.split('').forEach(function (ch, pos) {
      if (!isPunctuation(ch)) out.push({ ch: ch, pos: pos });
    });
    return out;
  }

  function showView(which) {
    var main = document.getElementById('view-main');
    var edit = document.getElementById('view-edit');
    if (!main || !edit) return;
    // 修改页有自带的「返回主界面」按钮（会先提交 workingLines）；
    // 全局「返回主菜单」在修改态必须隐藏，避免误触丢弃未提交的修改
    var backMenu = document.getElementById('back-to-menu');
    if (backMenu) backMenu.hidden = (which === 'edit');
    if (which === 'edit') {
      main.hidden = true;
      edit.hidden = false;
    } else {
      edit.hidden = true;
      main.hidden = false;
    }
  }

  /* 渲染修改页顶部的选中句：逐字平仄标注，每字可点 */
  function renderEditPoem(line, lineIndex) {
    var host = document.getElementById('edit-poem');
    if (!host) return;
    host.innerHTML = '';

    var result = window.MainView.getResult();
    var track = trackOf(result);
    var pattern = track === 'jintai' ? Data.getPattern(result.formId, result.patternId) : null;
    var ciFmt = track === 'ci' ? ciFormatOf(result) : null;
    var ciMap = track === 'ci' ? ciSlotMap(workingLines, ciFmt) : null;

    var lineEl = document.createElement('div');
    lineEl.className = 'annotated-line';
    lineEl.setAttribute('data-line-index', String(lineIndex));

    var idx = 0;
    line.split('').forEach(function (ch) {
      if (isPunctuation(ch)) {
        var punct = document.createElement('span');
        punct.className = 'az-punct';
        punct.textContent = ch;
        lineEl.appendChild(punct);
        return;
      }
      var info = lookupForTrack(ch, track);
      var isPoly = !!info.多音;
      var isManual = !!info.手动指定;
      var unit = document.createElement('span');
      unit.className = 'az-char';
      unit.setAttribute('data-char-index', String(idx));

      var mark = document.createElement('span');
      mark.className = 'az-pz';
      // fallback 保持单字「多」，保证逐字对齐
      mark.textContent = info.已知 ? info.平仄 : '多';
      if (isPoly && !isManual) {
        // 多音字未指定：标「多」，避免误以为系统已定死读音
        mark.textContent = '多';
        mark.classList.add('is-poly');
        mark.title = track === 'ci'
          ? '词林多音字（' + (info.读音 || []).map(function (r) {
              return r.tone + '·' + r.rhymeName;
            }).join('、') + '），任一读音满足即通过'
          : '多音字，系统暂按常用读音「' + info.平仄 + '」处理；点这个字可手动指定';
      } else if (isPoly && isManual) {
        // 手动指定后：显示具体平仄 + 朱点视觉标记
        mark.textContent = info.平仄;
        mark.classList.add('is-manual');
        mark.title = '多音字，已按你手动指定的「' + info.平仄 + '」声判定';
      } else if (!info.已知) {
        mark.title = '未收字，暂跳过比对';
      }

      var glyph = document.createElement('span');
      glyph.className = 'az-glyph';
      glyph.textContent = ch;

      unit.appendChild(mark);
      unit.appendChild(glyph);
      unit.addEventListener('click', onCharClick.bind(null, idx));
      // 拖拽换位：与 click 共存，长按触发后吞掉随后的 click
      unit.addEventListener('pointerdown', onCharPointerDown.bind(null, idx, unit));
      lineEl.appendChild(unit);
      idx += 1;
    });

    host.appendChild(lineEl);

    // 应然平仄：词轨取词谱字位流；古体无固定谱，替换为指定提示语；近体沿用格律谱
    var expectedEl = document.getElementById('edit-expected');
    if (expectedEl) {
      expectedEl.innerHTML = '';
      if (track === 'guti') {
        expectedEl.classList.add('is-note');
        expectedEl.textContent = '古体诗无固定平仄谱，此处仅提供逐字读音与通用诗病提示。';
      } else {
        expectedEl.classList.remove('is-note');
        var expected = '';
        var specName = '';
        if (track === 'ci') {
          if (ciMap && ciFmt) {
            expected = ciFmt.slots.map(function (s, i) {
              return (ciMap[i] && ciMap[i].line === lineIndex) ? s.tone : '';
            }).filter(function (x) { return !!x; }).join('');
          }
          specName = '词谱【' + (result.formName || '') + '·' + (result.patternName || '') + '】';
        } else {
          expected = (pattern && pattern.lines[lineIndex]) || '';
          specName = pattern ? (pattern.name + '·' + pattern.note) : '';
        }
        appendLead(expectedEl, '应然平仄：', expected +
          '（' + specName + '，第' + (lineIndex + 1) + '句）');
      }
    }

    var currentEl = document.getElementById('edit-current');
    if (currentEl) {
      var actual = lineCharsWithPos(line).map(function (o) {
        var info = lookupForTrack(o.ch, track);
        // 多音字未手动指定显示「多」，已指定显示具体平仄，与逐字标注口径一致
        if (info.多音 && !info.手动指定) return '多';
        return info.已知 ? info.平仄 : '多';
      }).join('');
      currentEl.innerHTML = '';
      var label2 = document.createElement('strong');
      label2.className = 'lead';
      label2.textContent = '当前平仄：';
      currentEl.appendChild(label2);
      currentEl.appendChild(document.createTextNode(actual));
    }

    // 多音字说明：放在应然/当前平仄模块下方
    var analysis = document.getElementById('edit-analysis-note');
    if (analysis) {
      analysis.textContent = '';
      if (track === 'ci') {
        appendLead(analysis, '注：',
          '此处字音按词林正韵查表，标「多」的字存在多个读音，任一读音满足词谱要求即通过；' +
          '应然平仄来自词谱字位流。');
      } else if (track === 'guti') {
        appendLead(analysis, '注：',
          '古体诗只标实际读音；标「多」的字可在下方指定读音，替换用字后按宽松口径重新计算格律完整度。');
      } else {
        appendLead(analysis, '注：',
          '标注为「多」的字为多音字，系统按常用读音处理；' +
          '带朱点的「平/仄」表示你已手动指定读音。');
      }
    }
  }

  /* ========== 批次③：拖拽换位 ==========
   * 技术要点：拖拽期间只移动 fixed 浮层，不动 DOM 顺序；命中按帧节流；
   * 松手才在 workingLines 字数组上 splice 并重绘，FLIP 补间消除跳变。 */

  function setHint(text) {
    var h = document.getElementById('candidate-hint');
    if (h) h.textContent = text;
  }

  function reducedMotion() {
    return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  }

  function endDragListeners() {
    document.removeEventListener('pointermove', onDragMove, true);
    document.removeEventListener('pointerup', onDragEnd, true);
    document.removeEventListener('pointercancel', onDragCancel, true);
  }

  function animateScale(inner, from, to, duration) {
    if (reducedMotion() || !inner || !inner.animate) return;
    inner.animate(
      [{ transform: 'scale(' + from + ')' }, { transform: 'scale(' + to + ')' }],
      { duration: duration, easing: 'ease-out' }
    );
  }

  /* 浮层收尾：缩回淡出 + 移除朱线；destRect 给定时先滑向目标格位 */
  function settleFloat(d, destRect) {
    var float = d.float, inner = d.inner;
    if (destRect && float && d.rect) {
      var w = d.rect.width || 30, h = d.rect.height || 50;
      float.style.transform = 'translate3d(' +
        Math.round(destRect.left + destRect.width / 2 - w / 2) + 'px,' +
        Math.round(destRect.top + destRect.height / 2 - h / 2) + 'px,0)';
    }
    if (!reducedMotion() && inner && inner.animate) {
      inner.animate(
        [{ transform: 'scale(1.06)', opacity: 1 }, { transform: 'scale(1)', opacity: 0 }],
        { duration: 180, easing: 'ease-out' }
      );
      setTimeout(function () {
        if (float && float.parentNode) float.parentNode.removeChild(float);
      }, 190);
    } else if (float && float.parentNode) {
      float.parentNode.removeChild(float);
    }
    if (d.insertLine && d.insertLine.parentNode) {
      d.insertLine.parentNode.removeChild(d.insertLine);
    }
  }

  /* 清理任何残留会话（含未触发的计时器） */
  function cancelDrag() {
    if (!drag) return;
    var d = drag;
    if (d.timer) { clearTimeout(d.timer); d.timer = null; }
    endDragListeners();
    if (d.active) {
      settleFloat(d, null);
      if (d.unit && d.unit.classList) d.unit.classList.remove('is-ghost-source');
    }
    drag = null;
  }

  function onCharPointerDown(charIndex, unit, e) {
    if (currentMode !== 'char') return;              // 第一版仅单字拖拽
    if (e && e.button !== undefined && e.button !== 0) return;  // 仅鼠标主键/触摸
    if (drag) cancelDrag();
    drag = {
      charIndex: charIndex,
      unit: unit,
      lineEl: unit.parentNode,
      startX: e.clientX, startY: e.clientY,
      lastX: e.clientX, lastY: e.clientY,
      rect: null, timer: null, active: false,
      float: null, inner: null, insertLine: null,
      anchor: null, outside: false
    };
    var d = drag;
    d.timer = setTimeout(function () {
      if (!drag || drag !== d) return;
      d.timer = null;
      beginDrag(d);
    }, LONG_PRESS_MS);
    document.addEventListener('pointermove', onDragMove, true);
    document.addEventListener('pointerup', onDragEnd, true);
    document.addEventListener('pointercancel', onDragCancel, true);
  }

  function beginDrag(d) {
    d.active = true;
    // 若按下瞬间浏览器已产生选区，主动清掉，避免浮层带出蓝色高亮
    if (window.getSelection && window.getSelection().removeAllRanges) {
      window.getSelection().removeAllRanges();
    }
    d.rect = d.unit.getBoundingClientRect ? d.unit.getBoundingClientRect() : null;

    var float = document.createElement('div');
    float.className = 'drag-float';
    float.style.position = 'fixed';
    float.style.left = '0px';
    float.style.top = '0px';
    float.style.pointerEvents = 'none';
    float.style.zIndex = '9999';

    // 字 + 平仄作为整体复制：直接克隆 .az-char 的内部节点
    var inner = document.createElement('div');
    inner.className = 'drag-float-inner';
    inner.innerHTML = d.unit.innerHTML;
    float.appendChild(inner);
    document.body.appendChild(float);

    var line = document.createElement('div');
    line.className = 'drag-insert-line';
    line.style.position = 'fixed';
    line.style.display = 'none';
    document.body.appendChild(line);

    d.float = float; d.inner = inner; d.insertLine = line;
    if (d.unit.classList) d.unit.classList.add('is-ghost-source');
    moveFloat(d, d.lastX, d.lastY);
    animateScale(inner, 1, 1.06, 140);   // 抬起
  }

  function moveFloat(d, x, y) {
    if (!d.float) return;
    var w = (d.rect && d.rect.width) || 30, h = (d.rect && d.rect.height) || 50;
    d.float.style.transform = 'translate3d(' + Math.round(x - w / 2) + 'px,' +
      Math.round(y - h / 2) + 'px,0)';
  }

  /* 目标位：遍历当前行所有非标点字，取最近者；以字矩形中线分左/右决定插前/插后 */
  function updateAnchor(d, x, y) {
    if (!d.insertLine) return;
    var units = d.lineEl && d.lineEl.querySelectorAll
      ? d.lineEl.querySelectorAll('.az-char') : [];
    var best = null, bestDist = Infinity;
    var lineRect = d.lineEl && d.lineEl.getBoundingClientRect
      ? d.lineEl.getBoundingClientRect() : null;
    d.outside = !!(lineRect && (y < lineRect.top - 40 || y > lineRect.bottom + 40));

    for (var i = 0; i < units.length; i++) {
      var u = units[i];
      var r = u.getBoundingClientRect();
      var cx = (r.left + r.right) / 2;
      var dist = Math.abs(x - cx);
      if (dist < bestDist) {
        bestDist = dist;
        best = { el: u, rect: r, cx: cx,
                 index: parseInt(u.getAttribute('data-char-index'), 10) };
      }
    }
    if (!best || d.outside || isNaN(best.index)) {
      d.anchor = null;
      d.insertLine.style.display = 'none';
      return;
    }
    var before = x < best.cx;
    d.anchor = { index: best.index, before: before };
    d.insertLine.style.display = 'block';
    d.insertLine.style.left = Math.round(before ? best.rect.left : best.rect.right) + 'px';
    d.insertLine.style.top = Math.round(best.rect.top) + 'px';
    d.insertLine.style.height = Math.round(best.rect.height) + 'px';
  }

  /* pointermove：未触发长按则判位移；已触发则 rAF 节流更新浮层与插入线 */
  function onDragMove(e) {
    if (!drag) return;
    drag.lastX = e.clientX;
    drag.lastY = e.clientY;
    if (!drag.active) {
      var dx = e.clientX - drag.startX, dy = e.clientY - drag.startY;
      if (dx * dx + dy * dy > MOVE_TOLERANCE * MOVE_TOLERANCE) {
        if (drag.timer) { clearTimeout(drag.timer); drag.timer = null; }
        endDragListeners();
        drag = null;   // 误触，click 仍按普通选字处理
      }
      return;
    }
    if (dragRaf) return;
    dragRaf = requestAnimationFrame(function () {
      dragRaf = 0;
      if (!drag || !drag.active) return;
      moveFloat(drag, drag.lastX, drag.lastY);
      updateAnchor(drag, drag.lastX, drag.lastY);
    });
  }

  /* 重绘后按字位做 FLIP：旧格位矩形 → 新格位矩形，仅用 transform 补间 */
  function flipUnits(beforeRects) {
    var host = document.getElementById('edit-poem');
    if (!host || !host.querySelectorAll || reducedMotion()) return;
    var us = host.querySelectorAll('.az-char');
    for (var i = 0; i < us.length; i++) {
      var idx = us[i].getAttribute('data-char-index');
      var old = beforeRects[idx];
      if (!old || !us[i].getBoundingClientRect || !us[i].animate) continue;
      var now = us[i].getBoundingClientRect();
      var dx = old.left - now.left, dy = old.top - now.top;
      if (Math.abs(dx) < 0.5 && Math.abs(dy) < 0.5) continue;
      us[i].animate(
        [{ transform: 'translate(' + dx + 'px,' + dy + 'px)' },
         { transform: 'translate(0,0)' }],
        { duration: 180, easing: 'ease-out' }
      );
    }
  }

  function applyMove(d, anchor) {
    var line = workingLines[currentLineIndex];
    var chars = line.split('');   // 纯字句：字位下标即数组下标
    var from = d.charIndex;
    if (from < 0 || from >= chars.length) return;
    var ch = chars[from];

    var host = document.getElementById('edit-poem');
    var beforeRects = {};
    if (host && host.querySelectorAll) {
      var oldUnits = host.querySelectorAll('.az-char');
      for (var i = 0; i < oldUnits.length; i++) {
        beforeRects[oldUnits[i].getAttribute('data-char-index')] =
          oldUnits[i].getBoundingClientRect();
      }
    }

    var target = anchor.index + (anchor.before ? 0 : 1);
    chars.splice(from, 1);
    if (target > from) target -= 1;    // 原位在前，删除后目标左移一格
    if (target < 0) target = 0;
    if (target > chars.length) target = chars.length;
    var dest = target;
    chars.splice(target, 0, ch);
    workingLines[currentLineIndex] = chars.join('');

    renderEditPoem(workingLines[currentLineIndex], currentLineIndex);
    flipUnits(beforeRects);

    var destRect = null;
    if (host && host.querySelectorAll) {
      var newUnits = host.querySelectorAll('.az-char');
      if (newUnits[dest]) destRect = newUnits[dest].getBoundingClientRect();
    }
    settleFloat(d, destRect);

    currentSpan = null;
    deactivateCustom();   // 换位后原位置失效，分析区退回未激活
    highlightSpan();
    var list = document.getElementById('candidate-list');
    if (list) list.innerHTML = '';
    setHint('已将「' + ch + '」移到第 ' + (dest + 1) + ' 字' +
      (anchor.before ? '之前' : '之后') + '；返回主界面时统一重新计算完整度。');
    lastChangeNote = '第' + (currentLineIndex + 1) + '句「' + ch + '」移到第' +
      (dest + 1) + '字' + (anchor.before ? '之前' : '之后');
    justDragged = true;
    queueSwallowClick();
  }

  /* 只吞掉拖拽后诗句区内的那一次 click（避免误选字）；
   * 按钮点击不受影响，60ms 兜底解绑。 */
  function queueSwallowClick() {
    function swallow(e) {
      var t = e && e.target;
      var inPoem = !t || !!(t.closest && t.closest('#edit-poem'));
      if (inPoem && e) { e.stopPropagation(); e.preventDefault(); }
      document.removeEventListener('click', swallow, true);
    }
    document.addEventListener('click', swallow, true);
    setTimeout(function () { document.removeEventListener('click', swallow, true); }, 60);
  }

  function onDragEnd(e) {
    if (!drag) return;
    var d = drag;
    if (d.timer) { clearTimeout(d.timer); d.timer = null; }
    endDragListeners();
    if (dragRaf) { cancelAnimationFrame(dragRaf); dragRaf = 0; }
    if (!d.active) { drag = null; return; }   // 短按：交给 click 选字

    updateAnchor(d, e.clientX, e.clientY);   // 以松手位置为最终目标
    if (d.anchor && !d.outside && currentLineIndex >= 0 && currentMode === 'char') {
      applyMove(d, d.anchor);
    } else {
      settleFloat(d, null);
      if (d.unit && d.unit.classList) d.unit.classList.remove('is-ghost-source');
      setHint('已取消拖动，字序未变。');
    }
    drag = null;
  }

  function onDragCancel() {
    if (!drag) return;
    cancelDrag();
    setHint('已取消拖动，字序未变。');
  }

  /* 通用候选渲染 —— 四档分级 + 同义/格律两区严格分离
   * 档位依据「同义候选中的合律数 fitCount」（格律参考字不计入）：
   *   A 充足(>=3)：同义候选合律组在前、其他在后，保持现状
   *   B 偏少(1-2)：同义区底部温和提示
   *   C 为零(0但有同义)：醒目提示 + 补格律参考字区
   *   D 空候选(0且无同义)：提示暂无同义 + 只显示格律参考字区
   * 文案：同义区标题「同义参考候选」，格律区标题「格律参考字（非同义词，仅供平仄参考）」，
   * 两区用不同标题色与底色区分，严禁混排。 */
  function renderCandidates(target, expected, pool, hintText) {
    var host = document.getElementById('candidate-list');
    var hint = document.getElementById('candidate-hint');
    if (!host) return;
    host.innerHTML = '';
    if (hint) hint.textContent = hintText;

    // 去重（同字词按首次出现）
    var seen = {}, unique = [];
    pool.forEach(function (item) {
      var label = item.字 || item.词;
      if (!seen[label]) { seen[label] = true; unique.push(item); }
    });

    // 分离同义候选 与 格律参考字（含旧标记"同平仄"）
    var syn = [], rhythm = [];
    unique.forEach(function (item) {
      if (item.参考 === '格律参考' || item.参考 === '同平仄') rhythm.push(item);
      else syn.push(item);
    });

    // 同义候选按合律分组：词谱「中」位与古体无固定谱时不分合律/不合律
    var free = !expected || expected === '中';
    var preferred = [], others = [], fitCount = 0;
    syn.forEach(function (item) {
      if (free || item.平仄 === expected) { preferred.push(item); fitCount++; }
      else others.push(item);
    });
    preferred = preferred.slice(0, 5);
    others = others.slice(0, 5);

    var tier = fitCount >= 3 ? 'A' : (fitCount >= 1 ? 'B' : (syn.length ? 'C' : 'D'));

    if (!syn.length && !rhythm.length) {
      var empty = document.createElement('p');
      empty.className = 'candidate-empty';
      empty.textContent = '「' + target + '」暂无候选。';
      host.appendChild(empty);
      return;
    }

    function makeButton(item, isPreferred, isRhythm) {
      var text = item.字 || item.词;
      var btn = document.createElement('button');
      btn.className = 'candidate-item' + (isPreferred ? ' is-preferred' : '') +
                      (isRhythm ? ' is-rhythm-ref' : '');
      btn.type = 'button';
      if (isRhythm) btn.title = '非同义词，仅按平仄提供参考';
      var glyph = document.createElement('span');
      glyph.textContent = text;
      var pz = document.createElement('span');
      pz.className = 'cand-pz';
      pz.textContent = item.平仄;
      btn.appendChild(glyph);
      btn.appendChild(pz);
      btn.addEventListener('click', onCandidateClick.bind(null, text));
      return btn;
    }

    function appendItemsRow(parent, items, isPreferred, isRhythm) {
      if (!items.length) return;
      var row = document.createElement('div');
      row.className = 'candidate-group-items';
      items.forEach(function (item) { row.appendChild(makeButton(item, isPreferred, isRhythm)); });
      parent.appendChild(row);
    }

    // —— 区一：同义参考候选 ——
    if (syn.length) {
      var synSection = document.createElement('div');
      synSection.className = 'candidate-section candidate-section-syn';
      var synTitle = document.createElement('div');
      synTitle.className = 'candidate-section-title';
      synTitle.textContent = '同义参考候选';
      synSection.appendChild(synTitle);

      if (tier === 'B') {
        var mild = document.createElement('p');
        mild.className = 'candidate-note candidate-note-mild';
        mild.textContent = '合律候选较少，选后仍可能不合律。';
        synSection.appendChild(mild);
      } else if (tier === 'C') {
        var alert = document.createElement('p');
        alert.className = 'candidate-note candidate-note-alert';
        alert.textContent = '同义候选全不合律，选后仍会扣除格律完整度。';
        synSection.appendChild(alert);
      }

      function appendGroup(titleText, items, isPreferred) {
        if (!items.length) return;
        var group = document.createElement('div');
        group.className = 'candidate-group';
        var label = document.createElement('div');
        label.className = 'candidate-group-label';
        label.textContent = titleText;
        group.appendChild(label);
        appendItemsRow(group, items, isPreferred, false);
        synSection.appendChild(group);
      }
      appendGroup('合律候选 · ' + (free ? (expected || '平仄不限') : expected), preferred, true);
      appendGroup('其他候选', others, false);
      host.appendChild(synSection);
    } else if (tier === 'D') {
      var dNote = document.createElement('p');
      dNote.className = 'candidate-note candidate-note-mild';
      dNote.textContent = '「' + target + '」暂无同义候选。';
      host.appendChild(dNote);
    }

    // —— 区二：格律参考字（非同义词）——
    if (rhythm.length) {
      var rSection = document.createElement('div');
      rSection.className = 'candidate-section candidate-section-rhythm';
      var rTitle = document.createElement('div');
      rTitle.className = 'candidate-section-title';
      rTitle.textContent = '格律参考字（非同义词，仅供平仄参考）';
      rSection.appendChild(rTitle);
      appendItemsRow(rSection, rhythm.slice(0, 5), false, true);
      host.appendChild(rSection);
    }
  }

  /* ========== 多音字手动指定开关 ==========
   * 只对多音字显示；切换后写入持久化覆盖，返回主界面时评分与规则同步采用。 */
  function readingEls() {
    return {
      root: document.getElementById('reading-switch'),
      label: document.getElementById('reading-switch-label'),
      reset: document.getElementById('reading-reset'),
      tip: document.getElementById('reading-switch-tip'),
      btns: document.querySelectorAll('#reading-switch .reading-btn')
    };
  }

  function hideReadingSwitch() {
    activeReadingChar = '';
    var e = readingEls();
    if (e.root) e.root.hidden = true;
    hideRhymeGroupSwitch();
  }

  function showReadingSwitch(ch) {
    var e = readingEls();
    if (!e.root || !Data.getReadingInfo) return;
    var info = Data.getReadingInfo(ch);
    if (!info || !info.已知 || !info.多音) { e.root.hidden = true; return; }

    activeReadingChar = ch;
    e.root.hidden = false;
    if (e.label) e.label.textContent = '「' + ch + '」是多音字，请选择这首诗里想用的读音：';
    if (e.reset) e.reset.hidden = !info.手动指定;
    for (var i = 0; i < e.btns.length; i++) {
      e.btns[i].classList.toggle('is-active', e.btns[i].getAttribute('data-reading') === info.当前);
    }
    if (e.tip) {
      e.tip.textContent = '系统默认按【' + info.默认读音 + '】声判定；当前' +
        (info.手动指定 ? '按你指定的' : '按系统的') + '【' + info.当前 + '】声。' +
        '选定后，主界面标注、平仄出入和格律检测都会统一按你的选择来。';
    }
  }

  /* 跨韵部多音字：严格韵部判定后，同一平仄也可能分属不同韵部，需单独指定 */
  function rhymeGroupEls() {
    return {
      root: document.getElementById('rhyme-group-switch'),
      label: document.getElementById('rhyme-group-label'),
      buttons: document.getElementById('rhyme-group-buttons')
    };
  }
  function hideRhymeGroupSwitch() {
    activeRhymeChar = '';
    var e = rhymeGroupEls();
    if (e.root) e.root.hidden = true;
  }
  function showRhymeGroupSwitch(ch) {
    var e = rhymeGroupEls();
    if (!e.root || !e.buttons || !Data.getRhymeGroupChoices) { hideRhymeGroupSwitch(); return; }
    var choices = Data.getRhymeGroupChoices(ch);
    if (!choices || choices.length < 2) { hideRhymeGroupSwitch(); return; }
    activeRhymeChar = ch;
    e.root.hidden = false;
    if (e.label) {
      e.label.textContent = '「' + ch + '」在当前韵谱中有多个韵部读音，请选择这首诗里要用的韵部：';
    }
    e.buttons.innerHTML = '';
    choices.forEach(function (item) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'rhyme-group-btn' + (item.active ? ' is-active' : '');
      b.textContent = item.group + (item.isDefault ? '（默认）' : '');
      b.addEventListener('click', function () {
        if (!Data.setRhymeGroupOverride || !Data.setRhymeGroupOverride(ch, item.group)) return;
        refreshAfterReadingChange(ch, item.group, false, 'rhyme');
      });
      e.buttons.appendChild(b);
    });
  }
  function showContextSwitches(ch) {
    // 词轨多音字按「任一读音满足即通过」判定，不提供诗轨式手动指定；
    // 词林读音与应然平仄在逐字 title 和「当前平仄」中已完整展示。
    if (trackOf(window.MainView.getResult()) === 'ci') {
      hideReadingSwitch();
      return;
    }
    showReadingSwitch(ch);
    showRhymeGroupSwitch(ch);
  }

  function refreshAfterReadingChange(ch, value, isReset, kind) {
    if (currentLineIndex < 0) return;
    renderEditPoem(workingLines[currentLineIndex], currentLineIndex);
    showContextSwitches(ch);
    if (customActive) analyzeCustom();
    if (kind === 'rhyme') {
      setHint(isReset
        ? '「' + ch + '」已恢复默认韵部【' + value + '】。'
        : '「' + ch + '」已指定韵部【' + value + '】，押韵检测将按此韵部判定。');
      lastChangeNote = '第' + (currentLineIndex + 1) + '句「' + ch + '」' +
        (isReset ? '恢复默认韵部' : '改押') + '【' + value + '】';
      return;
    }
    setHint(isReset
      ? '「' + ch + '」已恢复系统默认读音【' + value + '】。'
      : '「' + ch + '」已指定为【' + value + '】声，返回主界面后全部按此读音判定。');
    lastChangeNote = '第' + (currentLineIndex + 1) + '句「' + ch + '」' +
      (isReset ? '恢复默认读音' : '改读') + '【' + value + '】';
  }

  function onReadingButtonClick(pz) {
    if (!activeReadingChar || !pz || !Data.setReadingOverride) return;
    Data.setReadingOverride(activeReadingChar, pz);
    refreshAfterReadingChange(activeReadingChar, pz, false);
  }

  function onReadingResetClick() {
    if (!activeReadingChar || !Data.clearReadingOverride) return;
    var info = Data.getReadingInfo(activeReadingChar);
    Data.clearReadingOverride(activeReadingChar);
    if (Data.clearRhymeGroupOverride) Data.clearRhymeGroupOverride(activeReadingChar);
    refreshAfterReadingChange(activeReadingChar, info.默认读音, true);
  }

  /* 高亮当前选中的片段（单字 1 格，词 N 格） */
  function highlightSpan() {
    var units = document.querySelectorAll('#edit-poem .az-char');
    for (var i = 0; i < units.length; i++) {
      var on = currentSpan && i >= currentSpan.startIndex &&
               i < currentSpan.startIndex + currentSpan.length;
      units[i].classList.toggle('is-selected', !!on);
    }
  }

  /* ========== 批次④：自定义换字分析 ==========
   * 选中字后激活输入框；输入即时查表平仄，并把该字代入当前句副本，
   * 复用 RhythmRules.detect() 比较代入前后五条规则，标出"新引入违规"。 */

  function customEls() {
    return {
      status: document.getElementById('custom-status'),
      input: document.getElementById('custom-char'),
      apply: document.getElementById('custom-apply'),
      tip: document.getElementById('custom-tip'),
      result: document.getElementById('custom-result')
    };
  }

  function deactivateCustom() {
    customActive = false;
    customTarget = '';
    customExpected = '';
    var e = customEls();
    if (e.status) {
      e.status.textContent = '先在上方诗句中选中一个字，再在此输入想改的字。';
      e.status.classList.remove('is-active');
    }
    if (e.input) { e.input.value = ''; e.input.disabled = true; }
    if (e.apply) e.apply.disabled = true;
    if (e.tip) e.tip.textContent = '';
    if (e.result) e.result.innerHTML = '';
    hideReadingSwitch();
  }

  function activateCustom(target, expected) {
    customActive = true;
    customTarget = target;
    customExpected = expected;
    var e = customEls();
    if (e.status) {
      e.status.textContent = '';
      if (trackOf(window.MainView.getResult()) === 'guti') {
        appendLead(e.status, '正在修改位置：', '「' + target + '」（古体诗无固定平仄谱，仅参考读音与诗病）');
      } else {
        appendLead(e.status, '正在修改位置：', '「' + target + '」，应然平仄：「' + expected + '」');
      }
      e.status.classList.add('is-active');
    }
    if (e.input) { e.input.value = ''; e.input.disabled = false; }
    if (e.apply) e.apply.disabled = true;
    if (e.tip) e.tip.textContent = '输入一个字，即时分析平仄与格律影响；确认后才替换';
    if (e.result) e.result.innerHTML = '';
  }

  /* 代入后的前后对比行：三轨共用，只换比较项名称与数值来源 */
  function appendCompareRow(host, name, beforeText, afterText, worse) {
    var row = document.createElement('div');
    row.className = 'custom-rule-row';
    var n = document.createElement('span');
    n.className = 'custom-rule-name';
    n.textContent = name;
    var st = document.createElement('span');
    st.className = 'custom-rule-status ' + (worse ? 'is-new-fail' : 'is-pass');
    st.textContent = worse ? '新引入违规' : '未变差';
    var note = document.createElement('span');
    note.className = 'custom-rule-note';
    note.textContent = beforeText + ' → ' + afterText;
    row.appendChild(n);
    row.appendChild(st);
    row.appendChild(note);
    host.appendChild(row);
  }

  function analyzeCustom() {
    var e = customEls();
    if (!customActive || !e.input) return;
    var raw = String(e.input.value || '');
    var ch = raw.charAt(raw.length - 1);   // 输入法组合期间可能带拼音，取最后一个字
    if (!ch) {
      if (e.result) e.result.innerHTML = '';
      if (e.apply) e.apply.disabled = true;
      return;
    }

    var result = window.MainView.getResult();
    var track = trackOf(result);
    var info = lookupForTrack(ch, track);
    var pz = info && info.已知 ? info.平仄 : '多';
    var expectText = String(customExpected || '');
    var freeSlot = !expectText || expectText === '中';
    var fit = freeSlot || (expectText.length > 1
      ? expectText.indexOf(pz) >= 0 : pz === expectText);

    // 只有字典中已知平仄的字才允许确认替换；未收字保持禁用
    if (e.apply) {
      e.apply.disabled = !(info && info.已知 && currentLineIndex >= 0 && currentSpan);
    }

    var host = e.result;
    host.innerHTML = '';

    function appendP(text, cls) {
      var p = document.createElement('p');
      p.className = 'custom-result-head' + (cls ? ' ' + cls : '');
      p.textContent = text;
      host.appendChild(p);
    }

    if (track === 'guti') {
      appendP('「' + ch + '」当前平仄：' + pz + '；古体诗无固定平仄谱，不做应然比对。', 'is-unknown');
    } else if (info && info.已知) {
      var head = '「' + ch + '」当前平仄：' + pz + '；应然平仄：' + expectText +
        ' —— ' + (fit ? '符合' : '不符合') +
        (track === 'ci' ? '（已按词林正韵校验字音）' : '');
      appendP(head, fit ? 'is-fit' : 'is-unfit');
    } else {
      appendP('「' + ch + '」为多音/未收字，平仄未定（按「多」显示），无法判定是否符合应然「' +
        expectText + '」。', 'is-unknown');
    }

    // ---- 词轨：用词谱 + 词林正韵试算，不走诗轨 RhythmRules ----
    if (track === 'ci') {
      var fmt = ciFormatOf(result);
      var baseChars = workingLines.join('').split('');
      var flatPos = 0;
      for (var w = 0; w < currentLineIndex; w++) flatPos += (workingLines[w] || '').length;
      flatPos += currentSpan ? currentSpan.startIndex : 0;
      if (!fmt || flatPos < 0 || flatPos >= baseChars.length) {
        var c0 = document.createElement('p');
        c0.className = 'custom-rule-note';
        c0.textContent = '字数与词谱字位不符，规则试算已跳过。';
        host.appendChild(c0);
        return;
      }
      var trialChars = baseChars.slice();
      trialChars[flatPos] = ch;
      var ciBase = Engine.ciScoreWithPattern(baseChars, fmt);
      var ciTrial = Engine.ciScoreWithPattern(trialChars, fmt);
      appendCompareRow(host, '平仄合谱', '不合谱 ' + ciBase.pingze.mismatch + ' 处',
        '不合谱 ' + ciTrial.pingze.mismatch + ' 处', ciTrial.pingze.mismatch > ciBase.pingze.mismatch);
      appendCompareRow(host, '词林押韵', '串韵 ' + ciBase.rhyme.cutCount + ' 处',
        '串韵 ' + ciTrial.rhyme.cutCount + ' 处', ciTrial.rhyme.cutCount > ciBase.rhyme.cutCount);
      appendCompareRow(host, '格律完整度', ciBase.total + '%', ciTrial.total + '%',
        ciTrial.total < ciBase.total);
      var ciFoot = document.createElement('p');
      ciFoot.className = 'custom-rule-note';
      ciFoot.textContent = '以上按当前词谱与词林正韵十九部试算，仅作分析；确认后才替换原字。';
      host.appendChild(ciFoot);
      return;
    }

    // ---- 古体：按宽松口径试算押韵 / 诗病 / 完整度 ----
    if (track === 'guti') {
      var trialGu = workingLines.slice();
      var guArr = (trialGu[currentLineIndex] || '').split('');
      var guPos = currentSpan ? currentSpan.startIndex : 0;
      if (guPos >= 0 && guPos < guArr.length) guArr[guPos] = ch;
      trialGu[currentLineIndex] = guArr.join('');
      var guForm = guFormIdOf(result), guOpts = guOptsOf(result);
      var guBase = Engine.guScore(workingLines.join('\n'), guForm, guOpts);
      var guTrial = Engine.guScore(trialGu.join('\n'), guForm, guOpts);
      if (guBase._status === 'ok' && guTrial._status === 'ok') {
        appendCompareRow(host, '押韵（含换韵）', '串韵 ' + guBase.rhyme.cutCount + ' 处',
          '串韵 ' + guTrial.rhyme.cutCount + ' 处', guTrial.rhyme.cutCount > guBase.rhyme.cutCount);
        appendCompareRow(host, '重字', guBase.deductions.faults.chongzi + ' 处',
          guTrial.deductions.faults.chongzi + ' 处',
          guTrial.deductions.faults.chongzi > guBase.deductions.faults.chongzi);
        appendCompareRow(host, '连韵', guBase.deductions.faults.lianyun + ' 处',
          guTrial.deductions.faults.lianyun + ' 处',
          guTrial.deductions.faults.lianyun > guBase.deductions.faults.lianyun);
        appendCompareRow(host, '格律完整度', guBase.total + '%', guTrial.total + '%',
          guTrial.total < guBase.total);
      }
      var guFoot = document.createElement('p');
      guFoot.className = 'custom-rule-note';
      guFoot.textContent = '古体诗按宽松口径试算（押韵 + 齐言 + 通用诗病），不比对平仄谱；确认后才替换原字。';
      host.appendChild(guFoot);
      return;
    }

    // ---- 近体：原有 RhythmRules.detect 前后对比 ----
    var Rules = window.RhythmRules;
    var pattern = result && Data.getPattern(result.formId, result.patternId);
    if (!Rules || !pattern || currentLineIndex < 0) {
      var s0 = document.createElement('p');
      s0.className = 'custom-rule-note';
      s0.textContent = '规则模块未就绪，仅完成平仄分析。';
      host.appendChild(s0);
      return;
    }

    var base = Rules.detect(workingLines, pattern);
    var trialLines = workingLines.slice();
    var arr = (trialLines[currentLineIndex] || '').split('');
    var pos = currentSpan ? currentSpan.startIndex : 0;
    if (pos >= 0 && pos < arr.length) arr[pos] = ch;
    trialLines[currentLineIndex] = arr.join('');
    var trial = Rules.detect(trialLines, pattern);

    if (base.structureError || trial.structureError) {
      var s1 = document.createElement('p');
      s1.className = 'custom-rule-note';
      s1.textContent = '句数或字数与格律谱不符，规则检测已跳过。';
      host.appendChild(s1);
      return;
    }

    var baseMap = {};
    base.checks.forEach(function (c) { baseMap[c.key] = c; });

    trial.checks.forEach(function (c) {
      var before = baseMap[c.key];
      var isNewFail = c.status === '违规' && (!before || before.status !== '违规');
      var wasFail = c.status === '违规' && before && before.status === '违规';
      var cls = isNewFail ? 'is-new-fail' :
        (c.status === '通过' ? 'is-pass' : (c.status === '未判定' ? 'is-unknown' : ''));

      var row = document.createElement('div');
      row.className = 'custom-rule-row';
      var name = document.createElement('span');
      name.className = 'custom-rule-name';
      name.textContent = c.name;
      var st = document.createElement('span');
      st.className = 'custom-rule-status ' + cls;
      st.textContent = isNewFail ? '新引入违规' : (wasFail ? '原本违规' : c.status);
      var note = document.createElement('span');
      note.className = 'custom-rule-note';
      note.textContent = isNewFail ? c.notes.join('；') :
        (wasFail ? '原句已有该问题' : (c.status === '未判定' ? c.notes.join('；') : ''));
      row.appendChild(name);
      row.appendChild(st);
      row.appendChild(note);
      host.appendChild(row);
    });

    var foot = document.createElement('p');
    foot.className = 'custom-rule-note';
    foot.textContent = '以上为代入后的规则检测结论（' +
      (window.PoemData && window.PoemData.getRhymeSystemName ? window.PoemData.getRhymeSystemName() : '中华新韵') +
      '口径），仅作分析；确认后才替换原字。';
    host.appendChild(foot);
  }

  /* 确认替换：把自定义分析用的临时字正式写入当前句，留在修改页继续改 */
  function applyCustom() {
    var e = customEls();
    if (!customActive || !e.input || !e.apply || e.apply.disabled) return;
    var raw = String(e.input.value || '');
    var ch = raw.charAt(raw.length - 1);
    var info = lookupForTrack(ch, trackOf(window.MainView.getResult()));
    if (!info || !info.已知 || currentLineIndex < 0 || !currentSpan) return;

    var arr = (workingLines[currentLineIndex] || '').split('');
    var pos = currentSpan.startIndex;
    if (pos < 0 || pos >= arr.length) return;
    var old = arr[pos];
    arr[pos] = ch;
    workingLines[currentLineIndex] = arr.join('');

    // 整句重绘：逐字平仄标注与「当前平仄」立即同步刷新
    renderEditPoem(workingLines[currentLineIndex], currentLineIndex);

    currentSpan = null;
    deactivateCustom();
    highlightSpan();
    var list = document.getElementById('candidate-list');
    if (list) list.innerHTML = '';
    setHint('已将第 ' + (pos + 1) + ' 字「' + old + '」替换为「' + ch + '」，可继续选字修改。');
    lastChangeNote = '第' + (currentLineIndex + 1) + '句第' + (pos + 1) + '字「' + old + '」→「' + ch + '」';
  }

  function defaultHint() {
    return currentMode === 'word'
      ? '词组模式：点击上方某字，尝试整体换词；词库无该词时按单字提供参考（合律者在前）。'
      : '点击上方诗句中的某个字，查看同义候选字（合律者在前）。';
  }

  /* 取某位置应然平仄：近体查律谱、词轨查词谱字位、古体返回空（无固定谱） */
  function expectedFor(result, lineIndex, charIndex) {
    var track = trackOf(result);
    if (track === 'jintai') {
      var p = Data.getPattern(result.formId, result.patternId);
      return p ? ((p.lines[lineIndex] || '').charAt(charIndex) || '') : '';
    }
    if (track === 'ci') {
      var fmt = ciFormatOf(result);
      if (!fmt) return '';
      var slot = ciSlotAt(ciSlotMap(workingLines, fmt), fmt, lineIndex, charIndex);
      return slot >= 0 ? fmt.slots[slot].tone : '';
    }
    return '';
  }

  function candidateHintFor(track, target, expected) {
    if (track === 'guti') {
      return '「' + target + '」古体诗无固定平仄谱，以下为同义参考候选（由你自行选择）：';
    }
    if (expected === '中') {
      return '「' + target + '」位于词谱「中」位，平仄皆可，以下为同义参考候选：';
    }
    return '「' + target + '」位置应为「' + expected + '」，以下为同义参考候选（合律者在前，由你自行选择）：';
  }

  /* 点击单字：char 模式走字候选；word 模式先尝试最长匹配整词 */
  function onCharClick(charIndex) {
    if (justDragged) { justDragged = false; return; }   // 拖拽完成后的那一次 click 不选字
    if (currentMode === 'word') {
      onWordClick(charIndex);
      return;
    }
    currentSpan = { startIndex: charIndex, length: 1 };
    highlightSpan();

    if (currentLineIndex < 0) return;
    var line = workingLines[currentLineIndex];
    var chars = lineCharsWithPos(line);
    if (charIndex >= chars.length) return;
    var target = chars[charIndex].ch;

    var result = window.MainView.getResult();
    var track = trackOf(result);
    var expected = expectedFor(result, currentLineIndex, charIndex);

    activateCustom(target, expected);
    showContextSwitches(target);
    renderCandidates(target, expected, Data.getSynonyms(target),
      candidateHintFor(track, target, expected));
  }

  /* 词组模式：从点击字起最长匹配；命中则按整词应然平仄筛候选，
   * 未命中则回退单字，并给出「已按单字提供参考」提示。 */
  function onWordClick(charIndex) {
    if (currentLineIndex < 0) return;
    var line = workingLines[currentLineIndex];
    var chars = lineCharsWithPos(line);
    if (charIndex >= chars.length) return;
    var target = chars[charIndex].ch;

    var result = window.MainView.getResult();
    var track = trackOf(result);

    var match = Data.findWordAt(chars.map(function (o) { return o.ch; }), charIndex);
    if (match && match.length > 1) {
      // 用整词起点定位（点击字可能是词的第 2 个字），而非点击位置
      currentSpan = { startIndex: match.start, length: match.length };
      var expectedWord = '';
      for (var k = 0; k < match.length; k++) {
        expectedWord += expectedFor(result, currentLineIndex, match.start + k);
      }
      activateCustom(match.word, expectedWord);
      if (track === 'ci') hideReadingSwitch();
      else showContextSwitches(target);
      renderCandidates(match.word, expectedWord, Data.getWordSynonyms(match.word),
        candidateHintFor(track, match.word, expectedWord));
    } else {
      currentSpan = { startIndex: charIndex, length: 1 };
      var expectedChar = expectedFor(result, currentLineIndex, charIndex);
      activateCustom(target, expectedChar);
      showContextSwitches(target);
      renderCandidates(target, expectedChar, Data.getSynonyms(target),
        candidateHintFor(track, target, expectedChar));
    }
    highlightSpan();
  }

  /* 切换单字 / 词组模式 */
  function setMode(mode) {
    cancelDrag();       // 切模式时终止任何拖拽会话
    deactivateCustom(); // 换粒度后原选中片段失效，分析区退回未激活
    currentMode = mode;
    var btns = document.querySelectorAll('#mode-switch .mode-btn');
    for (var i = 0; i < btns.length; i++) {
      btns[i].classList.toggle('is-active', btns[i].getAttribute('data-mode') === mode);
    }
    currentSpan = null;
    highlightSpan();
    var hint = document.getElementById('candidate-hint');
    if (hint) hint.textContent = defaultHint();
    var host = document.getElementById('candidate-list');
    if (host) host.innerHTML = '';
  }

  /* 统一提交：换字与拖拽换位都只改 workingLines，返回主界面时才重算一次评分 */
  function commitWorkingLines() {
    var base = window.MainView.getResult();
    if (!base || currentLineIndex < 0) return;
    var prevTotal = base.total;
    var track = trackOf(base);
    var rawScored;

    if (track === 'ci') {
      // 词轨：沿用当前词牌体格，按词林正韵重算平仄/押韵，不误用诗轨引擎
      var fmt = ciFormatOf(base);
      if (!fmt) return;
      rawScored = Engine.ciScoreWithPattern(workingLines.join('').split(''), fmt);
      rawScored.patternSelection = base.patternSelection || {
        source: 'fixed', reason: '沿用当前词牌体格重评', confidence: 1
      };
    } else if (track === 'guti') {
      // 古体：按宽松口径重算押韵 / 齐言 / 通用诗病
      // 自动识别体裁须按 __auto__ 重算，否则改字数后仍沿用旧体、误报格式错误
      rawScored = Engine.guScore(workingLines.join('\n'), guFormIdOf(base), guOptsOf(base));
    } else {
      // 近体：自动谱随诗句改动重新四谱择优；手动谱则继续沿用用户指定
      var patternOpts = {};
      if (base.patternSelection && base.patternSelection.source === 'manual') {
        patternOpts.patternId = base.patternId;
      }
      rawScored = Engine.score(workingLines, base.formId, patternOpts);
    }

    // 改后不满足结构（如字数不齐）：不覆盖主界面结果，留在修改页提示
    if (rawScored && rawScored._status === 'error') {
      setHint('改后不满足结构要求，未提交：' +
        String(rawScored.message || '').replace('【格式错误】', '') + '请继续调整，或撤回本次改动。');
      return false;
    }

    var scored = Engine.arbitrate(rawScored);
    // 诗题由主界面输入，重评时沿用，避免修改页返回后丢失
    if (base.title) scored.title = base.title;
    // 带上来源信息，主界面据此播放「刚刚更新」反馈（分数相同也可见）
    window.MainView.applyResult(scored, {
      fromEdit: true,
      prevTotal: prevTotal,
      note: lastChangeNote,
      lines: workingLines.slice()
    });
    lastChangeNote = '';
    return true;
  }

  /* 用户选定候选：只替换该字/词并停留在修改页；返回主界面时才统一重新计算完整度 */
  function onCandidateClick(newText) {
    if (currentLineIndex < 0 || !currentSpan) return;
    var line = workingLines[currentLineIndex];
    var chars = lineCharsWithPos(line);
    if (currentSpan.startIndex >= chars.length) return;

    var startPos = chars[currentSpan.startIndex].pos;
    var arr = line.split('');
    var inserted = String(newText).split('');
    // 词谱字数固定：词轨换词必须等长，否则整篇字位会错位
    if (trackOf(window.MainView.getResult()) === 'ci' && inserted.length !== currentSpan.length) {
      setHint('词牌字数固定，请选择与当前片段等长的候选。');
      return;
    }
    var oldText = arr.slice(startPos, startPos + currentSpan.length).join('');
    // 纯字句下标连续：从 startPos 起替换 currentSpan.length 个字
    arr.splice.apply(arr, [startPos, currentSpan.length].concat(inserted));
    workingLines[currentLineIndex] = arr.join('');

    // 立即重绘该句：逐字平仄与「当前平仄」同步刷新，但不离开修改页
    renderEditPoem(workingLines[currentLineIndex], currentLineIndex);
    currentSpan = null;
    deactivateCustom();
    highlightSpan();
    var list = document.getElementById('candidate-list');
    if (list) list.innerHTML = '';
    setHint('已将「' + oldText + '」替换为「' + newText + '」，可继续选字修改。');
    lastChangeNote = '第' + (currentLineIndex + 1) + '句「' + oldText + '」→「' + newText + '」';
  }

  function resetAndBack() {
    cancelDrag();          // 返回前清理任何拖拽残留
    deactivateCustom();    // 离开修改页，分析区复位
    if (commitWorkingLines() === false) return; // 结构不符：留在修改页继续调整
    currentLineIndex = -1;
    currentSpan = null;
    var hint = document.getElementById('candidate-hint');
    if (hint) hint.textContent = defaultHint();
    var host = document.getElementById('candidate-list');
    if (host) host.innerHTML = '';
    showView('main');
  }

  /* 逐句点击入口：由 app.js 在渲染主界面标注诗句时绑定 */
  function enterEdit(lineIndex) {
    var result = window.MainView.getResult();
    if (!result) return;
    cancelDrag();
    deactivateCustom();
    lastChangeNote = '';
    currentLineIndex = lineIndex;
    currentSpan = null;
    workingLines = result.lines.slice();

    var lineNo = document.getElementById('edit-line-no');
    if (lineNo) {
      lineNo.textContent = '第 ' + (lineIndex + 1) + ' 句 / 共 ' + result.lines.length + ' 句';
    }
    var hint = document.getElementById('candidate-hint');
    if (hint) hint.textContent = defaultHint();
    var host = document.getElementById('candidate-list');
    if (host) host.innerHTML = '';
    renderEditPoem(workingLines[lineIndex], lineIndex);
    showView('edit');
  }

  function init() {
    var back = document.getElementById('back-btn');
    if (back) back.addEventListener('click', resetAndBack);

    var modeBtns = document.querySelectorAll('#mode-switch .mode-btn');
    for (var i = 0; i < modeBtns.length; i++) {
      modeBtns[i].addEventListener('click', (function (btn) {
        return function () { setMode(btn.getAttribute('data-mode')); };
      })(modeBtns[i]));
    }

    // 自定义换字分析：输入即时触发；中文输入法结束时再刷新一次
    var customInput = document.getElementById('custom-char');
    if (customInput) {
      customInput.addEventListener('input', analyzeCustom);
      customInput.addEventListener('compositionend', analyzeCustom);
    }
    var customApply = document.getElementById('custom-apply');
    if (customApply) customApply.addEventListener('click', applyCustom);

    // 多音字手动指定：面板最上方的两个读音按钮 + 恢复默认
    var readingBtns = document.querySelectorAll('#reading-switch .reading-btn');
    for (var r = 0; r < readingBtns.length; r++) {
      readingBtns[r].addEventListener('click', (function (btn) {
        return function () { onReadingButtonClick(btn.getAttribute('data-reading')); };
      })(readingBtns[r]));
    }
    var readingReset = document.getElementById('reading-reset');
    if (readingReset) readingReset.addEventListener('click', onReadingResetClick);

    // Esc 取消拖拽；按住过程中随时可放弃，字序不变
    document.addEventListener('keydown', function (e) {
      if (e && (e.key === 'Escape' || e.keyCode === 27)) onDragCancel();
    });
  }

  window.EditView = { enterEdit: enterEdit };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
