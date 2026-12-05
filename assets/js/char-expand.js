/* 字表扩展运行时层：把「中华新韵数据」补进现有 CHAR_TABLE，并统一全站平仄口径。
 *
 * 关键约定：
 *  1) 不动 data.js 结构；现表读音优先级最高，新数据只补缺失字。
 *  2) 所有消费点（主界面标注 / 平仄出入 / 规则检测 / 修改页）都经 Data.lookupChar()，
 *     因此在这里包装一次，就能保证三处判定完全一致。
 *  3) 用户手动指定的读音存 localStorage，刷新与重算都不会被覆盖。
 *  4) 必须在 standard.js、pinyin-calibration.js、各词库合并层之后，engine.js 之前加载。
 */
(function (global) {
  'use strict';
  var Data = global.PoemData;
  var Pkg = global.PoemCharExpand;
  if (!Data || !Pkg || !Pkg.entries) return;

  var LS_KEY = 'poem-reading-override-v1';
  var overrides = {};

  function loadOverrides() {
    try {
      var raw = global.localStorage && global.localStorage.getItem(LS_KEY);
      if (raw) {
        var obj = JSON.parse(raw);
        if (obj && typeof obj === 'object') overrides = obj;
      }
    } catch (e) { overrides = {}; }
  }
  function persistOverrides() {
    try {
      if (global.localStorage) global.localStorage.setItem(LS_KEY, JSON.stringify(overrides));
    } catch (e) { /* 隐私模式下静默降级为仅本次会话有效 */ }
  }
  loadOverrides();

  /* 解析紧凑数据：字|拼音|常用平仄|另一读音|来源 */
  var meta = {};
  Pkg.entries.trim().split(/\s+/).forEach(function (token) {
    var p = token.split('|');
    if (p.length !== 5) return;
    var ch = p[0];
    meta[ch] = { 拼音: p[1], 平仄: p[2], 另一读音: p[3], 来源: p[4], 多音: !!p[3] };
    if (!Data.CHAR_TABLE[ch]) {
      Data.CHAR_TABLE[ch] = { pinyin: p[1], pingze: p[2] };
    }
  });

  /* 拍板纠偏：休、忽按中华新韵改平；角、宁沿用现表 jué / níng 平声，不覆盖 */
  Object.keys(Pkg.corrections).forEach(function (ch) {
    if (Data.CHAR_TABLE[ch]) Data.CHAR_TABLE[ch].pingze = Pkg.corrections[ch];
  });

  /* 显式多音字（含角、宁等用户确认字）确保有「另一读音」可切换 */
  (Pkg.polyChars || '').split('').forEach(function (ch) {
    var m = meta[ch];
    if (!m) return;
    m.多音 = true;
    if (!m.另一读音) m.另一读音 = m.平仄 === '平' ? '仄' : '平';
  });

  function toneClassOf(n) {
    return n === 1 || n === 2 ? '平' : (n === 3 || n === 4 ? '仄' : '');
  }
  /* 手动切换后同步修正显示用的声调数字，避免「标平却写去声」的自相矛盾 */
  function adaptPinyin(pinyin, pz) {
    if (!pinyin) return pinyin;
    var m = String(pinyin).match(/^(.*)([1-4])$/);
    var want = pz === '平' ? 1 : 3;
    if (m) return toneClassOf(Number(m[2])) === pz ? pinyin : m[1] + want;
    return pinyin + want;
  }

  var origLookup = Data.lookupChar;

  /* 全站唯一查询入口 */
  Data.lookupChar = function (ch) {
    var base = origLookup(ch);
    var m = meta[ch] || {};
    var forced = overrides[ch];
    var manual = !!(forced && (forced === '平' || forced === '仄'));
    var pz = manual ? forced : (base && base.已知 ? base.平仄 : (m.平仄 || ''));
    var known = !!(base && base.已知) || !!m.平仄 || manual;
    if (!known) {
      return { 字: ch, 拼音: '', 平仄: '未定', 已知: false, 多音: false, 另一读音: '', 手动指定: false, 来源: '' };
    }
    return {
      字: ch,
      拼音: manual ? adaptPinyin(base && base.拼音 ? base.拼音 : m.拼音, pz) : (base && base.拼音 ? base.拼音 : m.拼音),
      平仄: pz,
      已知: true,
      多音: !!m.多音,
      另一读音: m.另一读音 || '',
      手动指定: manual,
      预设备选: m.另一读音 || '',
      来源: m.来源 || 'b'
    };
  };

  /* 供规则提示与修改页开关使用 */
  Data.getReadingInfo = function (ch) {
    var info = Data.lookupChar(ch);
    var m = meta[ch] || {};
    var current = info.已知 ? info.平仄 : '';
    var alt = info.已知 ? (info.另一读音 || (current === '平' ? '仄' : '平')) : '';
    return {
      字: ch,
      已知: info.已知,
      多音: !!m.多音,
      当前: current,
      另一读音: alt,
      默认读音: m.平仄 || current,
      手动指定: info.手动指定,
      拼音: info.拼音,
      来源: m.来源 || 'b'
    };
  };

  Data.setReadingOverride = function (ch, pz, noPersist) {
    if (!ch || (pz !== '平' && pz !== '仄')) return false;
    overrides[ch] = pz;
    if (!noPersist) persistOverrides();
    return true;
  };
  Data.clearReadingOverride = function (ch) {
    if (!ch) return false;
    delete overrides[ch];
    persistOverrides();
    return true;
  };
  Data.getReadingOverrides = function () {
    var out = {};
    Object.keys(overrides).forEach(function (k) { out[k] = overrides[k]; });
    return out;
  };
  Data.isPolyphone = function (ch) {
    var m = meta[ch];
    return !!(m && m.多音);
  };
  Data.getPolyphoneChars = function () {
    return (Pkg.polyChars || '').split('');
  };

  /* 临时切换读音用于「如果改读会怎样」的对比，不写入持久化、不污染用户设定 */
  Data.withTemporaryReading = function (ch, pz, fn) {
    if (!ch || typeof fn !== 'function') return fn();
    var prev = overrides[ch];
    var existed = Object.prototype.hasOwnProperty.call(overrides, ch);
    overrides[ch] = pz;
    try { return fn(); }
    finally {
      if (existed) overrides[ch] = prev;
      else delete overrides[ch];
    }
  };

  global.PoemCharExpandRuntime = {
    版本: 1,
    字数: Object.keys(Data.CHAR_TABLE).length,
    多音字数: (Pkg.polyChars || '').length,
    统计: Pkg.stats,
    当前覆盖: Data.getReadingOverrides
  };
  if (global.console && console.info) {
    console.info('[PoemCharExpand] 字表扩展 ' + Object.keys(Data.CHAR_TABLE).length +
      ' 字，多音字 ' + (Pkg.polyChars || '').length + ' 个，已加载用户指定读音 ' + Object.keys(overrides).length + ' 项');
  }
})(window);
