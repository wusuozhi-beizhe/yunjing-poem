/* 平仄标准：中华新韵（用户拍板，第一步）。
 * 作用：取消 data.js 中「84 个常用入声字一律按仄」的叠加规则。
 * 做法：运行时把这些字按字表内普通话读音的声调重判——一二声为平、三四声为仄。
 * 本文件不修改 data.js；须在 data.js 之后、engine.js 之前加载。
 */
(function (global) {
  'use strict';
  var Data = global.PoemData;
  if (!Data || !Data.CHAR_TABLE) return;
  // 普通话读一二声的原入声字 -> 改判为平
  var TO_PING = "八白别答达得德笛独发福隔格阁国合黑急及集即接节结洁杰捷菊绝觉角七杀湿石十实识叔熟说昔惜夕席息狭学鸭压一约折职直值竹";
  // 普通话读三四声的原入声字 -> 仍为仄（列出以便核对，操作上无需改动）
  var KEEP_ZE = "北法各鹤甲客辣腊列烈六落麦脉灭陌木目纳日塔踏雪药玉月质";
  var changed = [];
  for (var i = 0; i < TO_PING.length; i++) {
    var ch = TO_PING.charAt(i);
    var hit = Data.CHAR_TABLE[ch];
    if (hit) { hit.pingze = "平"; changed.push(ch); }
  }
  global.PoemStandard = {
    standard: '中华新韵',
    toPing: TO_PING,
    keepZe: KEEP_ZE,
    changedCount: changed.length,
    apply: function () { return changed.slice(); }
  };
  if (global.console && console.info) console.info('[PoemStandard] 中华新韵：取消入声叠加，改判平 ' + changed.length + ' 字');
})(window);
