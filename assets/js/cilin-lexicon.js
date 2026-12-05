/* 词级候选合并层 —— 第四步
 * 规则：
 *   1. 手工 WORD_SYNONYMS 完全保留优先（原词条、原候选、原顺序都不动）。
 *   2. 词林「=同义组」二字词作为新增词条注入 findWordAt 使用的键表（已存在的键不覆盖）。
 *   3. getWordSynonyms 运行时合并：手工候选在前，词林候选追加在后，按词去重。
 *   4. 候选的拼音/平仄由「项目字表 + 字典补全表」运行时拼装，不在数据里重复存。
 * 不改 data.js / engine.js / edit.js。
 */
(function (global) {
  "use strict";
  var Data = global.PoemData;
  var Cilin = global.PoemCilinData;
  if (!Data || !Cilin) return;

  var WORDS = Cilin.relatedWords || {};
  var EXTRA = Cilin.extraCharPinyin || {};
  var CT = Data.CHAR_TABLE || {};

  function charInfo(ch) {
    var h = CT[ch];
    if (h && h.pinyin) return { pinyin: h.pinyin, pingze: h.pingze };
    return EXTRA[ch] || null;
  }

  function buildCandidate(word) {
    var a = charInfo(word.charAt(0));
    var b = charInfo(word.charAt(1));
    if (!a || !b) return null;
    return { 词: word, 拼音: a.pinyin + ' ' + b.pinyin, 平仄: (a.pingze || '') + (b.pingze || '') };
  }

  // 只注入新键，绝不覆盖手工词条（手工词条的候选由下面的 getWordSynonyms 合并）
  var injected = 0;
  for (var w in WORDS) {
    if (!Object.prototype.hasOwnProperty.call(WORDS, w)) continue;
    if (!Object.prototype.hasOwnProperty.call(Data.WORD_SYNONYMS, w)) {
      Data.WORD_SYNONYMS[w] = [];
      injected++;
    }
  }

  var originalGetWordSynonyms = Data.getWordSynonyms;
  Data.getWordSynonyms = function (word) {
    var result = [];
    var seen = Object.create(null);
    // 手工候选优先，原样保留
    var manual = originalGetWordSynonyms ? originalGetWordSynonyms(word) : (Data.WORD_SYNONYMS[word] || []);
    for (var i = 0; i < manual.length; i++) {
      var m = manual[i];
      var key = m.词 || m.word || '';
      if (key && !seen[key]) { seen[key] = 1; result.push(m); }
    }
    // 词林同义词追加
    var list = WORDS[word] || [];
    for (var j = 0; j < list.length; j++) {
      var cw = list[j];
      if (seen[cw]) continue;
      var built = buildCandidate(cw);
      if (!built) continue;
      seen[cw] = 1;
      result.push(built);
    }
    return result;
  };

  global.PoemCilinLexicon = {
    injectedKeys: injected,
    buildCandidate: buildCandidate,
    charInfo: charInfo,
    source: 'cilin'
  };
  if (global.console && console.info) {
    console.info('[CilinLexicon] 已注入词林二字词键 ' + injected + ' 个，手工词条保留优先');
  }
})(window);
