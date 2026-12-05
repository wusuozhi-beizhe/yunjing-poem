/* 全量单字候选合并层（补做第三步）—— 覆盖 lexicon.js 的 getSynonyms
 * 数据：PoemFullLexiconData.fullLexicon（related.json 全量 1677 条，含无拼音字）
 * 合并规则（沿用既有规则，不推翻）：
 *   1. 手工 16 字（data.js SYNONYMS）原样优先，不被覆盖；
 *   2. 全量 related 同义词（含无拼音字，平仄留空），去重后返回；
 *   3. 候选不足 5 个时，用同平仄常用字补足并标「参考:同平仄」；
 *   4. 展示层仍由 edit.js 控制：合律优先分组、每组最多 5 个。
 * 不改 data.js / engine.js / edit.js / 第四步词级 / 第五步悬停高亮。
 */
(function (global) {
  'use strict';
  var Data = global.PoemData;
  var Full = global.PoemFullLexiconData;
  if (!Data || !Full || !Full.fullLexicon) return;

  var LEX = Full.fullLexicon;
  var POOL = Full.extraPinyinPool || {};
  var MIN_CANDIDATES = 5;
  var MAX_CANDIDATES = 8;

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

  function infoOf(ch) {
    var h = Data.CHAR_TABLE[ch];
    if (h && h.pinyin) return { pinyin: h.pinyin, pingze: h.pingze };
    return POOL[ch] || null;
  }

  function lookupToneRef(ch, need, exclude) {
    var info = infoOf(ch);
    if (!info || !info.已知) {
      // 字本身无拼音时取字表平仄兜底
      var h = Data.CHAR_TABLE[ch];
      if (!h || !h.pingze) return [];
      info = { 拼音: h.pinyin, 平仄: h.pingze };
    }
    var CT = Data.CHAR_TABLE;
    var myFinal = info.拼音 ? getFinal(info.拼音) : null;
    var same = [], other = [];
    for (var k in CT) {
      if (k === ch || exclude[k]) continue;
      if (CT[k].pingze !== info.平仄) continue;
      var item = { 字:k, 拼音:CT[k].pinyin, 平仄:CT[k].pingze, 参考:'同平仄' };
      if (myFinal && getFinal(CT[k].pinyin) === myFinal) same.push(item);
      else other.push(item);
    }
    return same.concat(other).slice(0, need);
  }

  function mergedGetSynonyms(ch) {
    // 1) 手工 16 字原样优先
    var manual = Data.SYNONYMS[ch];
    if (manual && manual.length) return manual.slice();

    // 2) 全量 related 同义词（含无拼音字）
    var raw = LEX[ch] || [];
    var seen = {};
    var out = [];
    for (var i = 0; i < raw.length; i++) {
      var x = raw[i];
      if (seen[x.字]) continue;
      seen[x.字] = 1;
      out.push({ 字:x.字, 拼音:x.拼音 || '', 平仄:x.平仄 || '' });
    }

    // 3) 不足则用同平仄参考补足
    var need = MIN_CANDIDATES - out.length;
    if (need > 0) {
      var refs = lookupToneRef(ch, need, seen);
      for (var j = 0; j < refs.length; j++) {
        if (seen[refs[j].字]) continue;
        seen[refs[j].字] = 1;
        out.push(refs[j]);
      }
    }
    return out.slice(0, MAX_CANDIDATES);
  }

  Data.getSynonyms = mergedGetSynonyms;
  global.PoemFullLexicon = {
    mergedGetSynonyms: mergedGetSynonyms,
    entries: Object.keys(LEX).length,
    maxCandidates: MAX_CANDIDATES,
    minCandidates: MIN_CANDIDATES,
    source: 'related.json-full'
  };
  if (global.console && console.info) {
    console.info('[FullLexicon] 全量单字库已接入：' + Object.keys(LEX).length + ' 条，手工优先>全量related>同平仄参考');
  }
})(window);
