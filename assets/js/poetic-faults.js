/* 诗病检测统一出口：三仄尾 / 重字 / 撞韵 / 连韵 / 挤韵 / 合掌（疑似）
 * 口径：
 *  - 三仄尾：白脚句尾三字皆仄；未定字按边界推导，不臆测。
 *  - 重字：全篇同字重复；紧邻叠字单列、不减格律完整度，同字作韵脚计入。
 *  - 撞韵：白脚末字与韵脚同韵系且平仄相反；新韵用十四部，平水用韵系映射表。
 *  - 连韵：相邻两个韵脚同字或同拼音音节（不计声调）。
 *  - 挤韵：非韵脚位置同韵系字，每句达 2 个才判违规；仅 1 个且近韵脚标疑似。
 *  - 合掌：同联对应位置词对/语义场比对，只报疑似、不减格律完整度。
 * 本模块只产出 check，扣减由 engine.js 读取 counts；规则卡与完整度扣减明细同源。
 * 必须在 char-expand.js / rhyme-system.js / pingshui-family-data.js 之后、rules.js 之前加载。
 */
(function (global) {
  'use strict';

  var Data = global.PoemData;
  var FAM = global.PingshuiFamily;
  var FIELD = (global.PoemSemanticField && global.PoemSemanticField.field) || null;

  var STATUS = {
    PASS: '通过', FAIL: '违规', UNKNOWN: '未判定', MAYBE: '可能判定'
  };
  var PUNCT = /[，。！？、；：,.!?;:（）()「」『』《》\s]/;

  function make(key, name) {
    return { key: key, name: name, status: STATUS.PASS, notes: [], counts: { total: 0 } };
  }
  function finalize(c, violations, unknowns, maybes) {
    if (violations > 0) c.status = STATUS.FAIL;
    else if (unknowns > 0) c.status = STATUS.UNKNOWN;
    else if (maybes > 0) c.status = STATUS.MAYBE;
    else c.status = STATUS.PASS;
  }
  function charsOf(line) {
    return String(line || '').split('').filter(function (ch) { return !PUNCT.test(ch); });
  }
  function system() {
    return Data && Data.getRhymeSystem && Data.getRhymeSystem() === 'pingshui' ? 'pingshui' : 'xinyun';
  }
  function infoOf(ch, sys) {
    if (!Data) return null;
    return sys === 'pingshui' ? Data.lookupChar(ch, 'pingshui') : Data.lookupChar(ch);
  }
  function toneOf(ch, sys) {
    var info = infoOf(ch, sys);
    return info && info.已知 ? info.平仄 : '?';
  }
  function familyOf(ch, sys) {
    if (!Data) return '';
    if (sys === 'pingshui') {
      var info = Data.lookupChar(ch, 'pingshui');
      var name = info && info.韵部;
      if (!name) return '';
      return (FAM && FAM.of(name)) || name;
    }
    return Data.getFinalOf ? Data.getFinalOf(ch) : '';
  }
  function pinyinOf(ch) {
    var info = Data && Data.lookupChar(ch);
    return info && info.拼音 ? String(info.拼音).replace(/[0-9]/g, '').toLowerCase() : '';
  }
  function fieldMajor(ch) {
    if (!FIELD || !FIELD[ch] || !FIELD[ch].length) return '';
    return String(FIELD[ch][0]).charAt(0);
  }
  function rhymeIndices(pattern) {
    return pattern && pattern.rhymeLines ? pattern.rhymeLines.slice() : [];
  }
  function lastOf(line) {
    var row = charsOf(line);
    return row.length ? row[row.length - 1] : '';
  }
  function baseRhymeOf(lines, pattern, sys) {
    var idxs = rhymeIndices(pattern);
    for (var k = 0; k < idxs.length; k++) {
      var ch = lastOf(lines[idxs[k]]);
      if (!ch) continue;
      var f = familyOf(ch, sys);
      if (f) return { family: f, tone: toneOf(ch, sys), ch: ch, line: idxs[k] + 1 };
    }
    return null;
  }
  function at(n) { return '第' + n + '句'; }

  /* ---- 1. 三仄尾 ---- */
  function checkSanZeWei(lines, pattern, sys) {
    var c = make('sanyewei', '三仄尾');
    var cc = pattern.charCount, violations = 0, unknowns = 0, maybes = 0;
    lines.forEach(function (line, i) {
      var row = charsOf(line);
      if (row.length !== cc || cc < 3) return;
      var ze = 0, ping = 0, unk = 0;
      row.slice(cc - 3).forEach(function (ch) {
        var t = toneOf(ch, sys);
        if (t === '仄') ze++;
        else if (t === '平') ping++;
        else unk++;
      });
      if (ping > 0) return;
      if (unk === 0 && ze === 3) {
        violations++;
        c.notes.push('【句尾三连仄】' + at(i + 1) + '句末三字都是仄声，犯三仄尾，减 3%。建议把句尾三字中的一处换成平声。');
      } else if (unk > 0 && ze + unk === 3) {
        maybes++;
        c.notes.push('【可能犯三仄尾】' + at(i + 1) + '句尾已有 ' + ze + ' 个仄声，另有 ' + unk +
          ' 个未定字；若未定字都读仄就犯三仄尾，暂不减格律完整度。');
      } else if (unk > 0) {
        unknowns++;
        c.notes.push('【未判定】' + at(i + 1) + '句尾有未定字，无法确认是否三连仄，不减格律完整度。');
      }
    });
    if (!violations && !unknowns && !maybes) c.notes.push('各句句尾都没有出现三个仄声连在一起的情况。');
    c.counts = { total: violations, unknown: unknowns, cutScore: violations * 3 };
    finalize(c, violations, unknowns, maybes);
    return c;
  }

  /* ---- 2. 重字 ---- */
  function checkChongZi(lines, pattern) {
    var c = make('chongzi', '重字');
    var map = {};
    lines.forEach(function (line, i) {
      charsOf(line).forEach(function (ch, j) {
        if (!map[ch]) map[ch] = [];
        map[ch].push({ line: i + 1, pos: j + 1 });
      });
    });
    var violations = 0, adjacentNotes = [];
    Object.keys(map).forEach(function (ch) {
      var pos = map[ch];
      if (pos.length < 2) return;
      var extra = 0, adjacent = 0, spots = [];
      for (var k = 1; k < pos.length; k++) {
        var label = at(pos[k].line) + '第' + pos[k].pos + '字';
        if (pos[k].line === pos[k - 1].line && pos[k].pos === pos[k - 1].pos + 1) {
          adjacent++;
        } else {
          extra++;
          spots.push(label);
        }
      }
      if (extra > 0) {
        violations += extra;
        var isRhymeRepeat = pos.some(function (p) { return pattern.rhymeLines.indexOf(p.line - 1) >= 0; });
        c.notes.push('【同字重复】「' + ch + '」在' + spots.join('、') + '再次出现' +
          (isRhymeRepeat ? '，且重复用作韵脚（重韵）' : '') + '，减 ' + (extra * 2) + '%。');
      } else if (adjacent > 0) {
        adjacentNotes.push('「' + ch + '」为紧邻叠字，按修辞处理，不计重字。');
      }
    });
    adjacentNotes.forEach(function (n) { c.notes.push('【叠字】' + n); });
    if (!violations && !c.notes.length) c.notes.push('全篇没有发现无意义的同字重复。');
    c.counts = { total: violations, cutScore: violations * 2 };
    finalize(c, violations, 0, 0);
    return c;
  }

  /* ---- 3. 撞韵 ---- */
  function checkZhuangYun(lines, pattern, sys) {
    var c = make('zhuangyun', '撞韵');
    var idxs = rhymeIndices(pattern);
    var base = baseRhymeOf(lines, pattern, sys);
    if (!base) {
      c.status = STATUS.UNKNOWN;
      c.notes.push('【未判定】找不到可核对的韵脚字，撞韵这项先不判、不减格律完整度。');
      c.counts = { total: 0, unknown: 1, cutScore: 0 };
      return c;
    }
    var violations = 0, unknowns = 0;
    lines.forEach(function (line, i) {
      if (idxs.indexOf(i) >= 0) return;
      var ch = lastOf(line);
      if (!ch) return;
      var f = familyOf(ch, sys), t = toneOf(ch, sys);
      if (!f || t === '?') {
        unknowns++;
        c.notes.push('【未判定】' + at(i + 1) + '白脚「' + ch + '」的韵系或平仄查不到，已跳过、不减格律完整度。');
        return;
      }
      if (f === base.family && t !== base.tone) {
        violations++;
        c.notes.push('【白脚撞韵】' + at(i + 1) + '末字「' + ch + '」与' + at(base.line) +
          '韵脚「' + base.ch + '」同韵系、平仄相反，读起来粘滞，减 3%。');
      }
    });
    if (!violations && !unknowns) c.notes.push('各句白脚都没有和韵脚撞在同一韵系里。');
    c.counts = { total: violations, unknown: unknowns, cutScore: violations * 3 };
    finalize(c, violations, unknowns, 0);
    return c;
  }

  /* ---- 4. 连韵 ---- */
  function checkLianYun(lines, pattern) {
    var c = make('lianyun', '连韵');
    var idxs = rhymeIndices(pattern);
    var violations = 0, unknowns = 0;
    for (var k = 1; k < idxs.length; k++) {
      var prev = lastOf(lines[idxs[k - 1]]), cur = lastOf(lines[idxs[k]]);
      if (!prev || !cur) { unknowns++; continue; }
      var pp = pinyinOf(prev), cp = pinyinOf(cur);
      if (prev === cur || (pp && cp && pp === cp)) {
        violations++;
        c.notes.push('【相邻韵脚同音】' + at(idxs[k - 1] + 1) + '「' + prev + '」与' + at(idxs[k] + 1) +
          '「' + cur + '」读音相同，连在一起听不清，减 2%。');
      } else if (!pp || !cp) {
        unknowns++;
        c.notes.push('【未判定】' + at(idxs[k] + 1) + '韵脚「' + cur + '」缺拼音数据，无法比对是否连韵，不减格律完整度。');
      }
    }
    if (!violations && !unknowns) c.notes.push('相邻韵脚的字音都不相同，没有连韵。');
    c.counts = { total: violations, unknown: unknowns, cutScore: violations * 2 };
    finalize(c, violations, unknowns, 0);
    return c;
  }

  /* ---- 5. 挤韵：一句内非韵脚同韵系字达 2 个才判违规 ---- */
  function checkJiYun(lines, pattern, sys) {
    var c = make('jiyun', '挤韵');
    var idxs = rhymeIndices(pattern);
    var base = baseRhymeOf(lines, pattern, sys);
    if (!base) {
      c.status = STATUS.UNKNOWN;
      c.notes.push('【未判定】找不到可核对的韵脚字，挤韵这项先不判、不减格律完整度。');
      c.counts = { total: 0, unknown: 1, cutScore: 0 };
      return c;
    }
    var violations = 0, suspects = 0;
    lines.forEach(function (line, i) {
      var row = charsOf(line);
      var isRhymeLine = idxs.indexOf(i) >= 0;
      var hits = [];
      row.forEach(function (ch, j) {
        if (isRhymeLine && j === row.length - 1) return; // 韵脚本身不计
        if (!isRhymeLine && j === row.length - 1) return; // 白脚末字归撞韵，不重复计
        var f = familyOf(ch, sys);
        if (f && f === base.family) hits.push({ p: j + 1, ch: ch });
      });
      if (hits.length >= 2) {
        violations++;
        c.notes.push('【句中挤韵】' + at(i + 1) + '句中「' + hits.map(function (h) { return h.ch; }).join('、') +
          '」与韵脚同韵系，共 ' + hits.length + ' 处，声气拥挤，减 3%。');
      } else if (hits.length === 1 && hits[0].p >= row.length - 2) {
        suspects++;
        c.notes.push('【疑似挤韵】' + at(i + 1) + '句倒数第 ' + (row.length - hits[0].p + 1) +
          ' 字「' + hits[0].ch + '」与韵脚同韵系，仅 1 处，只提示、不减格律完整度。');
      }
    });
    if (!violations && !suspects) c.notes.push('各句都没有堆砌与韵脚同韵系的字。');
    c.counts = { total: violations, suspect: suspects, cutScore: violations * 3 };
    finalize(c, violations, 0, suspects);
    return c;
  }

  /* ---- 6. 合掌：同联对应位置词义同/近，只报疑似、不减格律完整度 ---- */
  var SYNONYMS = {
    '举|抬': 1, '望|看': 1, '明|皎': 1, '故|旧': 1, '乡|里': 1,
    '孤|独': 1, '帆|舟': 1, '山|岭': 1, '峰|岫': 1, '青|翠': 1,
    '晓|晨': 1, '色|光': 1, '江|河': 1, '溪|涧': 1, '声|音': 1,
    '愁|忧': 1, '花|葩': 1, '香|芳': 1, '行|走': 1, '诚|恳': 1,
    '归|还': 1, '来|至': 1, '去|往': 1, '眠|卧': 1, '惊|动': 1,
    '寒|冷': 1, '暖|温': 1, '深|幽': 1, '浅|淡': 1, '满|盈': 1
  };
  function isSynonym(a, b) {
    return !!(SYNONYMS[a + '|' + b] || SYNONYMS[b + '|' + a]);
  }
  function checkHeZhang(lines, pattern) {
    var c = make('hezhang', '合掌');
    var cc = pattern.charCount || 0; // 0 = 不定长（古体杂言）：按上下句等长比对
    var suspects = 0;
    for (var u = 0; u + 1 < lines.length; u += 2) {
      var a = charsOf(lines[u]), b = charsOf(lines[u + 1]);
      var len = cc || a.length;
      if (!len || len !== a.length || len !== b.length) continue;
      var syn = 0, weak = 0;
      for (var j = 0; j < len; j++) {
        if (a[j] === b[j]) continue;
        if (isSynonym(a[j], b[j])) syn++;
        else {
          var ma = fieldMajor(a[j]), mb = fieldMajor(b[j]);
          if (ma && mb && ma === mb) weak++;
        }
      }
      if (syn >= 2 || (syn >= 1 && weak >= 1)) {
        suspects++;
        c.notes.push('【疑似合掌】' + at(u + 1) + '、' + at(u + 2) +
          '对应位置有 ' + syn + ' 组同义/近义词、' + weak +
          ' 组同类语义，意思可能重复。系统只作疑似提示，不减格律完整度，请自行核对。');
      }
    }
    if (!suspects) c.notes.push('未发现明显的同义重复；内置词对表覆盖有限，此项只作提示、不作硬判。');
    c.status = suspects > 0 ? STATUS.MAYBE : STATUS.PASS;
    c.counts = { total: 0, suspect: suspects, cutScore: 0 };
    return c;
  }

  function detect(lines, pattern) {
    if (!pattern || !lines || !lines.length) return { checks: [] };
    var sys = system();
    return {
      checks: [
        checkSanZeWei(lines, pattern, sys),
        checkChongZi(lines, pattern),
        checkZhuangYun(lines, pattern, sys),
        checkLianYun(lines, pattern),
        checkJiYun(lines, pattern, sys),
        checkHeZhang(lines, pattern)
      ]
    };
  }

  global.PoeticFaults = { detect: detect, STATUS: STATUS };
})(window);
