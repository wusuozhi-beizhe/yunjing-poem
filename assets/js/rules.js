/* 模块①：格律规则检测（押韵 / 粘对 / 孤平 / 三平调 / 拗救 / 对仗 / 诗病六项）
 * 口径（用户拍板）：全部以中华新韵为准，直接读 Data.lookupChar() 的实际平仄；
 *   - 粘对只查偶数字 + 末字；首句入韵时第一联尾字豁免
 *   - 孤平只查平收句，除韵脚外仅 1 个平声；本句自救视为合规
 *   - 三平调：句尾三连平
 *   - 拗救按宽容口径：一三五位未救不算违规，特殊律句豁免
 *   - 对仗仅律诗颔联/颈联，浅层：字数相同 + 逐位平仄相反 + 不重字 + 词林语义场粗判
 *   - 多音/未收字只跳过关键位：能确定的照常判定，边界结论不一则标「可能判定」；
 *     只有关键位本身未定才标「未判定」；结构错则整体跳过
 *   - 输出文案已改为大白话（【上下句没对上】等），便于非专业读者理解与操作
 * 本模块只读数据、不改评分；engine.js 的 A3 客观项会读取这里的对仗/粘对结论，
 * 其余规则仅作展示。须在 engine.js 之后、app.js 之前加载。
 */
