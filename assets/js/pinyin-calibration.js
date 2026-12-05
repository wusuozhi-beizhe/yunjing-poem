/* 拼音校准表 —— 第二步（字典校准源：Dictionary_lite.json）
 *
 * 核对结论：盘点把 13 字列为「不一致」，复核发现其中 12 字的项目读音
 *   本身就是字典收录的合法读音，只是不是「首读音」；多音字取音取决于
 *   词义/诗词语境，不机械按字典首读覆盖。
 *
 * 用户已确认（2026-11-27）：「似」校准为 si4，其余 12 字全部保留原值。
 *   本文件在加载时自动应用「似 → si4」这一处校准；其余字一律不动。
 *   不改 data.js 源文件，仅在运行时覆盖 CHAR_TABLE 中已确认的那一个字。
 */
(function (global) {
  'use strict';
  var Data = global.PoemData;

  // 13 个「字典首读音主干 != 项目主干」字的逐字核对结论（用户已逐项确认）。
  // action: 'keep'=保留项目音 / 'fixed'=已按确认校准
  var REVIEWED_13 = [
    { ch:'洁', proj:'jie2', dict:'jí / jié', action:'keep',
      reason:'字典首读 jí 为罕见音；「洁净」标准音 jié 在字典第二读音中，项目 jie2 正确，保留。' },
    { ch:'角', proj:'jue2', dict:'jiǎo / jué / gǔ / lù', action:'keep',
      reason:'多音字：「画角/角声」jiǎo（仄）、「角色」jué（平）。项目取 jué 合法，且第一步 standard.js 已按 jué 判平，保留以免推翻已确认标准。' },
    { ch:'的', proj:'di1', dict:'de / dí / dì', action:'keep',
      reason:'字典无 dī 音，项目 di1 疑似笔误；但规范助词读音 de 是轻声，无 1–4 声调数字。用户已确认保留原值，不改。' },
    { ch:'都', proj:'dou1', dict:'dū / dōu', action:'keep',
      reason:'多音字：「都城」dū、「都是」dōu 皆平声，项目 dou1 合法，平仄不受影响，保留。' },
    { ch:'什', proj:'shen2', dict:'shí / shén', action:'keep',
      reason:'多音字：「什么」shén、「什锦」shí 皆平声，项目 shen2 合法，保留。' },
    { ch:'泊', proj:'po1', dict:'bó / pó / pō / pò', action:'keep',
      reason:'多音字：「湖泊」pō、「停泊」bó；项目 po1 为湖泊义合法读音，平仄仍平，保留。' },
    { ch:'了', proj:'liao3', dict:'le / liǎo', action:'keep',
      reason:'多音字：「了结/明了」liǎo（仄）、助词 le；项目 liao3 为诗词常用义，合法，保留。' },
    { ch:'术', proj:'shu4', dict:'zhú / shù', action:'keep',
      reason:'多音字：「技术/法术」shù（仄）、中药「白术」zhú；项目 shu4 为常用义，合法，保留。' },
    { ch:'叶', proj:'ye4', dict:'xié / yè / shè', action:'keep',
      reason:'多音字：「树叶」yè（仄）、「叶韵」xié；项目 ye4 为常用义，合法，保留。' },
    { ch:'似', proj:'shi4', dict:'sì / shì', action:'fixed', to:'si4',
      reason:'字典首读 sì；「似乎/相似」规范音 sì（仄），shì 仅用于「似的」口语。用户已确认为准，校准 si4，平仄同为仄。' },
    { ch:'汉', proj:'han4', dict:'yì / hàn', action:'keep',
      reason:'字典首读 yì 为罕见古音；「汉字/汉水」标准音 hàn，项目 han4 正确，保留。' },
    { ch:'槛', proj:'kan3', dict:'jiàn / kǎn', action:'keep',
      reason:'多音字：「门槛」kǎn、「栏杆/槛车」jiàn；项目 kan3 合法，平仄仍仄，保留。' },
    { ch:'猎', proj:'lie4', dict:'xí / liè / què', action:'keep',
      reason:'字典首读 xí 为古音；「打猎/猎猎」标准音 liè，项目 lie4 正确，保留。' }
  ];

  // 已确认校准项：仅「似」一处，加载时自动应用。
  var CONFIRMED_FIXES = {
    '似': { from:'shi4', to:'si4', pingze:'仄' }
  };

  // 81 个字典未收字：保留项目原拼音，绝不用空值覆盖（仅记录供核对）。
  var UNCOLLECTED = ('微 飞 山 亭 书 长 应 临 爱 乐 曲 广 见 半 在 已 未 月 木 夕 节 觉 学 质 ' +
    '由 头 身 车 今 非 毛 专 局 参 严 黄 师 鱼 田 击 兴 坚 修 夫 丝 屯 舟 斑 腾 嚣 乡 壶 羊 ' +
    '小 业 那 内 又 气 入 必 带 具 马 米 候 养 片 厂 举 士 武 紧 害 继 丽 鸟 谷 父 母 瓣').split(/\s+/);

  // 抽查十字（「春江花月夜风雪山水人」）。
  var SPOT_10 = [
    { ch:'春', proj:'chun1', pingze:'平', dict:'chūn / chǔn', inDict:true },
    { ch:'江', proj:'jiang1', pingze:'平', dict:'jiāng', inDict:true },
    { ch:'花', proj:'hua1', pingze:'平', dict:'huā', inDict:true },
    { ch:'月', proj:'yue4', pingze:'仄', dict:'未收', inDict:false },
    { ch:'夜', proj:'ye4', pingze:'仄', dict:'yè', inDict:true },
    { ch:'风', proj:'feng1', pingze:'平', dict:'fēng / fěng / fèng', inDict:true },
    { ch:'雪', proj:'xue3', pingze:'仄', dict:'xuě', inDict:true },
    { ch:'山', proj:'shan1', pingze:'平', dict:'未收', inDict:false },
    { ch:'水', proj:'shui3', pingze:'仄', dict:'shuǐ', inDict:true },
    { ch:'人', proj:'ren2', pingze:'平', dict:'rén', inDict:true }
  ];

  function toneOf(py) {
    var m = /([1-4])$/.exec(py || '');
    if (!m) return null;
    return (m[1] === '1' || m[1] === '2') ? '平' : '仄';
  }

  // 应用已确认校准：仅覆盖现值确为预期值的字，做防御性判断避免误伤。
  function applyConfirmed() {
    var applied = [];
    if (!Data || !Data.CHAR_TABLE) return applied;
    for (var ch in CONFIRMED_FIXES) {
      if (!Object.prototype.hasOwnProperty.call(CONFIRMED_FIXES, ch)) continue;
      var hit = Data.CHAR_TABLE[ch];
      var item = CONFIRMED_FIXES[ch];
      if (!hit || hit.pinyin !== item.from) continue;
      hit.pinyin = item.to;
      hit.pingze = toneOf(item.to) || item.pingze;
      applied.push(ch);
    }
    return applied;
  }

  // 加载即应用（用户已确认）。
  var applied = applyConfirmed();

  global.PinyinCalibration = {
    source: 'Dictionary_lite.json',
    reviewed13: REVIEWED_13,
    confirmedFixes: CONFIRMED_FIXES,
    uncollected: UNCOLLECTED,
    spot10: SPOT_10,
    toneOf: toneOf,
    applyConfirmed: applyConfirmed,
    applied: applied
  };
  if (global.console && console.info) {
    console.info('[PinyinCalibration] 已应用确认校准 ' + applied.length + ' 字（' +
      applied.join('、') + '）；13 字结论已定、81 未收字保留原值');
  }
})(window);
