/* 模块②：评分接口骨架与仲裁钩子
 * 依赖：data.js（window.PoemData）
 * 说明：模块③将在此补全算分与逐字标注的具体实现；本文件定义接口契约与占位逻辑。
 */
(function (global) {
  'use strict';

  var Data = global.PoemData;

  /* 忽略的标点（评分与平仄判定时剔除，显示时保留） */
  var PUNCTUATION = /[，。！？、；：,.!?;:（）()「」『』《》\s]/g;

  /* 下拉框哨兵值：自动选谱 / 自动诗体 */
  var AUTO_VALUE = '__auto__';
  var AUTO_FORM_VALUE = '__auto__';

  /* 诗体自动识别：仅按近体诗结构（句数 × 每句字数）唯一映射；不猜平仄与意境 */
  var FORM_SPECS = [
    { id: 'jueju-wu', lineCount: 4, charCount: 5 },
    { id: 'jueju-qi', lineCount: 4, charCount: 7 },
    { id: 'lvshi-wu', lineCount: 8, charCount: 5 },
    { id: 'lvshi-qi', lineCount: 8, charCount: 7 }
  ];

  /* 句内标点：同时作为分句分隔符（中文标点 + 常见英文对应符号）。
   * 不含英文句点 "."，避免误伤小数/缩写；它仍由 stripPunctuation 清理。 */
  var SENTENCE_BREAK = /[，。？！；、,?!;]+/;

  /* 拆句：先按换行拆行，再把每行按句内标点拆成分句。
   * 标点统一去掉，返回纯字句——评分、标注、渲染、逐句点击共用同一份口径，
   * 避免标点占位造成句内索引错位。空行与空分句忽略。 */
  function splitLines(text) {
    var out = [];
    String(text || '').split(/\r?\n/).forEach(function (row) {
      row.split(SENTENCE_BREAK).forEach(function (part) {
        var s = stripPunctuation(part);
        if (s.length > 0) out.push(s);
      });
    });
    return out;
  }

  /* 提取可评分字序列：去掉标点与空白 */
  function stripPunctuation(line) {
    return String(line || '').replace(PUNCTUATION, '');
  }

  /* 自动识别诗体：4/8 句 × 5/7 字唯一映射；不唯一或都不匹配返回 null。
   * allowed 可选：用户在「体裁 / 句式」任一处手选后，自动识别只在被允许的诗体里找，
   * 避免选了「绝句 + 自动」却识别成律诗这种违背用户显式选择的结果。 */
  function detectForm(lines, allowed) {
    if (!lines || !lines.length) return null;
    var counts = lines.map(function (l) { return stripPunctuation(l).length; });
    var pool = (allowed && allowed.length) ? FORM_SPECS.filter(function (s) {
      return allowed.indexOf(s.id) >= 0;
    }) : FORM_SPECS;
    var hits = pool.filter(function (spec) {
      return lines.length === spec.lineCount &&
        counts.every(function (c) { return c === spec.charCount; });
    });
    return hits.length === 1 ? hits[0].id : null;
  }

  function resolveFormId(formId, lines, allowed) {
    return formId === AUTO_FORM_VALUE ? (detectForm(lines, allowed) || '') : formId;
  }

  /* 逐字标注：返回 [{字, 拼音, 平仄, 序号}]；序号为全篇连续序号，从 1 起 */
  function annotateChars(lines, offset) {
    var result = [];
    var seq = offset || 0;
    lines.forEach(function (line) {
      var chars = stripPunctuation(line).split('');
      chars.forEach(function (ch) {
        seq += 1;
        var info = Data.lookupChar(ch);
        result.push({
          字: ch,
          拼音: info.拼音,
          平仄: info.平仄,
          序号: seq
        });
      });
    });
    return result;
  }

  /* 取韵部键（简化新韵）：先去声调与声母取韵母，再把等价韵母归并为同一韵部，
   * 例如 uang/iang/ang 同归 ang，iu/ou 同归 ou。属精简近似，后续可抽查纠正。 */
  var INITIALS = ['zh', 'ch', 'sh', 'b', 'p', 'm', 'f', 'd', 't', 'n', 'l',
                  'g', 'k', 'h', 'j', 'q', 'x', 'r', 'z', 'c', 's', 'y', 'w'];
  var RHYME_GROUP = [
    ['iou', 'iu', 'ou'], ['uei', 'ui', 'ei'], ['ueng', 'eng', 'ing'],
    ['iong', 'ong'], ['iang', 'uang', 'ang'], ['ian', 'uan', 'an'],
    ['in', 'un', 'en'], ['ia', 'ua', 'a'], ['ie', 'ue', 'e'],
    ['uo', 'o', 'e']
  ];
  function getFinal(pinyin) {
    // 韵谱双轨：若适配层已加载，优先走 Data.getFinalOf（需字参数），此处保留拼音口径兜底
    if (Data && Data.finalOfPinyin) return Data.finalOfPinyin(pinyin);
    if (!pinyin) return '';
    var s = String(pinyin).replace(/[0-9]/g, '');
    for (var i = 0; i < INITIALS.length; i++) {
      if (s.indexOf(INITIALS[i]) === 0) {
        s = s.slice(INITIALS[i].length);
        break;
      }
    }
    for (var g = 0; g < RHYME_GROUP.length; g++) {
      // 取内层归并组的代表韵（末项）：原误写 RHYME_GROUP.length 恒返回 undefined，串韵一直检测不出
      if (RHYME_GROUP[g].indexOf(s) !== -1) return RHYME_GROUP[g][RHYME_GROUP[g].length - 1];
    }
    return s;
  }

  /* 韵脚键：按字查询，双轨由 Data.getFinalOf 决定（新韵拼音归并 / 平水韵查韵部）。
   * 未加载适配层时回退到旧的拼音口径。 */
  function rhymeKeyOf(ch) {
    if (Data && Data.getFinalOf) return Data.getFinalOf(ch);
    var info = Data.lookupChar(ch);
    return info && info.拼音 ? getFinal(info.拼音) : '';
  }

  /* 可不论位：五言第1、3字，七言第1、3、5字（0 基 0/2 或 0/2/4）。
   * 末字永远是分明位（韵脚），任何情况下都不放宽。 */
  function freePositions(pattern) {
    var cc = pattern && pattern.charCount ? pattern.charCount : 5;
    var out = [];
    for (var j = 0; j < cc - 1; j += 2) out.push(j);
    return out;
  }

  /* 自动选谱：把四种正格谱逐一完整评分，取扣减最少（完整度最高）的一种作为比对基准。
   * 首句第2字 / 是否入韵的信号只用于同分时优先排序与文案说明，不单独决定谱式。
   * manualId 非空且不是「自动选谱」哨兵值时，尊重用户手动选择。 */
  function selectPattern(lines, formId, manualId, allowed) {
    var effectiveForm = resolveFormId(formId, lines, allowed);
    if (!effectiveForm) {
      return { pattern: null, patternId: '', source: 'none', reason: '未能识别诗体',
               confidence: 0, resolvedForm: '' };
    }
    formId = effectiveForm;
    var base = Data.getPattern(formId);
    if (!base) return { pattern: null, patternId: '', source: 'none', reason: '未知诗体',
                        confidence: 0, resolvedForm: formId };
    var variants = Data.getPatternVariants(formId);

    if (manualId && manualId !== AUTO_VALUE) {
      var manual = Data.getPattern(formId, manualId);
      if (manual) {
        return { pattern: manual, patternId: manual.id, source: 'manual',
                 reason: '用户手动指定', confidence: 1, resolvedForm: formId };
      }
    }

    var first = lines && lines[0] ? stripPunctuation(lines[0]) : '';
    var startTone = '';
    if (first.charAt(1)) {
      var second = Data.lookupChar(first.charAt(1));
      if (second && second.已知 && (second.平仄 === '平' || second.平仄 === '仄')) startTone = second.平仄;
    }
    var firstRhyme = null;
    if (first && lines && lines[1]) {
      var c0 = first.charAt(first.length - 1);
      var c1 = stripPunctuation(lines[1]).charAt(stripPunctuation(lines[1]).length - 1);
      var i0 = Data.lookupChar(c0), i1 = Data.lookupChar(c1);
      if (i0 && i0.已知 && i1 && i1.已知) {
        var f0 = rhymeKeyOf(c0), f1 = rhymeKeyOf(c1);
        if (i0.平仄 !== '平') firstRhyme = false;
        else if (i1.平仄 === '平' && f0 && f1 && f0 === f1) firstRhyme = true;
        else firstRhyme = false;
      }
    }

    // 四种正格谱逐一完整试算，按完整度择优；同值时才用首句信号与默认顺序打破平局
    var trials = variants.map(function (v) {
      var scored = scoreWithPattern(lines, formId, v);
      var signalHit = 0;
      if (startTone && v.startTone === startTone) signalHit += 1;
      if (firstRhyme !== null && v.firstRhyme === firstRhyme) signalHit += 1;
      return {
        pattern: v,
        patternId: v.id,
        total: scored.total,
        deduction: 100 - scored.total,
        signalHit: signalHit
      };
    });

    var order = {};
    variants.forEach(function (v, i) { order[v.id] = i; });
    trials.sort(function (a, b) {
      if (b.total !== a.total) return b.total - a.total;
      if (b.signalHit !== a.signalHit) return b.signalHit - a.signalHit;
      return (order[a.patternId] || 0) - (order[b.patternId] || 0);
    });
    var best = trials[0];
    var signalText = (startTone ? '首句第2字「' + startTone + '」起' : '首句第2字读音未定') +
      '，首句' + (firstRhyme === null ? '入韵与否未定' : (firstRhyme ? '入韵' : '不入韵'));
    return {
      pattern: best.pattern,
      patternId: best.patternId,
      source: 'auto',
      reason: '四谱完整度择优（' + best.total + '%；' + signalText + '）',
      confidence: best.total / 100,
      resolvedForm: formId,
      trials: trials.map(function (t) {
        return { patternId: t.patternId, name: t.pattern.variantName, total: t.total };
      })
    };
  }

  /* A1 平仄合规度：分明位逐字比对；一三五可不论位不合谱只记录、不计错、不减格律完整度。
   * 多音/未收字跳过不减格律完整度。句数或每句字数不符视为结构错误。 */
  function evaluatePingze(lines, pattern) {
    var mismatch = 0, compared = 0, unknown = 0, details = [], relaxed = [];
    var structureError = lines.length !== pattern.lineCount;
    var free = freePositions(pattern);

    lines.forEach(function (line, i) {
      var chars = stripPunctuation(line).split('');
      if (chars.length !== pattern.charCount) structureError = true;
      var rule = pattern.lines[i] || '';
      chars.forEach(function (ch, j) {
        var info = Data.lookupChar(ch);
        if (!info.已知) { unknown += 1; return; }
        var expected = rule.charAt(j);
        if (!expected) return;
        compared += 1;
        if (info.平仄 !== expected) {
          var text = '第' + (i + 1) + '句第' + (j + 1) + '字「' + ch + '」' +
                     info.平仄 + '（应' + expected + '）';
          if (free.indexOf(j) !== -1) relaxed.push(text);
          else { mismatch += 1; details.push(text); }
        }
      });
    });

    var score;
    if (structureError || compared === 0) score = 2;
    else if (mismatch === 0) score = 12;
    else if (mismatch === 1) score = 10;
    else if (mismatch <= 3) score = 6;
    else score = 2;

    return {
      score: score,
      mismatch: mismatch,
      compared: compared,
      unknown: unknown,
      structureError: structureError,
      details: details,
      relaxed: relaxed,
      relaxedPositions: free
    };
  }

  /* A2 押韵评估：取谱中标注的韵脚行末字，要求平声且韵部一致。
   * 严格对照所选韵谱的字表（新韵十四部 / 平水韵一百零六部），不做拼音韵母近似匹配。
   * 百分比制：每出现一处「没押 / 仄声 / 串韵」记 1 处，由 score() 按每处减 10%。
   * 查无韵部的韵脚字记为「未判定」，不猜、不减格律完整度；首句不押韵本就不在 rhymeLines 中。
   * 本函数是押韵判定的唯一实现，规则检测卡片与本处扣减共用同一结果。
   * 保留 score/finals 等旧字段供历史脚本读取。 */
  function evaluateRhyme(lines, pattern) {
    var finals = [], rhymeChars = [];
    var missing = false, badTone = false;
    var cutCount = 0, cutDetails = [];
    var unknownCount = 0, unknownDetails = [];
    var raw = [];

    pattern.rhymeLines.forEach(function (idx) {
      if (idx >= lines.length) {
        missing = true; cutCount++;
        cutDetails.push('第' + (idx + 1) + '句缺韵脚');
        raw.push({ idx: idx, valid: false });
        return;
      }
      var chars = stripPunctuation(lines[idx]).split('');
      if (!chars.length) {
        missing = true; cutCount++;
        cutDetails.push('第' + (idx + 1) + '句缺韵脚');
        raw.push({ idx: idx, valid: false });
        return;
      }
      var last = chars[chars.length - 1];
      var info = Data.lookupChar(last);
      rhymeChars.push(last);
      // 未收录/多音未定的韵脚字跳过，不猜其平仄与韵部
      if (!info.已知) {
        unknownCount++;
        unknownDetails.push('第' + (idx + 1) + '句末字「' + last + '」未收录，押韵暂不判定');
        raw.push({ idx: idx, valid: false, ch: last, unknown: true });
        return;
      }
      var final = rhymeKeyOf(last);
      // 韵表查不到韵部：按拍板口径判未判定，绝不退回拼音韵母猜测
      if (!final) {
        unknownCount++;
        unknownDetails.push('第' + (idx + 1) + '句末字「' + last + '」不在当前韵谱字表中，押韵暂不判定');
        raw.push({ idx: idx, valid: false, ch: last, unknown: true });
        return;
      }
      finals.push(final);
      raw.push({ idx: idx, valid: true, ch: last, tone: info.平仄, final: final });
      if (info.平仄 !== '平') {
        badTone = true; cutCount++;
        cutDetails.push('第' + (idx + 1) + '句末字「' + last + '」用仄声，没押平声韵');
      }
    });

    // 串韵：以第一个可识别的平声韵脚为基准，其余韵部不同的每处记一次出韵
    var baseFinal = null;
    for (var i = 0; i < raw.length; i++) {
      if (raw[i].valid && raw[i].tone === '平' && raw[i].final) { baseFinal = raw[i].final; break; }
    }
    if (baseFinal) {
      raw.forEach(function (r) {
        if (r.valid && r.tone === '平' && r.final && r.final !== baseFinal) {
          cutCount++;
          cutDetails.push('第' + (r.idx + 1) + '句末字「' + r.ch + '」串韵（' + r.final + '，应' + baseFinal + '）');
        }
      });
    }

    var score;
    if (missing || badTone || !finals.length) score = 2;
    else if (finals.every(function (f) { return f === finals[0] && f !== ''; })) score = 10;
    else score = 5;

    return {
      score: score, finals: finals, rhymeChars: rhymeChars,
      missing: missing, badTone: badTone,
      cutCount: cutCount, cutDetails: cutDetails,
      unknownCount: unknownCount, unknownDetails: unknownDetails,
      raw: raw
    };
  }

  /* 从规则检测读取结构化违规处数（失对/失粘/孤平/三平调/对仗）。
   * 规则结论与平仄比对同源 Data.lookupChar()，手动读音覆盖同步生效。 */
  function collectRuleCounts(lines, pattern) {
    var empty = {
      dui: 0, nian: 0, guping: 0, sanping: 0,
      duizhangSevere: 0, duizhangMild: 0,
      sanyewei: 0, chongzi: 0, zhuangyun: 0, lianyun: 0, jiyun: 0,
      hezhangSuspect: 0, available: false
    };
    var Rules = global.RhythmRules;
    if (!pattern || !Rules || !Rules.detect) return empty;
    var detected = Rules.detect(lines, pattern);
    if (!detected || detected.structureError || !detected.checks) return empty;
    detected.checks.forEach(function (c) {
      if (!c.counts) return;
      if (c.key === 'niandui') {
        empty.dui = c.counts.dui || 0;
        empty.nian = c.counts.nian || 0;
      } else if (c.key === 'guping') {
        empty.guping = c.counts.total || 0;
      } else if (c.key === 'sanping') {
        empty.sanping = c.counts.total || 0;
      } else if (c.key === 'duizhang') {
        empty.duizhangSevere = c.counts.severe || 0;
        empty.duizhangMild = c.counts.mild || 0;
      } else if (c.key === 'sanyewei' || c.key === 'chongzi' ||
                 c.key === 'zhuangyun' || c.key === 'lianyun' || c.key === 'jiyun') {
        empty[c.key] = c.counts.total || 0;
      } else if (c.key === 'hezhang') {
        empty.hezhangSuspect = c.counts.suspect || 0;
      }
    });
    empty.available = true;
    return empty;
  }

  /* 维度内多项名义扣减 → 真实生效扣减（按数组顺序累加，超过维度 cap 即截断）。
   * 保证 Σout = min(Σnominal, cap) = cap - 维度剩余分，
   * 从而 Σ全部维度cardCuts ≡ 100 - total，杜绝「界面显示扣了但总分没扣」。 */
  function allocateCuts(items, cap) {
    var left = Math.max(0, cap), out = {};
    items.forEach(function (it) {
      var nominal = Math.max(0, it.nominal || 0);
      var v = Math.min(nominal, left);
      out[it.key] = v;
      left -= v;
    });
    return out;
  }

  /* 给定谱式的评分主体：不参与选谱，供 score() 与 selectPattern() 的择优试算共用。
   * 百分比扣减模型（基础分 50 平仄与格律 / 30 押韵 / 20 对仗），各维度扣完为止最低 0。 */
  function scoreWithPattern(lines, formId, pattern) {
    var track = Data.getTrack(formId);
    var annotated = annotateChars(lines, 0);
    var pz = evaluatePingze(lines, pattern);
    var rhyme = evaluateRhyme(lines, pattern);
    var counts = collectRuleCounts(lines, pattern);

    /* ---- 维度一：平仄与格律，基础 50 ---- */
    var pzCharCut = (pz.mismatch || 0) * 2;   // 每字平仄不合谱 -2
    var duiCut = counts.dui * 3;              // 失对每处 -3
    var nianCut = counts.nian * 3;            // 失粘每处 -3
    var guCut = counts.guping * 5;            // 孤平每处 -5
    var sanCut = counts.sanping * 5;          // 三平调每处 -5
    var sanyeCut = counts.sanyewei * 3;       // 三仄尾每句 -3
    var chongziCut = counts.chongzi * 2;      // 重字每处 -2（叠字不计）
    // 拗救成功不减格律完整度；拗而未救按用户拍板不引入判定，故无独立扣减项
    var pzCutTotal = pzCharCut + duiCut + nianCut + guCut + sanCut + sanyeCut + chongziCut;
    var pzFinal = Math.max(0, 50 - pzCutTotal);

    /* ---- 维度二：押韵，基础 30 ---- */
    var ymBaseCut = (rhyme.cutCount || 0) * 10; // 没押/仄声/串韵，每处 -10
    var zhuangyunCut = counts.zhuangyun * 3;    // 撞韵每处 -3
    var lianyunCut = counts.lianyun * 2;        // 连韵每处 -2
    var jiyunCut = counts.jiyun * 3;            // 挤韵每句 -3
    var ymPoeticCut = zhuangyunCut + lianyunCut + jiyunCut;
    var ymCutTotal = ymBaseCut + ymPoeticCut;
    var ymFinal = Math.max(0, 30 - ymCutTotal);

    /* ---- 维度三：对仗，基础 20 ---- */
    var dzCutTotal = 0, dzLabel = '对仗不工';
    if (track === 'lvshi') {
      dzCutTotal = counts.duizhangSevere * 10 + counts.duizhangMild * 8;
    } else {
      dzLabel = '对仗无要求'; // 绝句不要求对仗，直接满 20
    }
    var dzFinal = Math.max(0, 20 - dzCutTotal);

    var total = pzFinal + ymFinal + dzFinal;
    if (total > 100) total = 100;
    if (total < 0) total = 0;

    /* 真实生效扣减：名义扣减被维度 base 封顶后，超出部分不作用到总分。
     * cardCuts 按规则卡片 key 分配各维度的实际扣减，供 UI 逐卡展示；
     * ΣcardCuts 恒等于 100-total，保证「明细之和 = 总分扣减」。 */
    var effPz = 50 - pzFinal, effYm = 30 - ymFinal, effDz = 20 - dzFinal;
    var cardCuts = {};
    var pzAlloc = allocateCuts([
      { key: 'pingze', nominal: pzCharCut },
      { key: 'niandui', nominal: duiCut + nianCut },
      { key: 'guping', nominal: guCut },
      { key: 'sanping', nominal: sanCut },
      { key: 'sanyewei', nominal: sanyeCut },
      { key: 'chongzi', nominal: chongziCut }
    ], effPz);
    var ymAlloc = allocateCuts([
      { key: 'rhyme', nominal: ymBaseCut },
      { key: 'zhuangyun', nominal: zhuangyunCut },
      { key: 'lianyun', nominal: lianyunCut },
      { key: 'jiyun', nominal: jiyunCut },
      { key: 'hezhang', nominal: 0 }
    ], effYm);
    Object.keys(pzAlloc).forEach(function (k) { cardCuts[k] = pzAlloc[k]; });
    Object.keys(ymAlloc).forEach(function (k) { cardCuts[k] = (cardCuts[k] || 0) + ymAlloc[k]; });
    cardCuts.duizhang = effDz;
    cardCuts.aojiu = 0;
    // 兜底：任何未列出的规则卡 key 都为 0，避免 undefined 参与求和
    ['pingze', 'rhyme', 'niandui', 'guping', 'sanping', 'aojiu', 'duizhang',
     'sanyewei', 'chongzi', 'zhuangyun', 'lianyun', 'jiyun', 'hezhang'].forEach(function (k) {
      if (cardCuts[k] == null) cardCuts[k] = 0;
    });

    var tpl = Data.TEXT_TEMPLATES.summary;
    var summary = tpl
      .replace('{total}', String(total))
      .replace('{pzCut}', String(effPz))
      .replace('{ymCut}', String(effYm))
      .replace('{dzLabel}', dzLabel)
      .replace('{dzCut}', String(effDz));

    var deductions = {
      pingze: {
        base: 50, cut: pzCutTotal, score: pzFinal,
        details: [
          { label: '平仄不合谱', count: pz.mismatch || 0, unit: 2, cut: pzCharCut },
          { label: '失对', count: counts.dui, unit: 3, cut: duiCut },
          { label: '失粘', count: counts.nian, unit: 3, cut: nianCut },
          { label: '孤平', count: counts.guping, unit: 5, cut: guCut },
          { label: '三平调', count: counts.sanping, unit: 5, cut: sanCut },
          { label: '三仄尾', count: counts.sanyewei, unit: 3, cut: sanyeCut },
          { label: '重字', count: counts.chongzi, unit: 2, cut: chongziCut },
          { label: '一三五不论（已放宽，不减格律完整度）', count: (pz.relaxed || []).length, unit: 0, cut: 0 }
        ]
      },
      rhyme: {
        base: 30, cut: ymCutTotal, score: ymFinal,
        count: rhyme.cutCount || 0, unit: 10, details: (rhyme.cutDetails || []).slice(),
        poetic: {
          cut: ymPoeticCut,
          zhuangyun: { count: counts.zhuangyun, unit: 3, cut: zhuangyunCut },
          lianyun: { count: counts.lianyun, unit: 2, cut: lianyunCut },
          jiyun: { count: counts.jiyun, unit: 3, cut: jiyunCut },
          hezhang: { suspect: counts.hezhangSuspect, unit: 0, cut: 0 }
        }
      },
      duizhang: {
        base: 20, cut: dzCutTotal, score: dzFinal,
        severe: counts.duizhangSevere, mild: counts.duizhangMild,
        required: track === 'lvshi'
      }
    };
    if (zhuangyunCut) deductions.rhyme.details.push('撞韵 ' + counts.zhuangyun + ' 处，每处 -3，共 -' + zhuangyunCut);
    if (lianyunCut) deductions.rhyme.details.push('连韵 ' + counts.lianyun + ' 处，每处 -2，共 -' + lianyunCut);
    if (jiyunCut) deductions.rhyme.details.push('挤韵 ' + counts.jiyun + ' 句，每句 -3，共 -' + jiyunCut);

    return {
      formId: formId,
      formName: pattern.name,
      patternId: pattern.id,
      patternName: pattern.variantName || pattern.note,
      patternNote: pattern.note,
      patternSelection: {
        source: 'fixed',
        reason: '',
        confidence: 1
      },
      track: track,
      lines: lines.slice(),
      annotated: annotated,
      scores: { A1: pzFinal, A2: ymFinal, A3: dzFinal,
                pingze: pzFinal, rhyme: ymFinal, duizhang: dzFinal },
      deductions: deductions,
      cardCuts: cardCuts,
      total: total,
      summary: summary,
      pingze: pz,
      rhyme: rhyme,
      _status: 'ok'
    };
  }

  /* 评分入口：未指定谱式时由 selectPattern() 四谱择优；指定时尊重手动谱。 */
  function score(lines, formId, options) {
    var opts = options || {};
    var allowed = opts.allowedForms || null;
    var effectiveForm = resolveFormId(formId, lines, allowed);
    if (!effectiveForm) {
      // 调用方一般已用 validateStructure 拦截；这里兜底，避免自动识别失败时崩溃
      return { _status: 'error', total: 0,
               lines: (lines || []).slice(), formId: '', autoForm: true,
               patternSelection: { source: 'none', reason: '未能识别诗体' } };
    }
    var chosen = selectPattern(lines, effectiveForm, opts.patternId, allowed);
    var pattern = chosen.pattern || Data.getPattern(effectiveForm);
    var scored = scoreWithPattern(lines, effectiveForm, pattern);
    scored.autoForm = (formId === AUTO_FORM_VALUE);
    scored.patternSelection = {
      source: chosen.source,
      reason: chosen.reason,
      confidence: chosen.confidence,
      trials: chosen.trials
    };
    return scored;
  }

  /* 结构校验：诗体（句数 / 每句字数）与实际输入是否匹配。
   * 评分入口先调用它；不匹配则拦截，不做平仄比对与打分。
   * 返回 { ok, formName, expectedLines, expectedChars, actualLines, actualCharCounts, message } */
  function validateStructure(lines, formId, allowed) {
    if (formId === AUTO_FORM_VALUE) {
      var detected = detectForm(lines, allowed);
      if (!detected) {
        var autoCounts = lines.map(function (l) { return stripPunctuation(l).length; });
        return {
          ok: false,
          message: '【格式错误】未能自动识别诗体：检测到 ' + lines.length + ' 句，每句 ' +
            autoCounts.join('/') + ' 字。近体诗需 4 句或 8 句，且每句同为五言或七言；' +
            '您也可以在上方手动指定诗体。',
          formName: '', expectedLines: 0, expectedChars: 0,
          actualLines: lines.length, actualCharCounts: autoCounts,
          auto: true, detectedForm: ''
        };
      }
      var autoResult = validateStructure(lines, detected, allowed);
      autoResult.auto = true;
      autoResult.detectedForm = detected;
      return autoResult;
    }
    var pattern = Data.getPattern(formId);
    var actualLines = lines.length;
    var counts = lines.map(function (l) { return stripPunctuation(l).length; });
    var base = {
      formName: pattern ? pattern.name : '',
      expectedLines: pattern ? pattern.lineCount : 0,
      expectedChars: pattern ? pattern.charCount : 0,
      actualLines: actualLines,
      actualCharCounts: counts
    };
    if (!pattern) return Object.assign({ ok: true }, base);

    var lineErr = actualLines !== pattern.lineCount;
    var charErr = counts.some(function (c) { return c !== pattern.charCount; });
    if (!lineErr && !charErr) return Object.assign({ ok: true }, base);

    var yanOf = function (n) { return n === 5 ? '五言' : n === 7 ? '七言' : (n + '字'); };
    var parts = [];
    if (charErr) {
      var got = counts[0];
      parts.push('检测到输入了' + yanOf(got) + '诗句（每句' + got + '字，应为' + pattern.charCount + '字）');
    }
    if (lineErr) {
      parts.push('检测到输入了' + actualLines + '句（应为' + pattern.lineCount + '句）');
    }
    var message = '【格式错误】您选择了' + pattern.name + '，但' + parts.join('，并') +
      '。请检查诗体选择或诗句字数。';
    return Object.assign({ ok: false, message: message }, base);
  }

  /* 兜底识别正文首行的诗题：只有「剥离首行后正文完全合规」才认定是标题。
   * 强信号：带书名号 / 首行字数与所选诗体每句字数不同；否则不猜，交给结构校验报错。
   * 返回 { title, bodyText, stripped, reason }，不修改原文。 */
  function extractTitleFromText(rawText, formId, allowed) {
    var text = String(rawText || '');
    if (formId === AUTO_FORM_VALUE) {
      // 自动模式下逐诗体试算，只有唯一一种剥离后完全合规才认作标题
      var specs = (allowed && allowed.length) ? FORM_SPECS.filter(function (s) {
        return allowed.indexOf(s.id) >= 0;
      }) : FORM_SPECS;
      var hits = specs.map(function (spec) {
        return { id: spec.id, result: extractTitleFromText(rawText, spec.id, allowed) };
      }).filter(function (x) { return x.result.stripped; });
      if (hits.length !== 1) {
        return { title: '', bodyText: text, stripped: false,
                 reason: hits.length > 1 ? 'auto-ambiguous' : 'auto-no-match' };
      }
      hits[0].result.detectedForm = hits[0].id;
      return hits[0].result;
    }
    var none = { title: '', bodyText: text, stripped: false, reason: '' };
    var pattern = Data.getPattern(formId);
    if (!pattern) {
      none.reason = 'unknown-form';
      return none;
    }

    var rows = text.split(/\r?\n/);
    if (rows.length < 2) {
      none.reason = 'single-line';
      return none;
    }
    var first = rows[0].trim();
    if (!first || SENTENCE_BREAK.test(first)) {
      none.reason = 'not-title-like';
      return none;
    }

    var bracketed = /[《》【】]/.test(first);
    var clean = stripPunctuation(first);
    if (clean.length < 2 || clean.length > 6) {
      none.reason = 'length';
      return none;
    }
    // 裸首行只有明显短于正文才像标题；等长或更长更可能是真实诗句/多打字，交给结构校验
    if (!bracketed && clean.length >= pattern.charCount) {
      none.reason = 'ambiguous-length';
      return none;
    }

    var title = clean.replace(/^[《》【】「」『』“”"']+|[《》【】「」『』“”"']+$/g, '').trim();
    if (!title) {
      none.reason = 'empty-title';
      return none;
    }

    var bodyText = rows.slice(1).join('\n');
    var bodyLines = splitLines(bodyText);
    if (!bodyLines.length || !validateStructure(bodyLines, formId).ok) {
      none.reason = 'body-invalid';
      return none;
    }
    return { title: title, bodyText: bodyText, stripped: true, reason: 'verified' };
  }

  /* 疑似诗题与首句连写（如「静夜思床前明月光」）：绝不自动拆字，只给引导文案。
   * 触发条件收紧为：句数已对、除首句外字数全对、首句恰好多出 2~6 字。 */
  function titleConcatHint(rawText, formId, allowed) {
    if (formId === AUTO_FORM_VALUE) {
      var specs = (allowed && allowed.length) ? FORM_SPECS.filter(function (s) {
        return allowed.indexOf(s.id) >= 0;
      }) : FORM_SPECS;
      var hints = specs.map(function (spec) {
        return titleConcatHint(rawText, spec.id, allowed);
      }).filter(function (s) { return !!s; });
      return hints.length === 1 ? hints[0] : '';
    }
    var pattern = Data.getPattern(formId);
    if (!pattern) return '';
    var lines = splitLines(rawText);
    if (lines.length !== pattern.lineCount) return '';
    var extra = stripPunctuation(lines[0]).length - pattern.charCount;
    if (extra < 2 || extra > 6) return '';
    for (var i = 1; i < lines.length; i += 1) {
      if (stripPunctuation(lines[i]).length !== pattern.charCount) return '';
    }
    return '疑似诗题与首句连写：系统不会自动拆分，请把诗题填入上方「诗题（选填）」输入框。';
  }

  /* 仲裁钩子：第一版直通（仅按完整度区间定级），保留完整接口供后续补一票否决/诗魂认证。
   * 参数 result 为 score() 的输出；返回值含仲裁标记。 */
  function arbitrate(result) {
    var r = result || {};
    return Object.assign({}, r, {
      veto: false,          // 一票否决：第一版不启用
      certification: false, // 诗魂认证：第一版不启用
      arbitrated: false,    // 是否已执行完整仲裁
      _arbitrationNote: '第一版直通：仅按完整度区间定级，未启用一票否决与诗魂认证。'
    });
  }

  /* ============================ 词轨（Ci Track）============================
   * 与诗轨是两套模型：诗轨按「等长句 + 四种正格」比对，词轨按「词谱连续字位流」比对。
   * 数据源三份独立字典：CiTunesData(谱) / CiPolyphoneData(平仄+词林韵) / CiLeadingData(领字)。
   * 平仄：多音字只要存在一个读音满足即通过（词轨拍板口径）。
   * 领字：high 跳过平仄连读；medium 只放宽为「中」+ 提示，不跳过节奏。
   * 押韵：词林十九部，按阕 / 换韵分段，基准韵部取段内首个可识别韵脚。
   * 产出的 result 与诗轨同构（lines/annotated/pingze/rhyme/deductions/total），
   * 使现有渲染层零改动即可复用；词轨专属信息放在 result.ci 中。
   * ======================================================================== */
  var CI_BREAK = { '句': 1, '韵': 1, '读': 1, '叶': 1, '换': 1, '叠': 1, '重': 1 };
  var CI_RHYME_MARK = { '韵': 1, '叶': 1, '换': 1 };
  var CI_TONE = { '平': 1, '仄': 1, '中': 1 };
  var CI_FORM_PREFIX = 'ci:';

  function ciModules() {
    return {
      tunes: global.CiTunesData || null,
      poly: global.CiPolyphoneData || null,
      leading: global.CiLeadingData || null
    };
  }

  /* t 串 → 纯字位数组。字位字符固定为 平/仄/中，后可接 /<单字符> 节奏标记与 ^ 阕界。
   * 逐字符扫描，/X 整体吞掉；/平、/仄 这类噪音标记不会被误读成新字位。 */
  function tokenizeCiTune(t) {
    var slots = [], s = String(t || ''), i = 0;
    while (i < s.length) {
      var tone = s.charAt(i);
      if (!CI_TONE[tone]) { i++; continue; }
      i++;
      var rhythm = '';
      if (s.charAt(i) === '/') { rhythm = s.charAt(i + 1) || ''; i += 2; }
      var shift = false;
      if (s.charAt(i) === '^') { shift = true; i++; }
      slots.push({ tone: tone, rhythm: rhythm, shift: !!shift });
    }
    return slots;
  }

  /* 词牌名解析：正名直取，别名走 aliases 索引（调笑令→古调笑 等） */
  function resolveCiName(q) {
    var D = ciModules().tunes;
    if (!D) return '';
    var name = String(q || '').trim();
    if (!name) return '';
    if (D.tunes[name]) return name;
    if (D.aliases && D.aliases[name]) return D.aliases[name];
    return '';
  }

  /* 取词牌全部格式（每个格式带解析后的字位流） */
  function ciGetFormats(name) {
    var D = ciModules().tunes;
    var real = resolveCiName(name);
    if (!real || !D) return [];
    return (D.tunes[real] || []).map(function (f, idx) {
      return {
        idx: idx, name: real, author: f.a || '', sketch: f.s || '',
        slots: tokenizeCiTune(f.t)
      };
    });
  }

  /* 输入切句：按词谱节奏标记把连续字流切成「句」，并记录每字位所属的句/列，
   * 供渲染层逐字展示与违规文案定位。 */
  function ciBuildLines(chars, format) {
    var lines = [], lineMap = [], buf = '', col = 0, lineIdx = 0;
    format.slots.forEach(function (slot, pos) {
      var ch = chars[pos];
      if (ch == null) return;
      buf += ch;
      lineMap.push({ line: lineIdx, col: col });
      col++;
      if (CI_BREAK[slot.rhythm] || slot.shift) {
        lines.push(buf); buf = ''; col = 0; lineIdx++;
      }
    });
    if (buf) lines.push(buf);
    return { lines: lines, lineMap: lineMap };
  }

  function ciValidateStructure(chars, format) {
    var got = chars.length, want = format.slots.length;
    if (got === want) return { ok: true, actual: got, expected: want };
    return {
      ok: false, actual: got, expected: want,
      message: '【格式错误】词牌「' + format.name + '」' + (format.sketch || '') +
        '，全篇应为 ' + want + ' 字，当前输入 ' + got + ' 字。请检查字数（标点不计入）。',
      formName: format.name, expectedLines: 1, expectedChars: want,
      actualLines: 1, actualCharCounts: [got]
    };
  }

  /* 词轨平仄：多音字任读音满足即通过；「中」宽容位不比对；
   * 领字 high 跳过、medium 放宽为中并记提示。 */
  function ciEvaluatePingze(chars, format, lineMap) {
    var M = ciModules(), Poly = M.poly, Lead = M.leading;
    var leading = Lead ? Lead.lookup(format.name, format.author, format.idx) : [];
    var details = [], relaxed = [], tips = [];
    var compared = 0, unknown = 0, mismatch = 0, skippedHigh = 0, relaxedMedium = 0;
    var tipSeen = {};

    function pushTip(entry, ch) {
      // 用用户实际字位替代源词作例字，避免提示里的字与正文对不上
      var p = Lead.policyOf(entry) || {};
      var label = p.label || '领字';
      var text = entry.c === 'high'
        ? label + '：「' + (ch || entry.w || '') + '」处连读，平仄不计' +
          (entry.src ? '（' + entry.src + '）' : '')
        : label + '：「' + (ch || entry.w || '') + '」处平仄按「中」宽容处理' +
          (entry.note ? '（' + entry.note + '）' : '');
      if (text && !tipSeen[text]) { tipSeen[text] = 1; tips.push(text); }
    }
    function locate(pos) {
      var m = lineMap[pos] || { line: 0, col: pos };
      return '第' + (m.line + 1) + '句第' + (m.col + 1) + '字';
    }
    function leadingAt(pos) {
      for (var k = 0; k < leading.length; k++) {
        if (Lead.covers(leading[k], pos)) return leading[k];
      }
      return null;
    }

    format.slots.forEach(function (slot, pos) {
      var ch = chars[pos];
      if (ch == null) return;
      var le = leadingAt(pos);
      var policy = le ? (Lead.policyOf(le) || {}) : null;
      if (le && policy.skipPingze) {
        if (pos === le.i) { skippedHigh++; pushTip(le, ch); }
        return;
      }
      if (slot.tone === '中' || (le && policy.relaxToZhong)) {
        if (le && policy.relaxToZhong) {
          if (pos === le.i) {
            relaxedMedium++; pushTip(le, ch);
            relaxed.push(locate(pos) + '「' + ch + '」疑似领字，平仄按「中」宽容处理');
          }
        }
        return;
      }
      if (!Poly || !Poly.has(ch)) { unknown++; return; }
      compared++;
      if (!Poly.satisfies(ch, slot.tone, null)) {
        mismatch++;
        details.push(locate(pos) + '「' + ch + '」' +
          (Poly.toneOptions(ch).join('') || '未定') + '（应' + slot.tone + '）');
      }
    });

    var score = !compared ? 2 : (mismatch === 0 ? 12 : (mismatch === 1 ? 10 : (mismatch <= 3 ? 6 : 2)));
    return {
      score: score, mismatch: mismatch, compared: compared, unknown: unknown,
      details: details, relaxed: relaxed, relaxedPositions: [], tips: tips,
      leadingTotal: leading.length, skippedHigh: skippedHigh, relaxedMedium: relaxedMedium
    };
  }

  /* 词轨押韵分段：显式 /换 一定切段；^ 阕界只在「声调换韵」（平↔仄）时切段。
   * 卜算子同仄韵跨阕不应切；清平乐前仄后平、西江月平转叶则必须切。
   * 段内按词林十九部严格比对；查无读音记未判定不减格律完整度，多音字优先取契合基准部的读音。 */
  function ciEvaluateRhyme(chars, format, lineMap) {
    var Poly = ciModules().poly, slots = format.slots;
    var groups = [], cur = null, pendingShift = false;
    function locate(pos) {
      var m = lineMap[pos] || { line: 0, col: pos };
      return '第' + (m.line + 1) + '句';
    }
    slots.forEach(function (slot, pos) {
      if (!CI_RHYME_MARK[slot.rhythm]) {
        if (slot.shift) pendingShift = true;
        return;
      }
      // 显式 /换 切段；任何位置（含阕内）声调由平转仄或由仄转平都视作换韵。
      // 菩萨蛮前阕「两仄韵 + 两平韵」全阕无阕界、无 /换，必须靠声调切换切段，
      // 否则平韵字被并入仄韵段判成串韵（曾误扣 40%）。同声调跨阕仍合并（卜算子/雨霖铃）。
      var reset = slot.rhythm === '换' ||
        (cur && cur.tone && slot.tone !== '中' && slot.tone !== cur.tone);
      if (reset) cur = null;
      pendingShift = false;
      var ch = chars[pos];
      if (ch == null) return;
      if (!cur) { cur = { base: null, tone: null, items: [] }; groups.push(cur); }
      if (cur.tone == null && slot.tone !== '中') cur.tone = slot.tone;
      var readings = Poly ? Poly.readings(ch) : [];
      var cands = readings.filter(function (r) { return slot.tone === '中' || r.tone === slot.tone; });
      var picked = null;
      if (cur.base != null) {
        for (var k = 0; k < cands.length; k++) {
          if (cands[k].rhyme === cur.base) { picked = cands[k]; break; }
        }
      }
      if (!picked) picked = cands[0] || null;
      var no = picked ? picked.rhyme : null;
      // 基准必须在逐字收集时就定下，否则多音字「契合基准」的择优永远拿不到 base。
      if (cur.base == null && no != null) cur.base = no;
      cur.items.push({ pos: pos, ch: ch, no: no, tone: slot.tone, name: Poly ? Poly.rhymeNameOf(no) : '' });
      if (slot.shift) pendingShift = true;
    });

    var cutCount = 0, cutDetails = [], unknownCount = 0, unknownDetails = [], rhymeChars = [];
    groups.forEach(function (g) {
      g.items.forEach(function (it) {
        rhymeChars.push(it.ch);
        if (!it.no) {
          unknownCount++;
          unknownDetails.push(locate(it.pos) + '末字「' + it.ch + '」不在词林韵字表中，押韵暂不判定');
          return;
        }
        if (g.base == null) { g.base = it.no; return; }
        if (it.no !== g.base) {
          cutCount++;
          cutDetails.push(locate(it.pos) + '末字「' + it.ch + '」串韵（' + it.name +
            '，应' + (Poly ? Poly.rhymeNameOf(g.base) : '同部') + '）');
        }
      });
    });
    var score = (!rhymeChars.length || cutCount) ? 2 : (unknownCount ? 8 : 10);
    return {
      score: score, rhymeChars: rhymeChars, cutCount: cutCount, cutDetails: cutDetails,
      unknownCount: unknownCount, unknownDetails: unknownDetails,
      groupCount: groups.length, groups: groups.map(function (g) { return { base: g.base, count: g.items.length }; })
    };
  }

  /* 逐字标注：与诗轨同构；拼音仅展示，平仄取词轨字典（多读音标「多」） */
  function ciAnnotate(chars) {
    var Poly = ciModules().poly, out = [];
    chars.forEach(function (ch, i) {
      var opts = Poly ? Poly.toneOptions(ch) : [];
      var rs = Poly ? Poly.readings(ch) : [];
      out.push({
        字: ch,
        拼音: rs.length ? rs[0].pinyin : '',
        平仄: opts.length === 1 ? opts[0] : (opts.length > 1 ? '多音' : ''),
        序号: i + 1,
        读音数: opts.length
      });
    });
    return out;
  }

  /* 词轨完整度计算主体：沿用诗轨 50/30/20 三维框架，词体不要求对仗（第三维满 20%） */
  function ciScoreWithPattern(chars, format) {
    var built = ciBuildLines(chars, format);
    var pz = ciEvaluatePingze(chars, format, built.lineMap);
    var rhyme = ciEvaluateRhyme(chars, format, built.lineMap);
    var pzCut = (pz.mismatch || 0) * 2;
    var ymCut = (rhyme.cutCount || 0) * 10;
    var pzFinal = Math.max(0, 50 - pzCut);
    var ymFinal = Math.max(0, 30 - ymCut);
    var dzFinal = 20;
    var total = Math.max(0, Math.min(100, pzFinal + ymFinal + dzFinal));
    // 真实生效扣减（封顶后），ΣcardCuts ≡ 100-total
    var effPz = 50 - pzFinal, effYm = 30 - ymFinal;
    var ciCardCuts = { 'ci-pingze': effPz, 'ci-leading': 0, 'ci-rhyme': effYm, 'ci-duizhang': 0 };
    var summary = '格律完整度：' + total + '%。完整度扣减明细：平仄违规减' + effPz +
      '%，押韵出韵减' + effYm + '%，词体不要求对仗。';
    var tpl = Data.TEXT_TEMPLATES.summary;
    var full = tpl ? tpl.replace('{total}', String(total)).replace('{pzCut}', String(pzCut))
      .replace('{ymCut}', String(ymCut)).replace('{dzLabel}', '词体无对仗要求').replace('{dzCut}', '0') : summary;
    return {
      formId: CI_FORM_PREFIX + format.name,
      formName: format.name,
      patternId: format.name + '#' + format.idx,
      patternName: format.sketch || ('第' + (format.idx + 1) + '体'),
      patternNote: format.author ? ('例词：' + format.author) : '',
      patternSelection: { source: 'fixed', reason: '', confidence: 1 },
      track: 'ci',
      lines: built.lines,
      annotated: ciAnnotate(chars),
      scores: { A1: pzFinal, A2: ymFinal, A3: dzFinal,
                pingze: pzFinal, rhyme: ymFinal, duizhang: dzFinal },
      deductions: {
        pingze: { base: 50, cut: pzCut, score: pzFinal,
          details: [
            { label: '平仄不合谱', count: pz.mismatch, unit: 2, cut: pzCut },
            { label: '领字（已放宽，不减格律完整度）', count: pz.leadingTotal, unit: 0, cut: 0 }
          ] },
        rhyme: { base: 30, cut: ymCut, score: ymFinal,
          count: rhyme.cutCount, unit: 10, details: (rhyme.cutDetails || []).slice() },
        duizhang: { base: 20, cut: 0, score: dzFinal, severe: 0, mild: 0, required: false }
      },
      cardCuts: ciCardCuts,
      total: total,
      summary: full,
      pingze: pz,
      rhyme: rhyme,
      ci: {
        name: format.name, author: format.author, sketch: format.sketch,
        formatIndex: format.idx, charCount: format.slots.length,
        rhymeSystem: '词林正韵（十九部）',
        leadingTips: pz.tips, leadingTotal: pz.leadingTotal,
        skippedHigh: pz.skippedHigh, relaxedMedium: pz.relaxedMedium
      },
      _status: 'ok'
    };
  }

  /* 词轨自动选谱：该词牌所有格式逐一评分，取完整度最高者；同分取原顺序靠前者 */
  function ciSelectPattern(chars, name, manualIdx, candidateFormats) {
    var formats = candidateFormats && candidateFormats.length ? candidateFormats : ciGetFormats(name);
    if (!formats.length) {
      return { format: null, patternId: '', source: 'none', reason: '未找到词牌「' + name + '」', confidence: 0 };
    }
    if (manualIdx != null && manualIdx !== '' && manualIdx !== AUTO_VALUE) {
      var mi = parseInt(manualIdx, 10);
      if (!isNaN(mi) && formats[mi]) {
        return { format: formats[mi], patternId: formats[mi].name + '#' + mi,
                 source: 'manual', reason: '用户手动指定第' + (mi + 1) + '体', confidence: 1 };
      }
    }
    var trials = formats.map(function (f) {
      var r = ciScoreWithPattern(chars, f);
      return { format: f, patternId: r.patternId, total: r.total };
    });
    trials.sort(function (a, b) {
      if (b.total !== a.total) return b.total - a.total;
      return a.format.idx - b.format.idx;
    });
    var best = trials[0];
    return {
      format: best.format, patternId: best.patternId, source: 'auto',
      reason: '按' + trials.length + '体格律试算择优（' + best.total + '%）',
      confidence: best.total / 100,
      trials: trials.map(function (t) { return { patternId: t.patternId, total: t.total }; })
    };
  }

  /* 词轨评分入口：name 支持正名与别名；options.patternId 为格式索引（'0'/'1'/…） */
  function ciScore(text, name, options) {
    var opts = options || {};
    var chars = stripPunctuation(String(text || '')).split('').filter(function (c) { return !!c; });
    if (!chars.length) return { _status: 'error', total: 0, lines: [],
      patternSelection: { source: 'none', reason: '请先输入词句' } };
    var real = resolveCiName(name);
    if (!real) return { _status: 'error', total: 0, lines: chars,
      patternSelection: { source: 'none', reason: '未找到词牌「' + String(name || '') + '」' } };
    // 结构校验：先按字数筛出可行格式；无一匹配则拦截，不进入平仄比对与打分
    var allFormats = ciGetFormats(real);
    var fit = allFormats.filter(function (f) { return f.slots.length === chars.length; });
    if (!fit.length) {
      var wants = [];
      allFormats.forEach(function (f) { if (wants.indexOf(f.slots.length) < 0) wants.push(f.slots.length); });
      return {
        _status: 'error', total: 0, lines: chars,
        structureError: true, ciName: real,
        message: '【格式错误】词牌「' + real + '」全篇应为 ' + wants.join('/') +
          ' 字，当前输入 ' + chars.length + ' 字。请检查字数（标点不计入）。',
        patternSelection: { source: 'none', reason: '字数与所选词牌任一格式均不匹配' }
      };
    }
    var chosen = ciSelectPattern(chars, real, opts.patternId, fit);
    if (!chosen.format) return { _status: 'error', total: 0, lines: [], patternSelection: chosen };
    var scored = ciScoreWithPattern(chars, chosen.format);
    scored.patternSelection = {
      source: chosen.source, reason: chosen.reason,
      confidence: chosen.confidence, trials: chosen.trials
    };
    return scored;
  }

  function ciIsFormId(formId) {
    return String(formId || '').indexOf(CI_FORM_PREFIX) === 0;
  }
  function ciNameFromFormId(formId) {
    return String(formId || '').slice(CI_FORM_PREFIX.length);
  }

  /* ============================================================================
   * 古体诗轨（宽松口径）——独立代码路径，诗轨/词轨函数完全未动
   * 口径（用户拍板）：只查 ①押韵（含换韵，邻韵通押按韵系）②齐言字数 ③通用诗病（重字/合掌）。
   * 明确不查：粘对、孤平、三平三仄、对仗。故三维评分改为：
   *   维度一 押韵 50 / 维度二 字数结构 20 / 维度三 诗病 30。
   * 换韵常识逻辑：偶句押韵；段落起句可换韵（以首个可识别韵脚定基准，同韵系通押，
   *   段内换系记一次换韵不减格律完整度；同一段内非偶句位置出现异系韵脚才算串韵）。
   * ========================================================================== */

  var GU_FORM_PREFIX = 'guti-';
  var GU_TYPE_NAME = { 'guti-wu': '五古', 'guti-qi': '七古', 'guti-za': '杂言' };
  var GU_EXPECT = { 'guti-wu': 5, 'guti-qi': 7 }; // 杂言不校验齐言字数

  function guIsFormId(formId) { return String(formId || '').indexOf(GU_FORM_PREFIX) === 0; }

  /* 古体自动识别：全篇齐言五字→五古，齐言七字→七古，其余→杂言。
   * allowed 与近体一致：只在该维度用户允许的古体类型里选，避免覆盖显式选择。 */
  function guDetectForm(lines, allowed) {
    if (!lines || !lines.length) return null;
    var counts = lines.map(function (l) { return stripPunctuation(l).length; });
    if (counts.some(function (c) { return c < 1; })) return null;
    var allFive = counts.every(function (c) { return c === 5; });
    var allSeven = counts.every(function (c) { return c === 7; });
    var may = function (id) { return !allowed || !allowed.length || allowed.indexOf(id) >= 0; };
    if (allFive && may('guti-wu')) return 'guti-wu';
    if (allSeven && may('guti-qi')) return 'guti-qi';
    if (may('guti-za')) return 'guti-za';
    return null;
  }

  function guResolveFormId(formId, lines, allowed) {
    return formId === AUTO_FORM_VALUE ? (guDetectForm(lines, allowed) || '') : formId;
  }

  /* 韵归一：严格跟随用户当前选择的韵谱，绝不再借平水覆盖新韵。
   * 平水模式：用平水韵部查韵系，同系邻韵通押（12-04 拍板口径仅在此模式生效）。
   * 新韵模式：严格走官方十四部查表，查无字返回空 → 未判定、不减格律完整度，不用拼音近似。 */
  function guFinalKey(ch, rhymeSystem) {
    var sys = rhymeSystem || (Data && Data.getRhymeSystem ? Data.getRhymeSystem() : 'xinyun');
    if (sys === 'pingshui') {
      var F = global.PingshuiFamily;
      var ps = Data.lookupChar(ch, 'pingshui');
      var psRhyme = ps && ps.韵部;
      if (psRhyme && F && typeof F.of === 'function') {
        var fam = F.of(psRhyme);
        if (fam) return fam;
        return psRhyme;
      }
      return psRhyme || rhymeKeyOf(ch);
    }
    return (Data && Data.getFinalOf) ? Data.getFinalOf(ch, 'xinyun') : rhymeKeyOf(ch);
  }

  /* 齐言字数校验：五古/七古要求每句字数一致且等于期望；杂言不校验。
   * 自动模式先按 guDetectForm 定体，再走同样的齐言校验，并回传 detectedForm。 */
  function guValidateStructure(lines, formId, allowed) {
    var isAuto = formId === AUTO_FORM_VALUE;
    var effective = isAuto ? guResolveFormId(formId, lines, allowed) : formId;
    var counts = lines.map(function (l) { return stripPunctuation(l).length; });
    function finish(r) {
      if (isAuto) { r.auto = true; r.detectedForm = effective || ''; }
      return r;
    }
    if (!effective) {
      return finish({
        ok: false,
        message: '【格式错误】未能自动识别古体诗类型：检测到 ' + lines.length + ' 句，每句 ' +
          counts.join('/') + ' 字。古体可选五古（齐言五字）/七古（齐言七字）/杂言；' +
          '也可在上方手动指定。',
        charCounts: counts
      });
    }
    var expect = GU_EXPECT[effective] || 0;
    if (!expect) {
      // 杂言：只要求非空、每句至少 1 字
      if (counts.some(function (c) { return c < 1; })) {
        return finish({ ok: false, message: '【格式错误】杂言古体每句须至少 1 字。', charCounts: counts });
      }
      return finish({ ok: true, message: '', charCounts: counts });
    }
    var bad = counts.filter(function (c) { return c !== expect; });
    if (bad.length) {
      return finish({
        ok: false,
        message: '【格式错误】' + (GU_TYPE_NAME[effective] || '古体') + '每句应为 ' + expect +
          ' 字，当前各句字数：' + counts.join('/') + '。古体诗要求齐言（杂言请选「杂言」）。',
        charCounts: counts
      });
    }
    return finish({ ok: true, message: '', charCounts: counts });
  }

  /* 古体押韵判定（宽松口径）：偶句押韵 + 换韵须成段 + 同韵系通押。
   * 1) 韵脚位只取偶句；奇句不强制入韵，也不计入「押韵未判定」。
   * 2) 换韵合法，但须成段：按韵键累计韵脚数，只出现一次的韵键记「孤韵」。
   * 3) 孤韵 1 处（一次起韵/换韵）不减；2 处起每处 -10%；每个韵脚各押一韵判「未成韵」，押韵不计分。
   * 4) 未收字/韵表查无：未判定、不减格律完整度。仄声韵合法，tone 仅展示不判合规。 */
  function guEvaluateRhyme(lines, rhymeSystem) {
    var groups = [], raw = [], unknownCount = 0, whiteFootUnknown = 0;
    var cutCount = 0, cutDetails = [], switchCount = 0;
    var rhymeChars = [], keyStat = {}, keyFirstIdx = {}, keyOrder = [];
    var group = null;
    lines.forEach(function (line, idx) {
      var chars = stripPunctuation(line).split('');
      if (!chars.length) return;
      var isEven = (idx % 2 === 1); // 偶句（0 基奇数）为常规韵脚位
      var last = chars[chars.length - 1];
      var info = Data.lookupChar(last, rhymeSystem); // 与 guFinalKey 同韵谱，避免平水/新韵错位
      var key = guFinalKey(last, rhymeSystem);
      var entry = { idx: idx, ch: last, even: isEven, valid: false };
      if (!info || !info.已知 || !key) {
        if (isEven) unknownCount++;
        else whiteFootUnknown++; // 奇句非韵脚位：只留记录，不算「押韵未判定」
        raw.push(entry);
        return; // 未判定不减格律完整度
      }
      entry.valid = true; entry.key = key; entry.tone = info.平仄;
      raw.push(entry);
      if (!isEven) return; // 奇句不强制入韵（古体首句可入韵，按宽松口径不校验）
      rhymeChars.push(last);
      // 跨段累计同键韵脚数：与连续韵段互补，用于识别回串韵与「未成韵」
      if (keyStat[key] === undefined) { keyStat[key] = 0; keyFirstIdx[key] = idx; keyOrder.push(key); }
      keyStat[key]++;
      if (!group || group.key !== key) {
        // 新韵段（段落起句或换韵）
        if (group && group.key !== key) switchCount++;
        group = { key: key, start: idx, chars: [last] };
        groups.push(group);
      } else {
        group.chars.push(last);
      }
    });
    // 成韵下限：换韵须成段，孤韵每处 -10%；全篇无一成对押韵判「未成韵」
    var loneKeys = keyOrder.filter(function (k) { return keyStat[k] === 1; });
    var positionCount = rhymeChars.length;
    if (positionCount >= 2) {
      if (loneKeys.length >= positionCount) {
        cutCount = 5; // 押韵 50 分全扣
        cutDetails.push('【未成韵】' + positionCount + ' 个偶句韵脚分属 ' + loneKeys.length +
          ' 个不同韵部，没有任何两个韵脚同韵。古体可换韵，但换韵须成段通押；' +
          '当前每个韵脚各押一韵，已属不押韵，押韵一项不计分。');
      } else if (loneKeys.length >= 2) {
        cutCount = loneKeys.length - 1;
        cutDetails.push('【孤韵 ' + loneKeys.length + ' 处】' +
          loneKeys.map(function (k) {
            return '第' + (keyFirstIdx[k] + 1) + '句起的「' + k + '」韵';
          }).join('、') +
          '各只有 1 个韵脚、未与相邻句通押。换韵须成段（每段至少 2 个韵脚），自第 2 处孤韵起每处减 10%。');
      }
    }
    return {
      score: 10,
      groups: groups.map(function (g) { return { key: g.key, startLine: g.start + 1, rhymeChars: g.chars.slice() }; }),
      groupCount: groups.length, switchCount: switchCount,
      rhymeChars: rhymeChars, raw: raw,
      cutCount: cutCount, cutDetails: cutDetails,
      unknownCount: unknownCount, whiteFootUnknown: whiteFootUnknown,
      loneKeyCount: loneKeys.length
    };
  }

  /* 古体韵脚位：偶句必取；奇句末字与任一偶句基准韵同键的（入韵奇句）也纳入。
   * 这样「第2、3句连用同一韵字」能被连韵规则抓到，同时白脚不会误算成韵脚。 */
  function guRhymeLineIndices(lines, rhymeSystem) {
    var keys = [], evenKeys = [], indices = [];
    lines.forEach(function (line, idx) {
      var chars = stripPunctuation(line).split('');
      var last = chars.length ? chars[chars.length - 1] : '';
      var key = last ? guFinalKey(last, rhymeSystem) : '';
      keys[idx] = key;
      if (idx % 2 === 1) {
        if (key) evenKeys.push(key);
        indices.push(idx); // 偶句为常规韵脚位
      }
    });
    lines.forEach(function (line, idx) {
      if (idx % 2 === 1 || !keys[idx]) return;
      if (evenKeys.indexOf(keys[idx]) >= 0) indices.push(idx); // 奇句入韵
    });
    return indices.sort(function (a, b) { return a - b; });
  }

  /* 古体通用诗病：复用 PoeticFaults 的重字/合掌/连韵结果（不取撞韵/挤韵/三仄尾）。
   * 计数：合掌在 counts.suspect（只报疑似、不减分），其余项在 counts.total。
   * 古体联对不严格，合掌按「上下句等长」自适应比对；杂言句式不齐时自然跳过。 */
  function guEvaluateFaults(lines, formId, rhymeSystem) {
    var result = { chongzi: 0, hezhangSuspect: 0, lianyun: 0, details: [], rhymeLineIndices: [] };
    if (!global.PoeticFaults || !global.PoeticFaults.detect) return result;
    var charCount = GU_EXPECT[formId] || 0; // 0 = 不定长（杂言），由诗病模块按上下句等长判定
    var idxs = guRhymeLineIndices(lines, rhymeSystem);
    result.rhymeLineIndices = idxs.slice();
    var fakePattern = {
      name: GU_TYPE_NAME[formId] || '古体', charCount: charCount, lineCount: lines.length,
      rhymeLines: idxs, lines: lines.map(function () { return ''; })
    };
    try {
      var det = global.PoeticFaults.detect(lines, fakePattern);
      var picked = { chongzi: 1, lianyun: 1, hezhang: 1 };
      (det.checks || []).forEach(function (c) {
        if (!picked[c.key]) return;
        // 合掌只报疑似、不减分：计数落在 counts.suspect；其余项落在 counts.total
        var n = (c.key === 'hezhang')
          ? ((c.counts && typeof c.counts.suspect === 'number') ? c.counts.suspect : 0)
          : ((c.counts && typeof c.counts.total === 'number') ? c.counts.total : (c.count || 0));
        if (c.key === 'chongzi') result.chongzi = n;
        if (c.key === 'hezhang') result.hezhangSuspect = n;
        if (c.key === 'lianyun') result.lianyun = n;
        if (n > 0 && c.key !== 'hezhang') {
          result.details.push((c.name || c.key) + ' ' + n + ' 处');
        }
      });
    } catch (e) { /* 诗病模块缺失时按 0 处理，不影响主判定 */ }
    return result;
  }

  /* 古体评分入口：产出与诗轨同构的 result，维度语义见文件头注释 */
  function guScore(text, formId, options) {
    var opts = options || {};
    var allowed = opts.allowedForms || null;
    var rhymeSystem = opts.rhymeSystem || (Data && Data.getRhymeSystem ? Data.getRhymeSystem() : 'xinyun');
    var lines = splitLines(String(text || ''));
    if (!lines.length) {
      return { _status: 'error', total: 0, lines: [], structureError: true,
        message: '【格式错误】请先输入古体诗句。' };
    }
    var check = guValidateStructure(lines, formId, allowed);
    if (!check.ok) {
      return { _status: 'error', total: 0, lines: lines, structureError: true, message: check.message };
    }
    var effectiveForm = check.detectedForm || formId;
    var annotated = annotateChars(lines, 0);
    var rhyme = guEvaluateRhyme(lines, rhymeSystem);
    var faults = guEvaluateFaults(lines, effectiveForm, rhymeSystem);

    // 维度一：押韵 50（孤韵每处 -10、未成韵全扣；未判定不减格律完整度）
    var ymCut = (rhyme.cutCount || 0) * 10;
    var ymFinal = Math.max(0, 50 - ymCut);
    // 维度二：齐言字数 20（结构已放行即满 20%）
    var gsFinal = 20;
    // 维度三：通用诗病 30（重字每处 -2；合掌只疑似的 0 分；连韵每处 -2）
    var faultCut = (faults.chongzi || 0) * 2 + (faults.lianyun || 0) * 2;
    var faultFinal = Math.max(0, 30 - faultCut);
    var total = ymFinal + gsFinal + faultFinal;

    var typeName = GU_TYPE_NAME[effectiveForm] || '古体诗';
    return {
      _status: 'ok',
      formId: effectiveForm, formName: typeName, track: 'guti', rhymeSystem: rhymeSystem,
      autoForm: formId === AUTO_FORM_VALUE,
      // 自动识别时的体裁白名单快照：修改页重算按同一套规则重新识别
      guAllowedForms: formId === AUTO_FORM_VALUE && allowed ? allowed.slice() : null,
      patternId: effectiveForm + '-kuan', patternName: '宽松口径（押韵+齐言+通用诗病）',
      lines: lines.slice(), annotated: annotated,
      scores: { A1: ymFinal, A2: gsFinal, A3: faultFinal, rhyme: ymFinal, structure: gsFinal, faults: faultFinal },
      deductions: {
        rhyme: { base: 50, cut: ymCut, score: ymFinal, count: rhyme.cutCount, unit: 10, details: rhyme.cutDetails.slice() },
        structure: { base: 20, cut: 0, score: gsFinal, details: ['齐言字数合格'] },
        faults: { base: 30, cut: faultCut, score: faultFinal,
          details: faults.details, chongzi: faults.chongzi, lianyun: faults.lianyun,
          hezhangSuspect: faults.hezhangSuspect, hezhangCut: 0 }
      },
      // 真实生效扣减（封顶后）：诗病扣40但base只有30时，卡片只显示30，与总分一致
      cardCuts: { 'gu-rhyme': 50 - ymFinal, 'gu-structure': 0, 'gu-faults': 30 - faultFinal },
      gu: {
        typeName: typeName, rhyme: rhyme,
        switchCount: rhyme.switchCount, groupCount: rhyme.groupCount,
        unchecked: ['粘对', '孤平', '三平三仄', '对仗'],
        note: '古体诗按宽松口径检测，不检查近体诗的粘对、孤平、三平三仄与对仗。'
      },
      rhyme: rhyme,
      pingze: { mismatch: 0, compared: 0, unknown: 0, relaxed: [], details: [], skippedByGu: true },
      total: total,
      summary: '古体诗格律完整度：' + total + '%。押韵' + ymFinal +
        '/50，齐言字数' + gsFinal + '/20，通用诗病' + faultFinal + '/30。',
      patternSelection: { source: 'fixed', reason: '古体诗无定谱，按宽松口径核对', confidence: 1 }
    };
  }

  global.ScoreEngine = {
    AUTO_VALUE: AUTO_VALUE,
    AUTO_FORM_VALUE: AUTO_FORM_VALUE,
    detectForm: detectForm,
    resolveFormId: resolveFormId,
    splitLines: splitLines,
    stripPunctuation: stripPunctuation,
    annotateChars: annotateChars,
    evaluateRhyme: evaluateRhyme,
    evaluatePoeticFaults: function (lines, pattern) {
      return global.PoeticFaults && global.PoeticFaults.detect ? global.PoeticFaults.detect(lines, pattern) : null;
    },
    rhymeKeyOf: rhymeKeyOf,
    score: score,
    scoreWithPattern: scoreWithPattern,
    selectPattern: selectPattern,
    freePositions: freePositions,
    validateStructure: validateStructure,
    extractTitleFromText: extractTitleFromText,
    titleConcatHint: titleConcatHint,
    arbitrate: arbitrate,
    PUNCTUATION: PUNCTUATION,
    /* ---- 词轨 API（独立路径，诗轨函数完全未改）---- */
    CI_FORM_PREFIX: CI_FORM_PREFIX,
    ciIsFormId: ciIsFormId,
    ciNameFromFormId: ciNameFromFormId,
    resolveCiName: resolveCiName,
    ciGetFormats: ciGetFormats,
    ciBuildLines: ciBuildLines,
    ciScore: ciScore,
    ciSelectPattern: ciSelectPattern,
    ciScoreWithPattern: ciScoreWithPattern,
    ciValidateStructure: ciValidateStructure,
    /* ---- 古体诗轨 API（宽松口径，独立路径）---- */
    GU_FORM_PREFIX: GU_FORM_PREFIX,
    GU_TYPE_NAME: GU_TYPE_NAME,
    guIsFormId: guIsFormId,
    guDetectForm: guDetectForm,
    guResolveFormId: guResolveFormId,
    guValidateStructure: guValidateStructure,
    guEvaluateRhyme: guEvaluateRhyme,
    guRhymeLineIndices: guRhymeLineIndices,
    guEvaluateFaults: guEvaluateFaults,
    guScore: guScore
  };
})(window);