(function (global) {
  'use strict';

  var Data = global.PoemData;
  var Field = (global.PoemSemanticField && global.PoemSemanticField.field) || null;

  var STATUS = {
    PASS: '通过', FAIL: '违规', UNKNOWN: '未判定', MAYBE: '可能判定', SKIP: '跳过'
  };

  /* 取每行实际平仄序列：已知字为「平/仄」，多音/未收字为 '?' */
  function actualRows(lines) {
    return lines.map(function (line) {
      return String(line).split('').map(function (ch) {
        var info = Data.lookupChar(ch);
        return info && info.已知 ? info.平仄 : '?';
      });
    });
  }

  function opposite(a, b) {
    return (a === '平' && b === '仄') || (a === '仄' && b === '平');
  }
  function known(x) { return x === '平' || x === '仄'; }

  function makeCheck(key, name) {
    return { key: key, name: name, status: STATUS.PASS, notes: [] };
  }
  function finalize(check, violations, unknowns, maybes) {
    if (violations > 0) check.status = STATUS.FAIL;
    else if (unknowns > 0) check.status = STATUS.UNKNOWN;
    else if (maybes > 0) check.status = STATUS.MAYBE;
    else check.status = STATUS.PASS;
  }

  /* ---- 1. 粘对：失对与失粘各自独立检测、独立计数、独立输出 ----
   * 失对：同一联上下句（1-2、3-4…）的关键位应一平一仄；
   * 失粘：上联下句与下联上句（2-3、4-5…）的偶数字应同平仄。
   * 两个循环互不写对方的状态；只有真实比对出冲突才输出对应条目。
   */
  function checkNianDui(rows, pattern) {
    var c = makeCheck('niandui', '粘对');
    var cc = pattern.charCount;
    var keyEven = [];
    for (var j = 1; j < cc - 1; j += 2) keyEven.push(j); // 偶数字 0 基索引
    var last = cc - 1;
    var firstRhyme = pattern.rhymeLines.indexOf(0) >= 0;
    var violations = 0, unknowns = 0;
    var duiViolations = 0, nianViolations = 0;
    var duiNotes = [], nianNotes = [];

    /* 对：同联上下句，只查偶数字 + 末字（首句入韵时第一联尾字豁免） */
    for (var u = 0; u + 1 < rows.length; u += 2) {
      var a = rows[u], b = rows[u + 1];
      var duiLost = [], duiUnk = [];
      var positions = keyEven.slice();
      if (!(u === 0 && firstRhyme)) positions.push(last);
      positions.forEach(function (p) {
        var x = a[p], y = b[p];
        if (!known(x) || !known(y)) { duiUnk.push(p + 1); return; }
        // 二值平仄中「不相对」即「同为平」或「同为仄」，输出两侧真实值
        if (x === y) duiLost.push('第' + (p + 1) + '字同为' + x + '（应一平一仄）');
      });
      if (duiLost.length) {
        violations++;
        duiViolations++;
        duiNotes.push('失对：【上下句没对上】第' + (u + 1) + '、' + (u + 2) + '句' +
          duiLost.join('；') + '，两句节奏一样平，读起来没有起伏。建议把其中一句的那个字改成另一种声调。');
      }
      if (duiUnk.length) {
        unknowns++;
        duiNotes.push('对·未判定：【部分字词无法识别】第' + (u + 1) + '、' + (u + 2) +
          '句第' + duiUnk.join('、') + '字是未定字，系统暂时不认识，已跳过这个位置，其余位置照常检查。');
      }
    }

    /* 粘：上联下句与下联上句，只查偶数字（末字不粘） */
    /* 关键：此循环只写 nianNotes，不触碰 duiNotes / 对方的违规计数 */
    for (var m = 1; m + 1 < rows.length; m += 2) {
      var s = rows[m], t = rows[m + 1];
      var nianLost = [], nianUnk = [];
      keyEven.forEach(function (p) {
        var x = s[p], y = t[p];
        if (!known(x) || !known(y)) { nianUnk.push(p + 1); return; }
        if (x !== y) {
          nianLost.push('第' + (p + 1) + '字应同平仄，当前为' + x + '/' + y);
        }
      });
      if (nianLost.length) {
        violations++;
        nianViolations++;
        nianNotes.push('失粘：【前后句没接上】第' + (m + 1) + '、' + (m + 2) + '句' +
          nianLost.join('；') + '，两句之间有点断。建议把后一句的那个字改得和前一句一样。');
      }
      if (nianUnk.length) {
        unknowns++;
        nianNotes.push('粘·未判定：【部分字词无法识别】第' + (m + 1) + '、' + (m + 2) +
          '句第' + nianUnk.join('、') + '字是未定字，已跳过这个位置，其余位置照常检查。');
      }
    }

    if (duiNotes.length || nianNotes.length) {
      c.notes = duiNotes.concat(nianNotes); // 先列失对，再列失粘，互不混淆
    } else {
      c.notes.push('【读起来很顺】上下句一平一仄地对应，前后句也接得上，没有发现没对上或没接上的地方。');
    }
    // 结构化违规处数：供百分比制精确计扣，失对/失粘分别统计
    c.counts = { dui: duiViolations, nian: nianViolations, total: violations };
    finalize(c, violations, unknowns);
    return c;
  }

  /* ---- 2. 孤平（仅平收句） ----
   * 未定字不再整句跳过：把未定字分别按「全仄」与「全平」两种边界代入，
   * 两种边界结论一致则给出确定结论，不一致则标「可能判定」。
   */
  function guPingViolation(row, cc, unknownAsPing) {
    var pingCount = 0, lastPingIdx = -1;
    for (var j = 0; j < cc - 1; j++) {
      var v = row[j];
      if (v === '?') v = unknownAsPing ? '平' : '仄';
      if (v === '平') { pingCount++; lastPingIdx = j; }
    }
    // 唯一平声若落在倒数第二位，属「仄仄仄平平」正格，不算孤平。
    return pingCount <= 1 && lastPingIdx !== cc - 2;
  }

  function checkGuPing(rows, pattern) {
    var c = makeCheck('guping', '孤平');
    var cc = pattern.charCount;
    var violations = 0, unknowns = 0, maybes = 0;
    pattern.rhymeLines.forEach(function (i) {
      if (!rows[i]) return;
      var row = rows[i], last = row[cc - 1];
      if (!known(last)) {
        unknowns++;
        c.notes.push('【押韵的字认不出来】第' + (i + 1) +
          '句最后一个押韵的字是未定字，暂时没法判断这句是不是孤平。');
        return;
      }
      if (last !== '平') return; // 非平收句不查孤平

      var unkPos = [];
      var knownPing = 0;
      for (var j = 0; j < cc - 1; j++) {
        if (row[j] === '?') unkPos.push(j + 1);
        else if (row[j] === '平') knownPing++;
      }
      var worst = guPingViolation(row, cc, false); // 未定字全按仄：最易犯孤平
      var best = guPingViolation(row, cc, true);   // 未定字全按平：最不易犯孤平

      if (!unkPos.length) {
        if (worst) {
          violations++;
          c.notes.push('【这一句太孤清】第' + (i + 1) + '句除押韵的末字外只有 ' + knownPing +
            ' 个平声，还不在倒数第二位，读起来发闷，犯孤平' +
            (cc === 5 ? '（五言「平平仄仄平」第一字用仄，须以第三字救）' :
                        '（七言第三字用仄，须以第五字救）'));
        }
        return;
      }
      if (worst && best) {
        violations++;
        c.notes.push('【这一句太孤清】第' + (i + 1) + '句就算把未定字都按平声算，也只有 ' +
          knownPing + ' 个平声，仍然犯孤平，建议补回一个平声字。');
      } else if (worst && !best) {
        maybes++;
        c.notes.push('【可能犯孤平】第' + (i + 1) + '句剔除第' + unkPos.join('、') +
          '字等 ' + unkPos.length + ' 个未定字后，只有 ' + knownPing +
          ' 个平声；这个字若读仄就犯孤平，读平就没事。');
      } else {
        c.notes.push('【没犯孤平】第' + (i + 1) + '句把未定字按最不利情况（全仄）算，仍有 ' +
          knownPing + ' 个平声，读起来不闷。');
      }
    });
    if (!c.notes.length) {
      c.notes.push('各押平声韵的句子都有足够的平声，没犯孤平；句内自己把调子补回来的情况也算合规。');
    }
    c.counts = { total: violations };
    finalize(c, violations, unknowns, maybes);
    return c;
  }

  /* ---- 3. 三平调：未定字同样按边界判定，而非整句跳过 ---- */
  function checkSanPing(rows, pattern) {
    var c = makeCheck('sanping', '三平调');
    var cc = pattern.charCount;
    var violations = 0, unknowns = 0, maybes = 0;
    rows.forEach(function (row, i) {
      var ping = 0, hasZe = false, unkPos = [];
      for (var j = cc - 3; j < cc; j++) {
        if (row[j] === '平') ping++;
        else if (row[j] === '仄') hasZe = true;
        else unkPos.push(j + 1);
      }
      if (hasZe) return; // 已有一个确定仄，绝不可能三连平
      if (!unkPos.length) {
        if (ping === 3) {
          violations++;
          c.notes.push('【句尾一路平】第' + (i + 1) + '句句尾三连平，一路平下去收不住，犯三平调，而且没法补救。建议把句尾三字中的一处换成仄声。');
        }
        return;
      }
      if (ping + unkPos.length < 3) {
        c.notes.push('【没形成三平调】第' + (i + 1) +
          '句句尾就算把未定字全当成平声，也不够三连平，不用担心。');
      } else if (ping === 3) {
        // 三字皆平且未定字为 0，理论不会进入此分支，保留兜底
        violations++;
        c.notes.push('【句尾一路平】第' + (i + 1) + '句句尾三连平，一路平下去收不住，犯三平调，而且没法补救。建议把句尾三字中的一处换成仄声。');
      } else {
        maybes++;
        c.notes.push('【可能犯三平调】第' + (i + 1) + '句句尾第' + unkPos.join('、') +
          '字是未定字，其余都是平声；这个字如果也是平，就会三连平。');
      }
    });
    if (!violations && !unknowns && !maybes) c.notes.push('各句句尾都没有出现三个平声连在一起的情况。');
    c.counts = { total: violations };
    finalize(c, violations, unknowns, maybes);
    return c;
  }

  /* ---- 4. 拗救（宽容口径，只说明不判违规）
   * 关键位：五言第 1/3 字，七言第 1/3/5 字。只有关键位含未定字才整条未判定；
   * 非关键位（一三五不论中的次要位、韵脚）含未定字不再拖累整句。
   */
  function checkAoJiu(rows, pattern) {
    var c = makeCheck('aojiu', '拗救');
    var cc = pattern.charCount;
    var special = cc === 5 ? '平平仄平仄' : '仄仄平平仄平仄';
    var slots = cc === 5 ? [0, 2] : [0, 2, 4]; // 关键位（0 基）
    var unknowns = 0, maybes = 0;

    function matchesSpecial(row) {
      for (var k = 0; k < cc; k++) {
        if (known(row[k]) && row[k] !== special.charAt(k)) return false;
      }
      return true;
    }

    rows.forEach(function (row, i) {
      var keyUnk = slots.filter(function (p) { return !known(row[p]); });
      if (keyUnk.length) {
        unknowns++;
        c.notes.push('【这里认不出来】第' + (i + 1) + '句关键位第' +
          keyUnk.map(function (p) { return p + 1; }).join('、') +
          '字是未定字，没法判断这里有没有拗，这一项先不判。');
        return;
      }
      var nonKeyUnk = row.some(function (x) { return !known(x); });
      if (!nonKeyUnk && row.join('') === special) {
        c.notes.push('【这种写法允许】第' + (i + 1) + '句「' + special +
          '」是常见的特殊律句，老规矩里允许这样写，不算拗。');
      } else if (nonKeyUnk && matchesSpecial(row)) {
        maybes++;
        c.notes.push('【可能是允许的写法】第' + (i + 1) + '句看起来像特殊律句「' + special +
          '」，句里还有未定字，按老规矩可以先放行。');
      }

      // 本句自救：平收句首字（五言）或第三字（七言）用仄，但除韵脚外仍有 2 平
      if (pattern.rhymeLines.indexOf(i) >= 0 && row[cc - 1] === '平') {
        var lead = cc === 5 ? row[0] : row[2]; // 已确认是已知关键位
        var pingKnown = 0, unkCnt = 0;
        for (var j = 0; j < cc - 1; j++) {
          if (row[j] === '平') pingKnown++;
          else if (row[j] === '?') unkCnt++;
        }
        if (lead === '仄' && pingKnown >= 2) {
          c.notes.push('【本句自己补回来了】第' + (i + 1) +
            '句开头用仄算"拗"了一下，但句内已有足够的平声补回来，合规。');
        } else if (lead === '仄' && unkCnt && pingKnown + unkCnt >= 2) {
          maybes++;
          c.notes.push('【可能本句自救】第' + (i + 1) + '句开头已经拗了，另有 ' + unkCnt +
            ' 个未定字；只要其中有一个是平声，就算补回来了。');
        }
      }
    });

    // 对句补救：上句拗位与对句同位互补（五言第三/第一字，七言第五/第三/第一字）
    for (var u = 0; u + 1 < rows.length; u += 2) {
      slots.forEach(function (p) {
        var x = rows[u][p], y = rows[u + 1][p];
        if (!known(x) || !known(y)) return;
        var rule = pattern.lines[u] && pattern.lines[u].charAt(p);
        if (rule && x !== rule && y === rule) {
          c.notes.push('【下句帮上句补回来了】第' + (u + 1) + '句第' + (p + 1) +
            '字不合谱，第' + (u + 2) + '句同一个位置正好补上，合规。');
        }
      });
    }
    if (!c.notes.length) c.notes.push('没有发现需要拗救的地方。一三五字偶尔不合谱，按宽松口径不算错。');
    // 拗救项本身不制造违规；只区分确定 / 可能 / 未判定
    c.status = unknowns > 0 ? STATUS.UNKNOWN : maybes > 0 ? STATUS.MAYBE : STATUS.PASS;
    return c;
  }

  /* 语义场大类：取词林编码首字母，如 Bd -> B */
  function fieldMajor(ch) {
    if (!Field || !Field[ch] || !Field[ch].length) return null;
    return Field[ch][0].charAt(0);
  }

  /* ---- 5. 对仗（仅律诗颔联、颈联） ---- */
  function checkDuiZhang(rows, pattern) {
    var c = makeCheck('duizhang', '对仗');
    if (pattern.track !== 'lvshi') {
      c.status = STATUS.SKIP;
      c.notes.push('绝句不要求中间两联对仗，这一项跳过。');
      return c;
    }
    var cc = pattern.charCount;
    var violations = 0, unknowns = 0;
    var severe = 0, mild = 0; // 明显不对仗(-10) / 对仗不工(-8)
    [[2, 3], [4, 5]].forEach(function (pair) {
      var u = pair[0], l = pair[1];
      var a = rows[u], b = rows[l];
      if (!a || !b) return;
      // 浅层①：字数相同（结构正常时天然满足，仍显式核对）
      if (a.length !== b.length) {
        violations++;
        severe++;
        c.notes.push('【两句长短不一样】第' + (u + 1) + '、' + (l + 1) +
          '句字数不同，没法成对。');
        return;
      }
      var total = 0, opposed = 0, dup = null, unk = false;
      var fieldHit = 0, fieldPair = 0;
      for (var j = 0; j < cc; j++) {
        // 七言第五字可不拘，剔除出统计
        if (cc === 7 && j === 4) continue;
        var x = a[j], y = b[j];
        if (!known(x) || !known(y)) { unk = true; continue; }
        total++;
        if (opposite(x, y)) opposed++;
        var ma = fieldMajor(sourceChars[u][j]), mb = fieldMajor(sourceChars[l][j]);
        if (ma && mb) { fieldPair++; if (ma === mb) fieldHit++; }
      }
      for (var k = 0; k < cc; k++) {
        if (sourceChars[u][k] === sourceChars[l][k]) { dup = '第' + (k + 1) + '字「' + sourceChars[u][k] + '」'; break; }
      }
      if (unk) {
        unknowns++;
        c.notes.push('【部分字词无法识别】第' + (u + 1) + '、' + (l + 1) +
          '句里有未定字，这两句的对仗先不判断。');
      } else {
        var ratio = total ? opposed / total : 0;
        var bad = [];
        if (ratio < 0.6) bad.push('同一个位置上的字平仄相反得不够（' + opposed + '/' + total + '）');
        if (dup) bad.push('两句在同一位置用了同一个字' + dup);
        if (bad.length) {
          violations++;
          mild++;
          c.notes.push('【两句对得不整齐·对仗不工】第' + (u + 1) + '、' + (l + 1) +
            '句' + bad.join('，') + '。建议让两句的关键词避开同字，平仄尽量相反。');
        } else {
          c.notes.push('【对得挺工整】第' + (u + 1) + '、' + (l + 1) + '句同一个位置上的字大多是平仄相反的（' +
            opposed + '/' + total + (fieldPair ? '，意思也相近 ' + fieldHit + '/' + fieldPair : '') +
            '），读起来很齐整。');
        }
      }
    });
    if (!violations && !unknowns) {
      if (!c.notes.length) c.notes.push('中间两联都对得工整。');
    }
    c.counts = { severe: severe, mild: mild, total: violations };
    finalize(c, violations, unknowns);
    return c;
  }

  /* ---- 6. 押韵：消费 engine 的统一判定结果，保证卡片与完整度扣减明细同源 ----
   * 严格查表（新韵十四部 / 平水韵一百零六部）；查无韵部的字判「未判定」，不减格律完整度。
   * 三态优先级：违规 > 未判定 > 通过。
   */
  /* 首句不入韵专用提示：仅当首句「平收」却未参与押韵、且韵部与后文基准韵不同时成立。
   * 仄收首句不入韵是格律常态，不提示跨部串韵；查不到韵部的字不猜、不提示。
   * 只生成文案，不改变 evaluateRhyme 的判定与扣减（用户拍板：不改底层判定逻辑）。 */
  function firstRhymeCrossHint(lines, pattern, ev) {
    if (!pattern || pattern.firstRhyme !== false) return null;
    if (!lines || !lines.length) return null;
    var first = String(lines[0] || '').replace(/[，。！？、；：,.!?;:（）()「」『』《》\s]/g, '');
    if (!first.length) return null;
    var ch = first.charAt(first.length - 1);
    var info = Data.lookupChar(ch);
    if (!info || !info.已知) return null;
    if (info.平仄 !== '平') return null;
    var f0 = Data.getFinalOf ? Data.getFinalOf(ch) : '';
    if (!f0) return null;
    var finals = (ev && ev.finals) || [];
    var base = finals[0] || '';
    if (!base || f0 === base) return null;
    return '第1句末字「' + ch + '」属【' + f0 + '】，与后文【' + base +
      '】不同部，存在跨部串韵。';
  }

  function checkRhyme(lines, pattern) {
    var c = makeCheck('rhyme', '押韵');
    var eng = global.ScoreEngine;
    var ev = eng && eng.evaluateRhyme ? eng.evaluateRhyme(lines, pattern) : null;
    if (!ev) {
      c.status = STATUS.UNKNOWN;
      c.notes.push('【判不了】押韵判定模块没有加载，这项暂时无法判断。');
      c.counts = { total: 0, unknown: 0, cutScore: 0 };
      return c;
    }
    var sys = Data.getRhymeSystem && Data.getRhymeSystem() === 'pingshui' ? '平水韵' : '中华新韵';
    var scopeText = sys === '平水韵'
      ? '平水韵一百零六韵部（入声归仄，不能作平声韵脚）'
      : '中华新韵十四韵部';
    var cut = ev.cutCount || 0;
    var unknown = ev.unknownCount || 0;

    if (cut > 0) {
      c.notes.push('【押韵违规】按' + scopeText + '核对，有 ' + cut + ' 处没押上，共减 ' + (cut * 10) + '%。');
      (ev.cutDetails || []).forEach(function (d) { c.notes.push(d); });
    }
    if (unknown > 0) {
      (ev.unknownDetails || []).forEach(function (d) {
        c.notes.push('【未判定】' + d + '，不减格律完整度。');
      });
    }
    if (!cut && !unknown) {
      var cross = firstRhymeCrossHint(lines, pattern, ev);
      if (cross) {
        var shortScope = sys === '平水韵' ? '平水韵一百零六韵部' : '中华新韵十四韵部';
        c.notes.push('押韵：按' + shortScope + '核对，各句押韵规则合规，不减格律完整度。');
        c.notes.push(cross);
        c.notes.push('因当前格律谱设定为「首句不入韵」，首句不参与押韵校验，不减格律完整度（若本意为首句入韵，请在上方改谱）。');
      } else {
        var groups = [];
        (ev.finals || []).forEach(function (f) { if (groups.indexOf(f) < 0) groups.push(f); });
        c.notes.push('【押韵合规】按' + scopeText + '核对，各句韵脚同属「' +
          (groups[0] || '同一韵部') + '」，没有串韵，不减格律完整度。');
      }
    }
    c.counts = { total: cut, unknown: unknown, cutScore: cut * 10 };
    c.rhymeSystem = sys;
    finalize(c, cut, unknown);
    return c;
  }

  /* 需要源字用于重字与语义场比对，detect 内以闭包变量提供 */
  var sourceChars = [];

  /* 主入口 */
  function detect(lines, pattern) {
    if (!pattern) return { structureError: true, structureMessage: '没找到对应的格律谱，先选一下诗体，规则检测已跳过。', checks: [] };
    sourceChars = lines.map(function (s) { return String(s).split(''); });
    var rows = actualRows(lines);

    // 结构错误：句数或字数不符 -> 整体跳过
    var badStructure = lines.length !== pattern.lineCount ||
      lines.some(function (s) { return String(s).length !== pattern.charCount; });
    if (badStructure) {
      return {
        structureError: true,
        structureMessage: '句数或字数与「' + pattern.name + '」不符，先检查一下断句和字数，规则检测已跳过。',
        checks: []
      };
    }

    /* 诗病六项统一由 poetic-faults.js 产出，卡片与完整度扣减明细共用同一份 counts。
     * 模块未加载时降级为未判定卡片，避免界面缺项或误判。 */
    var faultChecks = [];
    if (global.PoeticFaults && global.PoeticFaults.detect) {
      var pf = global.PoeticFaults.detect(lines, pattern);
      if (pf && pf.checks) faultChecks = pf.checks.slice();
    }
    if (!faultChecks.length) {
      faultChecks = [
        ['sanyewei', '三仄尾'], ['chongzi', '重字'], ['zhuangyun', '撞韵'],
        ['lianyun', '连韵'], ['jiyun', '挤韵'], ['hezhang', '合掌']
      ].map(function (pair) {
        var c = makeCheck(pair[0], pair[1]);
        c.status = STATUS.UNKNOWN;
        c.notes.push('【未判定】诗病检测模块没有加载，这项暂时无法判断，不减格律完整度。');
        c.counts = { total: 0, cutScore: 0 };
        return c;
      });
    }

    return {
      structureError: false,
      structureMessage: '',
      checks: [
        checkRhyme(lines, pattern),
        checkNianDui(rows, pattern),
        checkGuPing(rows, pattern),
        checkSanPing(rows, pattern),
        checkAoJiu(rows, pattern),
        checkDuiZhang(rows, pattern)
      ].concat(faultChecks)
    };
  }

  global.RhythmRules = { detect: detect, STATUS: STATUS };
})(window);
