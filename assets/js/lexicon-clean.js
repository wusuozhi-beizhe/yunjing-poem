/* 清洗后单字候选合并层 —— 第六步：兜底纠偏（按期望平仄补格律参考字）
 * 数据：PoemCleanLexiconData.cleanLexicon（related.json 常用字清洗后）
 * 规则：
 *   1) 同义候选：手工 16 字原样优先 > 清洗后 related 同义词；
 *   2) 传入 expected（应然平仄）且同义合律数为 0 时，按 expected 从字表补
 *      3–5 个「格律参考」字（不依赖目标字是否收录，排除黑名单与已出现字）；
 *   3) 未传 expected 时走旧的同平仄兜底，保持向后兼容。
 * 展示层由 edit.js 控制四档分级。不改 data.js / engine.js / 第四五步。
 */
(function (global) {
  'use strict';
  var Data = global.PoemData;
  var Clean = global.PoemCleanLexiconData;
  if (!Data || !Clean || !Clean.cleanLexicon) return;

  var LEX = Clean.cleanLexicon;
  var MIN_CANDIDATES = 5;
  var MAX_CANDIDATES = 8;
  var CT = Data.CHAR_TABLE;

  var INITIALS = ['zh','ch','sh','b','p','m','f','d','t','n','l',
                  'g','k','h','j','q','x','r','z','c','s','y','w'];
  function getFinal(pinyin) {
    if (!pinyin) return '';
    var s = String(pinyin).replace(/[0-9]/g, '');
    for (var i = 0; i < INITIALS.length; i++) {
      if (s.indexOf(INITIALS[i]) === 0) return s.slice(INITIALS[i].length);
    }
    return s;
  }

  /* 全局黑名单合并（供格律参考字避让，松耦合读取 SemanticGuard） */
  function globalBlacklist() {
    var banned = {};
    var BL = global.SemanticGuard && global.SemanticGuard.blacklist;
    if (!BL) return banned;
    Object.keys(BL).forEach(function (g) {
      BL[g].forEach(function (w) { banned[w] = 1; });
    });
    return banned;
  }

  /* 按期望平仄补格律参考字：判定只依赖 CT 中候选字，不依赖目标字是否收录 */
  function lookupRhythmRef(expected, need, exclude, ch) {
    var banned = globalBlacklist();
    var myFinal = CT[ch] && CT[ch].pinyin ? getFinal(CT[ch].pinyin) : null;
    var same = [], other = [];
    for (var k in CT) {
      if (k === ch || exclude[k] || banned[k]) continue;
      if (CT[k].pingze !== expected) continue;
      var item = { 字:k, 拼音:CT[k].pinyin, 平仄:CT[k].pingze, 参考:'格律参考' };
      if (myFinal && getFinal(CT[k].pinyin) === myFinal) same.push(item);
      else other.push(item);
    }
    return same.concat(other).slice(0, need);
  }

  /* 旧兜底（无 expected 时兼容）：按目标字自身平仄补同平仄参考 */
  function lookupToneRef(ch, need, exclude) {
    var h = CT[ch];
    if (!h || !h.pingze) return [];
    var myFinal = h.pinyin ? getFinal(h.pinyin) : null;
    var same = [], other = [];
    for (var k in CT) {
      if (k === ch || exclude[k]) continue;
      if (CT[k].pingze !== h.pingze) continue;
      var item = { 字:k, 拼音:CT[k].pinyin, 平仄:CT[k].pingze, 参考:'同平仄' };
      if (myFinal && getFinal(CT[k].pinyin) === myFinal) same.push(item);
      else other.push(item);
    }
    return same.concat(other).slice(0, need);
  }

  /* 收集同义候选（手工优先，去重） */
  function collectSynonyms(ch) {
    var manual = Data.SYNONYMS[ch];
    var src = (manual && manual.length) ? manual : (LEX[ch] || []);
    var seen = {}, out = [];
    for (var i = 0; i < src.length; i++) {
      var x = src[i];
      if (seen[x.字]) continue;
      seen[x.字] = 1;
      out.push({ 字:x.字, 拼音:x.拼音, 平仄:x.平仄 });
    }
    return { out: out, seen: seen };
  }

  function mergedGetSynonyms(ch, expected) {
    var collected = collectSynonyms(ch);
    var out = collected.out, seen = collected.seen;

    // 有应然平仄：仅当同义候选合律数为 0 时补格律参考字
    if (expected === '平' || expected === '仄') {
      var fit = 0;
      for (var i = 0; i < out.length; i++) if (out[i].平仄 === expected) fit++;
      if (fit === 0) {
        var refs = lookupRhythmRef(expected, 5, seen, ch);
        for (var j = 0; j < refs.length; j++) {
          if (seen[refs[j].字]) continue;
          seen[refs[j].字] = 1;
          out.push(refs[j]);
        }
      }
      return out.slice(0, MAX_CANDIDATES);
    }

    // 无应然平仄：旧兜底兼容
    var need = MIN_CANDIDATES - out.length;
    if (need > 0) {
      var refs2 = lookupToneRef(ch, need, seen);
      for (var k = 0; k < refs2.length; k++) {
        if (seen[refs2[k].字]) continue;
        seen[refs2[k].字] = 1;
        out.push(refs2[k]);
      }
    }
    return out.slice(0, MAX_CANDIDATES);
  }

  Data.getSynonyms = mergedGetSynonyms;
  global.PoemCleanLexicon = {
    mergedGetSynonyms: mergedGetSynonyms,
    entries: Object.keys(LEX).length,
    source: 'related.json-clean + rhythm-ref'
  };
  if (global.console && console.info) {
    console.info('[CleanLexicon] 清洗单字库 + 按期望平仄补格律参考已接入：' + Object.keys(LEX).length + ' 条');
  }
})(window);
