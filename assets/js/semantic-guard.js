/* 语义组合过滤接入层 —— 方案①：规则 + 最小黑名单
 *
 * 设计原则（与用户确认的"规则层剔异场、黑名单只补漏"一致）：
 *   1. 规则层：复用 SemanticFilter 的词林语义场判据——候选有标签且与当前整句
 *      语义场零交集才剔除；无标签候选保守保留，避免误伤雅词。
 *   2. 最小黑名单：只列"规则剔不掉、清洗层也保留"的常用字语义跳跃词，
 *      按目标字配置（非全局禁用），避免影响其他字的合法候选。
 *   3. 豁免：手工 16 字词条（人工审核雅词）、目标字自身、同平仄参考候选
 *      一律不过滤。这补齐了原 SemanticFilter 注释里写了但代码漏实现的豁免。
 *   4. 词级模式：仅应用黑名单，不套单字语义场规则——词级候选是二字词，
 *      用词林单字标签过滤有误伤词林雅词的风险，故保持不变（保护第四步）。
 *
 * 接入方式：运行时包装 PoemData.getSynonyms / getWordSynonyms，
 * 从编辑页 DOM 的 data-line-index 取当前整句作为上下文。
 * 不修改 data.js / edit.js / engine.js / app.js / css / 第四五步任何逻辑。
 * 非编辑场景（无当前行）原样返回候选，安全降级。
 */
(function (global) {
  'use strict';
  var Data = global.PoemData;
  var F = global.SemanticFilter;
  if (!Data || !F || !global.document) return;

  /* 最小黑名单：仅 4 组，覆盖用户点名的语义跳跃词。
   * 说明：清洗层已剔除 幺/壹/柒/拐/阴/液 等非常用或口语字；规则层已剔
   * 「上→帝/君/王」。这里列的是双保险 + 规则漏掉的 近/头/么。 */
  var BLACKLIST = {
    '一': ['幺', '壹', '柒', '拐', '么'],
    '七': ['柒', '拐', '洞', '勾'],
    '上': ['帝', '君', '王', '近', '头', '弃'],
    '月': ['阴'],
    '水': ['液']
  };

  var MANUAL = Data.SYNONYMS || {};

  /* 取编辑页当前整句：由 edit.js 渲染时写入 data-line-index */
  function currentLine() {
    var d = global.document;
    var el = d.querySelector && d.querySelector('#edit-poem .annotated-line');
    if (!el || !el.getAttribute) return null;
    var raw = el.getAttribute('data-line-index');
    if (raw === null || raw === undefined) return null;
    var idx = parseInt(raw, 10);
    if (isNaN(idx)) return null;
    var R = global.MainView && global.MainView.getResult && global.MainView.getResult();
    var lines = R && R.lines;
    return (lines && lines[idx]) || null;
  }

  /* 组合过滤：返回 { kept, removed }，不修改入参 */
  function guard(target, line, candidates, mode) {
    mode = mode || 'char';
    var pool = candidates || [];
    var black = BLACKLIST[target] || [];
    var kept = [], removed = [];

    // 仅单字模式、且目标字非手工词条时启用语义场规则
    var ctx = null;
    if (mode === 'char' && line && !MANUAL[target]) {
      ctx = F.contextField(typeof line === 'string' ? line.split('') : line);
    }

    for (var i = 0; i < pool.length; i++) {
      var c = pool[i];
      var label = c.字 || c.词 || String(c);
      // 目标字自身、同平仄参考、格律参考候选：始终保留
      if (label === target || c.参考 === '同平仄' || c.参考 === '格律参考') { kept.push(c); continue; }
      // 黑名单优先级最高
      if (black.indexOf(label) >= 0) { removed.push(c); continue; }
      // 无语义场上下文（手工词条 / 词级 / 无当前行）：保留
      if (!ctx) { kept.push(c); continue; }
      // 规则层：有标签且零交集 = 语义割裂，剔除
      if (F.isDiscordant(label, ctx)) removed.push(c);
      else kept.push(c);
    }
    return { kept: kept, removed: removed };
  }

  /* 运行时包装：非编辑场景原样返回 */
  var origChar = Data.getSynonyms;
  if (typeof origChar === 'function') {
    Data.getSynonyms = function (ch, expected) {
      // expected（应然平仄）透传给合并层，用于按期望平仄补格律参考字
      var pool = origChar(ch, expected);
      var line = currentLine();
      return line ? guard(ch, line, pool, 'char').kept : pool;
    };
  }
  var origWord = Data.getWordSynonyms;
  if (typeof origWord === 'function') {
    Data.getWordSynonyms = function (word) {
      var pool = origWord(word);
      var line = currentLine();
      return line ? guard(word, line, pool, 'word').kept : pool;
    };
  }

  global.SemanticGuard = {
    guard: guard,
    blacklist: BLACKLIST,
    currentLine: currentLine,
    source: 'rule-plus-minimal-blacklist'
  };
  if (global.console && console.info) {
    console.info('[SemanticGuard] 规则+最小黑名单已接入：黑名单 ' + Object.keys(BLACKLIST).length +
                 ' 组；手工16字与同平仄候选豁免；词级仅黑名单');
  }
})(window);
