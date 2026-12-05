/* 韵谱双轨适配层：中华新韵（默认）/ 平水韵
 *
 * 设计要点（侵入最小）：
 *  1) 包装 Data.lookupChar(ch, rhymeSystem?)：省略第二参数时完全保持新韵旧行为；
 *     传 'pingshui' 时优先查平水韵表，返回同源结构（拼音留空、附加 rhyme 字段）。
 *  2) 手动读音覆盖仍由 char-expand.js 统一管理：用户指定的平/仄优先级最高，
 *     无论哪套韵谱都生效，符合「常用读音 + 手动覆盖」的拍板口径。
 *  3) 提供 Data.getFinalOf(ch, rhymeSystem)：两套韵谱都只读官方字表，查无此字返回空，
 *     由上层判「未判定、不减格律完整度」；拼音归并不参与判定。必须在 char-expand.js 之后、engine.js 之前加载。
 *  4) 全局韵谱状态存 localStorage，刷新不丢；默认 xinyun。
 */
(function (global) {
  'use strict';
  var Data = global.PoemData;
  var PS = global.PingshuiData;
  var XY = global.XinyunRhymeData;
  var PSV = global.PingshuiVariants;
  if (!Data || !PS) return;

  var LS_KEY = 'poem-rhyme-system-v1';
  var VALID = { xinyun: true, pingshui: true };

  /* 韵部手动覆盖：按韵谱分槽，避免切换韵谱后串用另一套韵部名 */
  var GROUP_LS = 'poem-rhyme-group-override-v1';
  var groupOverrides = { xinyun: {}, pingshui: {} };
  function loadGroupOverrides() {
    try {
      var raw = global.localStorage && global.localStorage.getItem(GROUP_LS);
      if (!raw) return;
      var obj = JSON.parse(raw);
      if (obj && typeof obj === 'object') {
        if (obj.xinyun && typeof obj.xinyun === 'object') groupOverrides.xinyun = obj.xinyun;
        if (obj.pingshui && typeof obj.pingshui === 'object') groupOverrides.pingshui = obj.pingshui;
      }
    } catch (e) { groupOverrides = { xinyun: {}, pingshui: {} }; }
  }
  function persistGroupOverrides() {
    try { if (global.localStorage) global.localStorage.setItem(GROUP_LS, JSON.stringify(groupOverrides)); } catch (e) {}
  }
  loadGroupOverrides();

  function readSystem() {
    try {
      var s = global.localStorage && global.localStorage.getItem(LS_KEY);
      return VALID[s] ? s : 'xinyun';
    } catch (e) { return 'xinyun'; }
  }
  var current = readSystem();

  function setSystem(sys) {
    if (!VALID[sys]) return false;
    current = sys;
    try { if (global.localStorage) global.localStorage.setItem(LS_KEY, sys); } catch (e) {}
    return true;
  }
  function getSystem() { return current; }
  function systemName() { return current === 'pingshui' ? '平水韵' : '中华新韵'; }

  /* engine.js 内原 getFinal(pinyin) 的拼音归并逻辑，搬到这里供新韵使用 */
  var INITIALS = ['zh', 'ch', 'sh', 'b', 'p', 'm', 'f', 'd', 't', 'n', 'l',
                  'g', 'k', 'h', 'j', 'q', 'x', 'r', 'z', 'c', 's', 'y', 'w'];
  var RHYME_GROUP = [
    ['iou', 'iu', 'ou'], ['uei', 'ui', 'ei'], ['ueng', 'eng', 'ing'],
    ['iong', 'ong'], ['iang', 'uang', 'ang'], ['ian', 'uan', 'an'],
    ['in', 'un', 'en'], ['ia', 'ua', 'a'], ['ie', 'ue', 'e'], ['uo', 'o', 'e']
  ];
  function finalOfPinyin(pinyin) {
    if (!pinyin) return '';
    var s = String(pinyin).replace(/[0-9]/g, '');
    for (var i = 0; i < INITIALS.length; i++) {
      if (s.indexOf(INITIALS[i]) === 0) { s = s.slice(INITIALS[i].length); break; }
    }
    for (var g = 0; g < RHYME_GROUP.length; g++) {
      if (RHYME_GROUP[g].indexOf(s) !== -1) return RHYME_GROUP[g][RHYME_GROUP[g].length - 1];
    }
    return s;
  }

  /* 韵部键：平水韵直接返回韵部名；新韵走拼音归并 */
  function getFinalOf(ch, rhymeSystem) {
    var sys = rhymeSystem || current;
    var forced = (groupOverrides[sys] || {})[ch];
    if (forced) return forced;
    if (sys === 'pingshui') {
      var pi = Data.lookupChar(ch, sys);
      return (pi && pi.韵部) || '';
    }
    // 严格按官方十四韵部归部：只认韵表，查无此字返回空，由上层判「未判定、不减格律完整度」。
    // 拼音归并函数保留供其他展示用途，绝不参与押韵判定，杜绝韵母近似匹配。
    var xv = XY && XY.lookup(ch);
    return xv ? xv.group : '';
  }

  var origLookup = Data.lookupChar;

  /* 包装查询：新增可选第二参数；不传时行为与旧版逐字一致 */
  Data.lookupChar = function (ch, rhymeSystem) {
    var sys = rhymeSystem || current;
    var base = origLookup(ch); // 已含 char-expand 的手动覆盖与多音字段

    if (sys !== 'pingshui') return base;

    // 全异读表优先：手动指定韵部 > 手动指定平仄匹配 > 常用读音；旧单读表兜底
    var pv = PSV && PSV.lookup(ch);
    var forcedGroup = (groupOverrides.pingshui || {})[ch];
    var ps = null;
    if (pv) {
      if (forcedGroup) {
        for (var gi = 0; gi < pv.readings.length; gi++) {
          if (pv.readings[gi].rhyme === forcedGroup) { ps = pv.readings[gi]; break; }
        }
      }
      if (!ps) {
        var wantTone = (base && base.手动指定 && (base.平仄 === '平' || base.平仄 === '仄')) ? base.平仄 : '';
        ps = pv.common;
        if (wantTone) {
          for (var ti = 0; ti < pv.readings.length; ti++) {
            if (pv.readings[ti].tone === wantTone) { ps = pv.readings[ti]; break; }
          }
        }
      }
    }
    if (!ps) ps = PS.lookup(ch);
    if (!ps) {
      // 平水韵表未收：若新韵已知则保留其平仄但韵部留空（提示性），否则未定
      if (base && base.已知) {
        return {
          字: ch, 拼音: base.拼音 || '', 平仄: base.平仄, 已知: true,
          多音: !!base.多音, 另一读音: base.另一读音 || '',
          手动指定: !!base.手动指定, 预设备选: base.预设备选 || '',
          来源: base.来源 || '', 韵部: '', 韵谱: '平水韵'
        };
      }
      return {
        字: ch, 拼音: '', 平仄: '未定', 已知: false, 多音: false,
        另一读音: '', 手动指定: false, 预设备选: '', 来源: '', 韵部: '', 韵谱: '平水韵'
      };
    }

    // 手动读音覆盖优先级最高，与 char-expand 口径一致
    // 新异读表字段为 tone，旧单读表字段为 pingze，两者都要兼容
    var rawTone = ps.tone || ps.pingze;
    var pz = (base && base.手动指定 && (base.平仄 === '平' || base.平仄 === '仄'))
      ? base.平仄 : rawTone;
    var poly = (base && base.多音) || (pv && pv.readings.length > 1) ||
      !!Data.isPolyphoneInPingshui(ch) || !!(PSV && PSV.POLY.indexOf(ch) >= 0);
    return {
      字: ch,
      拼音: base && base.拼音 ? base.拼音 : '',
      平仄: pz,
      已知: true,
      多音: !!poly,
      另一读音: (base && base.另一读音) || (pz === '平' ? '仄' : '平'),
      手动指定: !!(base && base.手动指定),
      预设备选: (base && base.预设备选) || (pz === '平' ? '仄' : '平'),
      来源: 'pingshui',
      韵部: ps.rhyme,
      韵谱: '平水韵'
    };
  };

  /* 平水韵跨读音字判定：查表构造（一次） */
  var psPoly = {};
  (function () {
    // PingshuiData 仅存常用读音；跨读音字由生成脚本写入 poly 字段（若存在）
    if (PS.POLY) {
      String(PS.POLY).split(/\s+/).forEach(function (ch) { if (ch) psPoly[ch] = true; });
    }
  })();
  Data.isPolyphoneInPingshui = function (ch) { return !!psPoly[ch]; };

  /* 韵部选择：跨韵部多音字用「常用读音 + 手动覆盖」口径，覆盖项按韵谱持久化 */
  function choicesOf(ch, sys) {
    sys = sys || current;
    var out = [];
    if (sys === 'pingshui') {
      var pv = PSV && PSV.lookup(ch);
      if (!pv) return out;
      pv.readings.forEach(function (r) { if (out.indexOf(r.rhyme) < 0) out.push(r.rhyme); });
    } else {
      var xv = XY && XY.lookup(ch);
      if (!xv) return out;
      xv.groups.forEach(function (g) { if (out.indexOf(g) < 0) out.push(g); });
    }
    return out;
  }
  function defaultGroupOf(ch, sys) {
    sys = sys || current;
    if (sys === 'pingshui') {
      var pv = PSV && PSV.lookup(ch);
      return pv ? pv.common.rhyme : '';
    }
    var xv = XY && XY.lookup(ch);
    return xv ? xv.group : '';
  }
  Data.getRhymeGroupChoices = function (ch, rhymeSystem) {
    var sys = rhymeSystem || current;
    var choices = choicesOf(ch, sys);
    var def = defaultGroupOf(ch, sys);
    var active = (groupOverrides[sys] || {})[ch] || def;
    return choices.map(function (g) {
      return { group: g, isDefault: g === def, active: g === active };
    });
  };
  Data.getRhymeGroupOverride = function (ch) {
    return ch ? ((groupOverrides[current] || {})[ch] || '') : '';
  };
  Data.setRhymeGroupOverride = function (ch, group, noPersist) {
    if (!ch || !group || choicesOf(ch, current).indexOf(group) < 0) return false;
    groupOverrides[current][ch] = group;
    if (!noPersist) persistGroupOverrides();
    return true;
  };
  Data.clearRhymeGroupOverride = function (ch) {
    if (!ch) return false;
    delete groupOverrides[current][ch];
    persistGroupOverrides();
    return true;
  };

  Data.getFinalOf = getFinalOf;
  Data.finalOfPinyin = finalOfPinyin;
  Data.setRhymeSystem = setSystem;
  Data.getRhymeSystem = getSystem;
  Data.getRhymeSystemName = systemName;
  Data.RHYME_SYSTEMS = { xinyun: '中华新韵', pingshui: '平水韵' };

  global.RhymeSystem = {
    set: setSystem,
    get: getSystem,
    name: systemName,
    getFinalOf: getFinalOf,
    choicesOf: function (ch) { return Data.getRhymeGroupChoices(ch, current); }
  };
})(window);
