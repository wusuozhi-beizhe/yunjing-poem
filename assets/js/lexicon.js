/* 单字候选合并层 —— 第三步
 * 合并优先级（用户拍板）：现有手工词条 > related.json 同义 > 同平仄参考。
 * 规则：
 *   1. 手工 16 字（data.js 的 SYNONYMS）原样优先，不被 related 覆盖；
 *   2. 其余字取 related.json 的 synonyms 候选（已补拼音平仄，无「参考」标记）；
 *   3. related 候选不足 5 个时，用同平仄常用字补足并标「参考:同平仄」，
 *      与真同义词在视觉上区分（edit.js 已有 is-tone-ref 样式）；
 *   4. 运行时覆盖 PoemData.getSynonyms，不改 edit.js、data.js。
 * 加载顺序：data.js → standard.js → pinyin-calibration.js → lexicon-data.js → lexicon.js → engine.js
 */
(function (global) {
  'use strict';
  var Data = global.PoemData;
  if (!Data || !Data.CHAR_TABLE || !global.PoemLexiconData) return;

  var RELATED = global.PoemLexiconData.relatedSynonyms || {};
  var MIN_CANDIDATES = 5;   // 少于此数即补同平仄参考
  var MAX_CANDIDATES = 8;   // 单字候选上限

  // 原 getSynonyms 保留为兜底（用于取同平仄参考池，逻辑与本文件一致）
  var originalGetSynonyms = Data.getSynonyms;

  // 取韵部键（简化）：与 data.js 内部 getFinalOf 等价，内联以免依赖未导出的函数。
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

  function lookupToneRef(ch, need, exclude) {
    var info = Data.lookupChar(ch);
    if (!info.已知) return [];
    var CT = Data.CHAR_TABLE;
    var myFinal = getFinal(info.拼音) || null;
    var pool = [];
    for (var k in CT) {
      if (k === ch || exclude[k]) continue;
      if (CT[k].pingze !== info.平仄) continue;
      var sameFinal = myFinal && getFinal(CT[k].pinyin) === myFinal;
      pool.push({ 字:k, 拼音:CT[k].pinyin, 平仄:CT[k].pingze, 参考:'同平仄', 同韵:!!sameFinal });
    }
    var same = pool.filter(function (x) { return x.同韵; });
    var other = pool.filter(function (x) { return !x.同韵; });
    return same.concat(other).slice(0, need).map(function (x) {
      return { 字:x.字, 拼音:x.拼音, 平仄:x.平仄, 参考:x.参考 };
    });
  }

  function mergedGetSynonyms(ch) {
    // 1) 手工词条优先（原样返回，不叠加、不覆盖）
    var manual = Data.SYNONYMS[ch];
    if (manual && manual.length) return manual.slice();

    // 2) related.json 同义词
    var related = (RELATED[ch] || []).slice();
    if (related.length >= MIN_CANDIDATES) {
      return related.slice(0, MAX_CANDIDATES).map(function (x) {
        return { 字:x.字, 拼音:x.拼音, 平仄:x.平仄 };
      });
    }

    // 3) 不足则用同平仄参考补足，去重
    var seen = {};
    var out = [];
    related.forEach(function (x) {
      if (seen[x.字]) return;
      seen[x.字] = 1;
      out.push({ 字:x.字, 拼音:x.拼音, 平仄:x.平仄 });
    });
    var need = MIN_CANDIDATES - out.length;
    if (need > 0) {
      var refs = lookupToneRef(ch, need, seen);
      refs.forEach(function (r) {
        if (seen[r.字]) return;
        seen[r.字] = 1;
        out.push(r);
      });
    }
    return out.slice(0, MAX_CANDIDATES);
  }

  // 运行时覆盖；把原函数挂回以便回退核对
  Data.getSynonyms = mergedGetSynonyms;
  global.PoemLexicon = {
    mergedGetSynonyms: mergedGetSynonyms,
    originalGetSynonyms: originalGetSynonyms,
    minCandidates: MIN_CANDIDATES,
    maxCandidates: MAX_CANDIDATES
  };
  if (global.console && console.info) {
    console.info('[PoemLexicon] 单字候选合并层已接入：手工优先 > related同义 > 同平仄参考');
  }
})(window);
