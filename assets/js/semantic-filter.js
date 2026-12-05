/* 轻量级上下文语义场过滤器（规则引擎，无大模型、无依赖）
 *
 * 融合思路二（上下文共现）+ 思路三（义项标签）：
 *   1. 为每个字取词林二级语义场标签（如 Bd=天体、Af=身份、Be=山川）；
 *   2. 由整句上下文（含目标字）汇总出「当前语境语义场」；
 *   3. 候选字若有语义场标签，但与语境场完全不相交 → 判定语义割裂，剔除；
 *   4. 候选字无语义场标签（词林未收）→ 保守保留，避免误伤雅词（如「蟾」）；
 *   5. 手工词条（16 字）与同平仄兜底候选不参与过滤。
 *
 * 性能：纯查表 + 集合相交，单次过滤为 O(候选数 × 标签数)，微秒级。
 * 数据：PoemSemanticField.field（80KB），由 tools/build_semantic_field.py 生成。
 */
(function (global) {
  'use strict';
  var SF = global.PoemSemanticField;
  if (!SF || !SF.field) return;

  var FIELD = SF.field;

  function fieldOf(ch) { return FIELD[ch] || null; }

  /* 汇总语境语义场：整行每字的标签并集 */
  function contextField(chars) {
    var set = {};
    for (var i = 0; i < chars.length; i++) {
      var f = FIELD[chars[i]];
      if (!f) continue;
      for (var j = 0; j < f.length; j++) set[f[j]] = 1;
    }
    return set;
  }

  /* 判断候选与语境是否割裂：有标签但零交集 = 割裂；无标签 = 保留 */
  function isDiscordant(candidate, ctxFieldObj) {
    var f = FIELD[candidate];
    if (!f || !f.length) return false; // 无标签，保守保留
    for (var i = 0; i < f.length; i++) {
      if (ctxFieldObj[f[i]]) return false; // 有交集，保留
    }
    return true; // 有标签但完全不相交 → 剔除
  }

  /* 主过滤接口：target 目标字，line 当前整句，candidates 候选数组
   * 返回 { kept, removed, ctxField }，不修改入参。 */
  function filter(target, line, candidates) {
    var chars = typeof line === 'string' ? line.split('') : (line || []);
    var ctx = contextField(chars);
    var kept = [], removed = [];
    for (var i = 0; i < candidates.length; i++) {
      var c = candidates[i];
      var label = c.字 || c.词 || String(c);
      // 目标字自身、参考候选、手工候选一律保留
      if (label === target || c.参考 === '同平仄') { kept.push(c); continue; }
      if (isDiscordant(label, ctx)) removed.push(c);
      else kept.push(c);
    }
    return { kept: kept, removed: removed, ctxField: Object.keys(ctx) };
  }

  global.SemanticFilter = {
    fieldOf: fieldOf,
    contextField: contextField,
    isDiscordant: isDiscordant,
    filter: filter,
    source: 'cilin-codes-rule-engine'
  };
  if (global.console && console.info) {
    console.info('[SemanticFilter] 上下文语义场规则引擎已载入（' + Object.keys(FIELD).length + ' 字标签）');
  }
})(window);
