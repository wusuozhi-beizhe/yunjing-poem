/* 主界面交互：模块①装饰句 + 模块③评分渲染
 * 修改页（模块④）将在此基础上接入逐句点击。
 */
(function () {
  'use strict';

  var DECOR_VERSES = [
    '明月松间照',
    '清泉石上流',
    '落花人独立',
    '微雨燕双飞',
    '云深不知处',
    '空山新雨后'
  ];

  var decorVerse = null;      // 页面生命周期内只随机一次
  var lastResult = null;      // 当前检测结果，供模块④使用
  var patternManual = false;  // 用户是否手动改过格律谱（改诗体时重置）
  var lastAutoPatternId = '';
  var CI_FORM_VALUE = '__ci__'; // 内部词轨标记（不再插入诗体下拉；大类由 track-group 独立选择）
  var AUTO_FORM_VALUE = (window.ScoreEngine && window.ScoreEngine.AUTO_FORM_VALUE) || '__auto__';
  var AUTO_FORM_LABEL = '系统自动识别（推荐）';
  var TRACK_JINTAI = 'jintai';  // 顶层大类：近体诗
  var TRACK_GUTI = 'guti';      // 顶层大类：古体诗（本轮仅入口占位，提交给友好提示）
  var TRACK_CI = 'ci';          // 顶层大类：词

  // 古体诗二级类型（本轮占位，第三步接入引擎）
  var GUTI_FORMS = [
    { v: 'guti-wu', t: '五古' },
    { v: 'guti-qi', t: '七古' },
    { v: 'guti-za', t: '杂言' }
  ];

  /* 词轨判定：结果对象或诗体下拉值是否处于词轨 */
  function isCiResult(result) {
    return !!(result && (result.track === 'ci' ||
      (window.ScoreEngine && window.ScoreEngine.ciIsFormId &&
       window.ScoreEngine.ciIsFormId(result.formId))));
  }

  /* 古体轨判定：宽松口径，不套近体规则 */
  function isGuResult(result) {
    return !!(result && (result.track === 'guti' ||
      (window.ScoreEngine && window.ScoreEngine.guIsFormId &&
       window.ScoreEngine.guIsFormId(result.formId))));
  }

  /* 引导词加粗：把「xxx：」包进 strong.lead，冒号一并加粗；后半段保持普通字重 */
  function appendLead(host, lead, rest) {
    var el = document.createElement('strong');
    el.className = 'lead';
    el.textContent = lead;
    host.appendChild(el);
    if (rest) host.appendChild(document.createTextNode(rest));
  }

  function leadParagraph(className, lead, rest) {
    var p = document.createElement('p');
    p.className = className;
    appendLead(p, lead, rest);
    return p;
  }

  function leadDiv(className, lead, rest) {
    var d = document.createElement('div');
    d.className = className;
    appendLead(d, lead, rest);
    return d;
  }

  /* 判断单字符是否为需忽略的标点 */
  function isPunctuation(ch) {
    return /[，。！？、；：,.!?;:（）()「」『』《》\s]/.test(ch);
  }

  function pickDecorVerse() {
    return DECOR_VERSES[Math.floor(Math.random() * DECOR_VERSES.length)];
  }

  /* 微科普图标：只带 data-tip 标记，具体交互由 tooltip.js 事件委托统一处理 */
  function makeTipIcon(key) {
    var icon = document.createElement('span');
    icon.className = 'tip-icon';
    icon.setAttribute('data-tip', key);
    icon.setAttribute('role', 'button');
    icon.setAttribute('tabindex', '0');
    icon.setAttribute('aria-label', '查看名词解释：' + key);
    icon.textContent = 'ⓘ';
    return icon;
  }

  function renderDecor() {
    var el = document.getElementById('decor-verse');
    if (!el) return;
    if (decorVerse === null) decorVerse = pickDecorVerse();
    el.textContent = decorVerse;
    el.style.display = '';
  }

  /* 构造逐字标注的诗句 DOM：每字上方标平仄，标点单独显示不标注 */
  function buildAnnotatedPoem(result) {
    var wrap = document.createElement('div');
    wrap.className = 'annotated-poem';

    // 诗题：纯视觉展示，只跟随诗题输入框的实时值；没填就不渲染。
    // 不设点击事件、不加 annotated-line / az-char，因此不参与修改、拖拽、平仄与结构校验。
    var titleInput = document.getElementById('poem-title');
    var displayTitle = titleInput && titleInput.value ? String(titleInput.value).trim() : '';
    if (displayTitle) {
      var titleNode = document.createElement('div');
      titleNode.className = 'poem-display-title';
      titleNode.textContent = displayTitle;
      titleNode.setAttribute('draggable', 'false');
      wrap.appendChild(titleNode);
    }

    var lines = result.lines;
    var ann = result.annotated;
    var annIndex = 0;

    lines.forEach(function (line, lineIdx) {
      var lineEl = document.createElement('div');
      lineEl.className = 'annotated-line';
      lineEl.setAttribute('data-line-index', String(lineIdx));
      lineEl.title = '点击进入修改'; // 原本就是点击语义，保持
      // 逐句点击：进入修改页（模块④）
      lineEl.addEventListener('click', function () {
        if (window.EditView && window.EditView.enterEdit) {
          window.EditView.enterEdit(lineIdx);
        }
      });

      line.split('').forEach(function (ch) {
        if (isPunctuation(ch)) {
          var punct = document.createElement('span');
          punct.className = 'az-punct';
          punct.textContent = ch;
          lineEl.appendChild(punct);
          return;
        }
        var info = ann[annIndex];
        annIndex += 1;
        var unit = document.createElement('span');
        unit.className = 'az-char';

        // 词轨：平仄取词林字典标注（多音字按「存在一个读音满足即通过」），不查诗轨字表
        if (isCiResult(result)) {
          var ciPz = (info && info.平仄) || '';
          var ciPoly = info && info.读音数 > 1;
          var ciMark = document.createElement('span');
          ciMark.className = 'az-pz' + (ciPoly ? ' is-poly' : '');
          ciMark.textContent = ciPoly ? '多' : (ciPz || '多');
          ciMark.title = ciPoly ? '词林多音字，按存在一个读音满足即通过' :
            (ciPz ? '词林正韵：' + ciPz : '未收字，暂跳过比对');
          unit.appendChild(ciMark);
          var ciGlyph = document.createElement('span');
          ciGlyph.className = 'az-glyph';
          ciGlyph.textContent = ch;
          unit.appendChild(ciGlyph);
          lineEl.appendChild(unit);
          return;
        }
        // 实时查字：char-expand 层已提供 多音 / 手动指定 / 平仄，手改读音后返回此处即时生效
        var Data = window.PoemData;
        var live = (Data && Data.lookupChar) ? Data.lookupChar(ch) : null;
        var isPoly = !!(live && live.多音);
        var isManual = !!(live && live.手动指定);
        var pz = (live && live.已知 && live.平仄) ? live.平仄 : (info && info.平仄);

        var mark = document.createElement('span');
        mark.className = 'az-pz';
        // fallback 保持单字「多」，保证与上方字符逐字对齐（原「多音」两字会横向错位）
        mark.textContent = (info && info.平仄) ? info.平仄 : '多';
        if (isPoly && !isManual) {
          // 多音字未手动指定：一律标「多」，不让用户误以为系统已替他定死读音
          mark.textContent = '多';
          mark.classList.add('is-poly');
          mark.title = '多音字，系统暂按常用读音「' + (pz || '') + '」处理；进入修改页可手动指定';
        } else if (isPoly && isManual) {
          // 手动指定后：显示具体平仄，并加视觉标记（朱色小圆点，见 .az-pz.is-manual）
          mark.textContent = pz || '多';
          mark.classList.add('is-manual');
          mark.title = '多音字，已按你手动指定的「' + (pz || '') + '」声判定';
        } else if (!pz) {
          mark.textContent = '多';
          mark.title = '未收字，暂跳过比对';
        }

        var glyph = document.createElement('span');
        glyph.className = 'az-glyph';
        glyph.textContent = ch;

        unit.appendChild(mark);
        unit.appendChild(glyph);
        lineEl.appendChild(unit);
      });

      wrap.appendChild(lineEl);
    });

    // 悬停提示：浅色小字，置于诗句下方、多音字说明之上
    var hint = document.createElement('p');
    hint.className = 'az-hover-hint';
    hint.textContent = '点击诗句，即可进入修改页';
    wrap.appendChild(hint);

    // 多音字说明：置于标注下方，分号处换行；保留原有关键子串，避免回归断言失效
    var note = document.createElement('p');
    note.className = 'az-poly-note';
    if (isCiResult(result)) {
      appendLead(note, '注：', '标注为「多」的字在词林正韵中有多个读音，按「存在一个读音满足即通过」处理；');
      note.appendChild(document.createElement('br'));
      note.appendChild(document.createTextNode('进入修改页可查看基于词谱的应然平仄并替换用字。'));
    } else if (isGuResult(result)) {
      appendLead(note, '注：', '古体诗只标实际平仄、不显示应然格律；');
      note.appendChild(document.createElement('br'));
      note.appendChild(document.createTextNode('进入修改页可指定多音字读音、替换用字；不显示应然平仄。'));
    } else {
      appendLead(note, '注：', '标注为「多」的字为多音字，系统按常用读音处理；');
      note.appendChild(document.createElement('br'));
      note.appendChild(document.createTextNode(
        '带朱点的「平/仄」表示你已在修改页手动指定读音。'
      ));
    }
    wrap.appendChild(note);

    return wrap;
  }

  /* 平仄出入正上方的选谱提示：自动择优 / 手动指定两种口径，附名词科普 ⓘ */
  function renderPatternHint(result, host) {
    if (!host || !result) return;
    var selection = result.patternSelection || {};
    var isManual = selection.source === 'manual';
    var name = result.patternName || result.patternNote || '';
    var tipKey = name || '仄起·首句不入韵';
    // 词牌 sketch 不是科普词条键，统一挂「词牌与词谱」；古体挂宽松口径总纲
    if (isCiResult(result)) tipKey = '词牌与词谱';
    else if (isGuResult(result)) tipKey = '古体诗宽松口径';
    var line = document.createElement('p');
    line.className = 'pattern-hint';

    // 古体：无固定谱，只说明宽松口径
    if (isGuResult(result)) {
      appendLead(line, '古体 · ', '【' + (result.formName || '古体诗') + '】按宽松口径检测，无格律谱。 ');
      line.appendChild(makeTipIcon(tipKey));
      host.appendChild(line);
      return;
    }
    // 词轨：显示词牌名，走词格口径，不出现「诗体」字样
    if (isCiResult(result) && result.formName) {
      appendLead(line, '词牌：', '【' + result.formName + '】');
      line.appendChild(document.createElement('br'));
    } else if (result.autoForm && result.formName) {
      // 自动诗体：识别结果加粗并单独成行，选谱说明另起一行
      appendLead(line, '系统已自动识别诗体：', '【' + result.formName + '】');
      line.appendChild(document.createElement('br'));
    }

    if (isManual) {
      appendLead(line, '当前格律谱：', name + '（手动指定） ');
      line.appendChild(makeTipIcon(tipKey));
    } else {
      appendLead(line, '系统已为您自动选择完整度最高的格律谱：', '【' + name + '】 ');
      line.appendChild(makeTipIcon(tipKey));
      line.appendChild(document.createElement('br'));
      line.appendChild(document.createTextNode('您若不满意，可在上方自行选谱。'));
    }
    host.appendChild(line);
  }

  /* 渲染检测结果：装饰区替换为用户诗句（带标注），结果区显示完整度与总结
   * meta.fromEdit 来自修改页返回，此时播放「刚刚更新」反馈；分数相同也可见。 */
  function renderResult(result, meta) {
    var decorSection = document.querySelector('.decor-section');
    var resultContent = document.getElementById('result-content');
    if (!decorSection || !resultContent) return;

    // 清掉上一次评分留下的标注诗句
    var oldPoem = decorSection.querySelector('.annotated-poem');
    if (oldPoem) oldPoem.parentNode.removeChild(oldPoem);

    var oldVerse = document.getElementById('decor-verse');
    if (oldVerse) oldVerse.style.display = 'none';
    decorSection.insertBefore(buildAnnotatedPoem(result), decorSection.firstChild);

    resultContent.innerHTML = '';

    var gradeLine = document.createElement('p');
    gradeLine.className = 'result-grade';
    appendLead(gradeLine, '格律完整度：', '');

    var scoreValue = document.createElement('span');
    scoreValue.className = 'score-value';
    scoreValue.textContent = result.total + '%';
    gradeLine.appendChild(scoreValue);

    if (meta && meta.fromEdit) {
      gradeLine.classList.add('is-updated');

      var badge = document.createElement('span');
      badge.className = 'update-badge';
      badge.textContent = '刚刚更新';
      gradeLine.appendChild(badge);

      if (typeof meta.prevTotal === 'number') {
        var delta = result.total - meta.prevTotal;
        var deltaEl = document.createElement('span');
        deltaEl.className = 'score-delta ' +
          (delta > 0 ? 'is-up' : delta < 0 ? 'is-down' : 'is-flat');
        deltaEl.textContent = delta > 0 ? '↑' + delta :
          delta < 0 ? '↓' + Math.abs(delta) : '完整度持平';
        gradeLine.appendChild(deltaEl);
      }
    }
    resultContent.appendChild(gradeLine);

    // 免责声明：紧跟分数行，明确只做客观格律检测
    var disclaimer = document.createElement('p');
    disclaimer.className = 'result-disclaimer';
    var ciMode = isCiResult(result);
    var rhymeName = ciMode ? (result.ci && result.ci.rhymeSystem || '词林正韵（十九部）')
      : (window.PoemData && window.PoemData.getRhymeSystemName ? window.PoemData.getRhymeSystemName() : '中华新韵');
    appendLead(disclaimer, '注：',
      '本检测依据【' + rhymeName +
      '】进行纯粹的客观格律检测，不代表对作品文学意境与艺术价值的最终评判。');
    resultContent.appendChild(disclaimer);

    // 韵谱提示：仅平水韵模式显示，附「入声与平水韵」科普图标
    if (!ciMode && window.PoemData && window.PoemData.getRhymeSystem &&
        window.PoemData.getRhymeSystem() === 'pingshui') {
      var rhymeTip = document.createElement('p');
      rhymeTip.className = 'result-rhyme-note';
      appendLead(rhymeTip, '韵谱：', '平水韵（入声字按仄声判定） ');
      rhymeTip.appendChild(makeTipIcon('入声与平水韵'));
      resultContent.appendChild(rhymeTip);
    }

    if (meta && meta.fromEdit && meta.note) {
      var changeLine = document.createElement('p');
      changeLine.className = 'result-change';
      appendLead(changeLine, '本次修改：', meta.note);
      resultContent.appendChild(changeLine);
    }

    var summary = document.createElement('p');
    summary.className = 'result-summary';
    summary.textContent = result.summary;
    resultContent.appendChild(summary);

    // 选谱提示紧贴「平仄出入」正上方：自动择优 / 手动指定两种口径
    renderPatternHint(result, resultContent);

    if ((result.pingze.details && result.pingze.details.length) ||
        (result.pingze.relaxed && result.pingze.relaxed.length)) {
      renderPingzeDetails(result.pingze, resultContent, isCiResult(result));
    }

    // 格律规则检测：位于「平仄出入」之后，此处只作展示；A3 取分在 engine.js 内完成
    renderRuleChecks(result, resultContent);

    // 诗魂赏析：暂为占位，后续接大模型只需替换 SoulApp.render 实现
    var soulHost = document.getElementById('soul-appreciation');
    if (soulHost && window.SoulApp && window.SoulApp.render) {
      window.SoulApp.render(soulHost, result);
    }
  }

  /* 平仄出入：分层展示——分明位违规正常计入完整度扣减；一三五可不论位标灰、单列、不减格律完整度。
   * 两组共用同一个「展开更多」折叠开关，超过 6 条时折叠。 */
  function renderPingzeDetails(pingze, host, isCi) {
    var COLLAPSE_AT = 6;
    var strict = pingze.details || [];
    var relaxed = pingze.relaxed || [];
    var total = strict.length + relaxed.length;
    var collapsed = total > COLLAPSE_AT;
    var seen = 0;
    var lists = [];

    var block = document.createElement('div');
    block.className = 'pz-block';

    var title = leadDiv('pz-title', '平仄出入：', '');
    block.appendChild(title);

    function addGroup(items, isRelaxed) {
      if (!items.length) return;
      if (isRelaxed) {
        var groupTitle = document.createElement('div');
        groupTitle.className = 'pz-subtitle';
        appendLead(groupTitle, isCi ? '领字放宽（可不论，不减格律完整度）：' : '一三五不论（可放宽，不减格律完整度）：', '');
        block.appendChild(groupTitle);
      }
      var list = document.createElement('ul');
      list.className = 'pz-list' + (isRelaxed ? ' pz-relaxed-list' : '') +
        (collapsed ? ' is-collapsed' : '');
      items.forEach(function (d) {
        var li = document.createElement('li');
        var idx = seen++;
        if (collapsed && idx >= COLLAPSE_AT) li.className = 'pz-extra';
        if (isRelaxed) li.classList.add('pz-relaxed-item');
        // 在第 N 字「X」后补一个冒号，统一成：第1句第1字「爆」：仄（应平）
        var text = String(d).replace(/^(第\d+句第\d+字「[^」]+」)(.+)$/, '$1：$2');
        li.appendChild(document.createTextNode('- ' + text));
        if (isRelaxed) {
          li.appendChild(document.createTextNode(isCi ? ' · 领字放宽' : ' · 可不论'));
          li.appendChild(makeTipIcon(isCi ? '词牌领字说明' : '一三五不论'));
        }
        list.appendChild(li);
      });
      block.appendChild(list);
      lists.push(list);
    }

    addGroup(strict, false);
    addGroup(relaxed, true);

    if (collapsed) {
      var extraCount = total - COLLAPSE_AT;
      var more = document.createElement('button');
      more.type = 'button';
      more.className = 'pz-more';
      more.textContent = '展开更多（还有' + extraCount + '条）';
      more.setAttribute('aria-expanded', 'false');
      more.addEventListener('click', function () {
        var isCollapsed = lists.length > 0 && lists[0].classList.contains('is-collapsed');
        lists.forEach(function (list) {
          if (isCollapsed) list.classList.remove('is-collapsed');
          else list.classList.add('is-collapsed');
        });
        more.textContent = isCollapsed ? '收起' : '展开更多（还有' + extraCount + '条）';
        more.setAttribute('aria-expanded', isCollapsed ? 'true' : 'false');
      });
      block.appendChild(more);
    }

    var foot = document.createElement('p');
    foot.className = 'pz-foot';
    foot.textContent = '（比对' + pingze.compared + '字，分明的' + strict.length +
      '处违规、可不论的' + relaxed.length + '处已放宽，多音/未收' + pingze.unknown + '字跳过）';
    block.appendChild(foot);

    host.appendChild(block);
  }

  /* 多音字提示区块：统一按常用读音判定后，把「如果按另一个读音会怎样」讲清楚 */
  function renderPolyphoneNotes(result, pattern, host) {
    var Data = window.PoemData;
    var Rules = window.RhythmRules;
    if (!Data || !Rules || !Data.isPolyphone || !Data.withTemporaryReading) return;

    var lines = result.lines || [];
    var base = Rules.detect(lines, pattern);
    var baseMap = {};
    if (!base.structureError) {
      base.checks.forEach(function (c) { baseMap[c.key] = c; });
    }

    var notes = [];
    lines.forEach(function (line, li) {
      var charIndex = 0;
      String(line || '').split('').forEach(function (ch) {
        if (/[，。！？、；：,.!?;:（）()「」『』《》\s]/.test(ch)) return;
        charIndex++;
        if (!Data.isPolyphone(ch)) return;
        var info = Data.getReadingInfo(ch);
        if (!info || !info.已知) return;
        var at = '第' + (li + 1) + '句第' + charIndex + '字「' + ch + '」';

        if (info.手动指定) {
          notes.push('【多音字提示】' + at + '已按你指定的【' + info.当前 +
            '】声判定（系统默认读【' + info.默认读音 + '】）。');
          return;
        }

        var alt = info.另一读音;
        if (!alt) return;
        var altData = Data.withTemporaryReading(ch, alt, function () {
          return Rules.detect(lines, pattern);
        });
        var relieved = [], worsened = [];
        if (!base.structureError && !altData.structureError) {
          altData.checks.forEach(function (c) {
            var before = baseMap[c.key];
            if (!before) return;
            if (before.status === '违规' && c.status !== '违规') relieved.push(c.name);
            else if (before.status !== '违规' && c.status === '违规') worsened.push(c.name);
          });
        }
        var msg = '【多音字提示】' + at + '为多音字。系统当前按【' + info.当前 + '】声判定；';
        if (relieved.length) {
          msg += '若您本意读【' + alt + '】声，' + relieved.join('、') + '的问题即可解除。';
        } else if (worsened.length) {
          msg += '若改读【' + alt + '】声，反而会引入' + worsened.join('、') + '问题。';
        } else {
          msg += '改读【' + alt + '】声后检测结果不变。';
        }
        msg += '您可在修改页点这个字手动指定读音。';
        notes.push(msg);
      });
    });

    if (!notes.length) return;
    var block = document.createElement('div');
    block.className = 'rules-poly';
    var title = document.createElement('div');
    title.className = 'rules-poly-title';
    title.textContent = '多音字提示';
    block.appendChild(title);
    var list = document.createElement('ul');
    list.className = 'rules-poly-list';
    notes.forEach(function (note) {
      var li = document.createElement('li');
      var prefix = '【多音字提示】';
      if (note.indexOf(prefix) === 0) appendLead(li, prefix, note.slice(prefix.length));
      else li.textContent = note;
      list.appendChild(li);
    });
    block.appendChild(list);
    host.appendChild(block);
  }

  /* 规则提示格式化：把原始 note 拆成「加粗标签 + 正文」，有建议时另起一行。
   * 只改展示，不碰 rules.js 的判定字符串与 engine.js 的扣减数据。
   * 标签映射让结果区用词与微科普一致（如「这一句太孤清」→「孤平」）。 */
  var NOTE_LABEL_MAP = {
    '上下句没对上': '失对', '前后句没接上': '失粘',
    '读起来很顺': '粘对', '这一句太孤清': '孤平',
    '押韵合规': '押韵', '押韵违规': '押韵', '判不了': '押韵',
    '句尾一路平': '三平调', '两句对得不整齐·对仗不工': '对仗不工',
    '句尾三连仄': '三仄尾', '可能犯三仄尾': '三仄尾',
    '同字重复': '重字', '叠字': '重字',
    '白脚撞韵': '撞韵', '相邻韵脚同音': '连韵',
    '句中挤韵': '挤韵', '疑似挤韵': '挤韵', '疑似合掌': '合掌',
    '对得挺工整': '对仗', '这种写法允许': '拗救',
    '可能是允许的写法': '拗救', '本句自己补回来了': '拗救',
    '可能本句自救': '拗救', '下句帮上句补回来了': '拗救'
  };

  function appendRuleNote(li, raw) {
    var text = String(raw || '');
    var label = '';
    var m = /^(失对|失粘|对·未判定|粘·未判定)：\s*/.exec(text);
    if (m) {
      label = m[1];
      text = text.slice(m[0].length).replace(/^【[^】]+】\s*/, '');
    } else {
      m = /^【([^】]+)】\s*/.exec(text);
      if (m) {
        label = m[1];
        text = text.slice(m[0].length);
      }
    }
    label = NOTE_LABEL_MAP[label] || label;

    // 「，建议…」「。建议…」拆成独立的建议行
    var advice = '';
    var am = /[，,]\s*建议|。\s*建议/.exec(text);
    if (am) {
      advice = text.slice(am.index + am[0].length);
      text = text.slice(0, am.index + 1);
      if (/[，,]$/.test(text)) text = text.slice(0, -1) + '。';
    }

    if (label) appendLead(li, label + '：', '');
    li.appendChild(document.createTextNode(text));
    if (advice) {
      li.appendChild(document.createElement('br'));
      appendLead(li, '建议：', advice);
    }
  }

  /* 公共规则卡渲染器：近体 / 古体 / 词共用同一套折叠卡片视觉。
   * specs: [{ key, name, status, tipKey, notes:[string], cutScore }]
   * opts:  { title, foot, alwaysExpanded, structureMessage, extra(section) }
   * 说明：ⓘ、状态徽章、扣减标记都是折叠触发器的兄弟节点，点 ⓘ 不会收起卡片。 */
  var ALWAYS_EXPANDED = { rhyme: 1, niandui: 1, guping: 1, sanping: 1 };
  function buildRuleCards(specs, opts) {
    var S = (window.RhythmRules && window.RhythmRules.STATUS) || {
      PASS: '通过', FAIL: '违规', UNKNOWN: '未判定', MAYBE: '可能判定', SKIP: '跳过'
    };
    var options = opts || {};
    var expandedKeys = options.alwaysExpanded || ALWAYS_EXPANDED;
    var section = document.createElement('div');
    section.className = 'rules-block';

    var title = document.createElement('div');
    title.className = 'rules-title';
    title.textContent = options.title || '格律规则检测';
    section.appendChild(title);

    if (options.structureMessage) {
      var st = document.createElement('p');
      st.className = 'rules-structure';
      st.textContent = options.structureMessage;
      section.appendChild(st);
      return section;
    }

    specs.forEach(function (check) {
      var row = document.createElement('div');
      row.className = 'rules-row';

      var head = document.createElement('div');
      head.className = 'rules-row-head';

      var trigger = document.createElement('button');
      trigger.type = 'button';
      trigger.className = 'rules-acc-trigger';
      var name = document.createElement('span');
      name.className = 'rules-name';
      name.textContent = check.name;
      var chevron = document.createElement('span');
      chevron.className = 'rules-chevron';
      chevron.setAttribute('aria-hidden', 'true');
      trigger.appendChild(name);
      trigger.appendChild(chevron);
      head.appendChild(trigger);

      var badge = document.createElement('span');
      badge.className = 'rules-badge rules-badge-' +
        (check.status === S.FAIL ? 'fail' : check.status === S.UNKNOWN ? 'unknown' :
         check.status === S.MAYBE ? 'maybe' : check.status === S.SKIP ? 'skip' : 'pass');
      badge.textContent = check.status;
      if (check.tipKey) head.appendChild(makeTipIcon(check.tipKey));
      head.appendChild(badge);
      if (check.cutScore > 0) {
        var cutTag = document.createElement('span');
        cutTag.className = 'rules-cut';
        cutTag.textContent = '减 ' + check.cutScore + '%';
        head.appendChild(cutTag);
      }
      row.appendChild(head);

      var notes = document.createElement('ul');
      notes.className = 'rules-notes';
      (check.notes || []).forEach(function (note) {
        var li = document.createElement('li');
        appendRuleNote(li, note);
        notes.appendChild(li);
      });
      row.appendChild(notes);

      var expanded = check.status === S.FAIL || !!expandedKeys[check.key];
      notes.hidden = !expanded;
      trigger.setAttribute('aria-expanded', expanded ? 'true' : 'false');
      if (expanded) row.classList.add('is-open');
      trigger.addEventListener('click', function () {
        var willOpen = notes.hidden;
        notes.hidden = !willOpen;
        trigger.setAttribute('aria-expanded', willOpen ? 'true' : 'false');
        if (willOpen) row.classList.add('is-open');
        else row.classList.remove('is-open');
      });
      section.appendChild(row);
    });

    if (typeof options.extra === 'function') options.extra(section);

    if (options.foot) {
      var foot = document.createElement('p');
      foot.className = 'rules-foot';
      foot.textContent = options.foot;
      section.appendChild(foot);
    }
    return section;
  }

  /* 词轨规则卡：平仄合谱 / 领字放宽 / 词林押韵 / 对仗（不适用）。
   * 诗轨的粘对、孤平、三平三仄对词不适用，故不进入 RhythmRules.detect。 */
  function ciRuleSpecs(result) {
    var S = (window.RhythmRules && window.RhythmRules.STATUS) || {
      PASS: '通过', FAIL: '违规', UNKNOWN: '未判定', MAYBE: '可能判定', SKIP: '跳过'
    };
    var ci = result.ci || {}, pz = result.pingze || {}, rhyme = result.rhyme || {};
    // 规则卡扣减一律取引擎 cardCuts（封顶后的真实生效值），保证 Σ卡片 = 100-总分
    var cc = result.cardCuts || {};
    var cutPz = cc['ci-pingze'] || 0;
    var cutYm = cc['ci-rhyme'] || 0;
    var pzNotes = (pz.details || []).slice();
    pzNotes.push('共比对 ' + (pz.compared || 0) + ' 字，' + (pz.mismatch || 0) +
      ' 处不合谱，' + (pz.unknown || 0) + ' 处未收字跳过（未判定、不减格律完整度）。');

    var leadNotes = (ci.leadingTips || []).slice();
    leadNotes.push('本词牌标注领字 ' + (ci.leadingTotal || 0) + ' 处：high 跳过平仄 ' +
      (ci.skippedHigh || 0) + ' 处，medium 放宽为「中」 ' + (ci.relaxedMedium || 0) + ' 处；均不减格律完整度。');

    var rhymeNotes = (rhyme.cutDetails || []).concat(rhyme.unknownDetails || []);
    rhymeNotes.push('按词林正韵（十九部）分 ' + (rhyme.groupCount || 0) + ' 个韵段核对，' +
      '串韵 ' + (rhyme.cutCount || 0) + ' 处，未判定 ' + (rhyme.unknownCount || 0) + ' 处。');

    return [
      {
        key: 'ci-pingze', name: '平仄合谱', tipKey: '词牌平仄合谱',
        status: pz.mismatch > 0 ? S.FAIL : (pz.unknown > 0 ? S.UNKNOWN : S.PASS),
        notes: pzNotes, cutScore: cutPz
      },
      {
        key: 'ci-leading', name: '领字放宽', tipKey: '词牌领字说明',
        status: !ci.leadingTotal ? S.SKIP : (ci.relaxedMedium > 0 ? S.MAYBE : S.PASS),
        notes: leadNotes, cutScore: 0
      },
      {
        key: 'ci-rhyme', name: '词林押韵', tipKey: '词林正韵十九部',
        status: rhyme.cutCount > 0 ? S.FAIL : (rhyme.unknownCount > 0 ? S.UNKNOWN : S.PASS),
        notes: rhymeNotes, cutScore: cutYm
      },
      {
        key: 'ci-duizhang', name: '对仗（不适用）', tipKey: '词体无硬性对仗',
        status: S.SKIP, notes: ['词体没有律诗那样固定的对仗要求，本维度记满 20%、不减格律完整度。'],
        cutScore: 0
      }
    ];
  }

  /* 词林多音字逐字提示：挂在规则卡区块内，与状态卡同一套视觉 */
  function renderCiPolyphoneNotes(result, section) {
    var P = window.CiPolyphoneData;
    if (!P || !section) return;
    var seen = {}, notes = [];
    (result.lines || []).forEach(function (line, li) {
      String(line || '').split('').forEach(function (ch, ci) {
        if (isPunctuation(ch) || seen[ch] || !P.isPolyphone(ch)) return;
        seen[ch] = 1;
        var rs = P.readings(ch) || [];
        notes.push('第' + (li + 1) + '句第' + (ci + 1) + '字「' + ch + '」词林有 ' + rs.length +
          ' 个读音（' + rs.map(function (r) { return r.tone + '·' + r.rhymeName; }).join('、') +
          '）；判定时任一读音满足即通过。');
      });
    });
    if (!notes.length) return;
    var block = document.createElement('div');
    block.className = 'rules-poly';
    var title = document.createElement('div');
    title.className = 'rules-poly-title';
    title.textContent = '词林多音字';
    title.appendChild(makeTipIcon('词林多音字判定'));
    block.appendChild(title);
    var list = document.createElement('ul');
    list.className = 'rules-poly-list';
    notes.forEach(function (note) {
      var li = document.createElement('li');
      li.textContent = '- ' + note;
      list.appendChild(li);
    });
    block.appendChild(list);
    section.appendChild(block);
  }

  /* 古体规则卡：押韵（含换韵）/ 齐言字数 / 通用诗病，不查近体规则 */
  function guRuleSpecs(result) {
    var S = (window.RhythmRules && window.RhythmRules.STATUS) || {
      PASS: '通过', FAIL: '违规', UNKNOWN: '未判定', MAYBE: '可能判定', SKIP: '跳过'
    };
    var gu = result.gu || {}, rhyme = result.rhyme || {};
    var faults = (result.deductions && result.deductions.faults) || {};
    // 规则卡扣减取引擎 cardCuts（真实生效值）：诗病名义扣40但维度base=30时只显示30
    var cc = result.cardCuts || {};
    var cutRhyme = cc['gu-rhyme'] || 0;
    var cutFault = cc['gu-faults'] || 0;

    var sysName = (window.PoemData && window.PoemData.getRhymeSystemName)
      ? window.PoemData.getRhymeSystemName() : '中华新韵';
    var counts = (result.lines || []).map(function (l) {
      var strip = window.ScoreEngine && window.ScoreEngine.stripPunctuation;
      return (strip ? strip(l) : String(l)).length;
    });
    var rhymeNotes = (rhyme.cutDetails || []).slice();
    rhymeNotes.push('偶句押韵，共 ' + (rhyme.groupCount || 0) + ' 个韵段' +
      ((rhyme.switchCount || 0) > 0 ? '、换韵 ' + rhyme.switchCount + ' 次' : '（一韵到底）') +
      '；换韵须成段通押（每段至少 2 个韵脚），押韵按' + sysName + '核对' +
      (sysName === '平水韵' ? '，邻韵按平水韵系同系通押' : '，严格查表、不按韵母近似') + '。');
    if (rhyme.unknownCount) {
      rhymeNotes.push('偶句韵脚有 ' + rhyme.unknownCount + ' 个字不在韵字表中，记「未判定」、不减格律完整度。');
    }
    if (rhyme.whiteFootUnknown) {
      rhymeNotes.push('另有 ' + rhyme.whiteFootUnknown + ' 个奇句句末字未收录；奇句不作韵脚位，不影响押韵判定。');
    }

    var faultNotes = (faults.details || []).slice();
    faultNotes.push('重字 ' + (faults.chongzi || 0) + ' 处、连韵 ' + (faults.lianyun || 0) +
      ' 处（各减 2%）；合掌疑似 ' + (faults.hezhangSuspect || 0) + ' 处（只提示不减格律完整度）。');

    return [
      {
        key: 'gu-rhyme', name: '押韵（含换韵）', tipKey: '古体押韵规则',
        status: rhyme.cutCount > 0 ? S.FAIL : (rhyme.unknownCount > 0 ? S.UNKNOWN : S.PASS),
        notes: rhymeNotes, cutScore: cutRhyme
      },
      {
        key: 'gu-structure', name: '齐言字数', tipKey: '古体齐言与杂言',
        status: S.PASS,
        notes: ['【' + (gu.typeName || result.formName || '古体诗') + '】' +
          (counts.join('/') ? '各句字数：' + counts.join('/') + '。' : '') +
          ((gu.typeName === '杂言') ? '杂言不校验齐言字数，每句至少 1 字。' : '字数齐一，结构校验通过。')],
        cutScore: 0
      },
      {
        key: 'gu-faults', name: '通用诗病', tipKey: '古体通用诗病口径',
        status: ((faults.chongzi || 0) + (faults.lianyun || 0)) > 0 ? S.FAIL :
          (faults.hezhangSuspect > 0 ? S.MAYBE : S.PASS),
        notes: faultNotes, cutScore: cutFault
      }
    ];
  }

  /* 渲染「格律规则检测」区块：三轨统一走 buildRuleCards，只是喂入的 specs 不同 */
  function renderRuleChecks(result, host) {
    if (!result || !host) return;

    // ---- 词轨：平仄合谱 / 领字放宽 / 词林押韵 / 对仗（不适用）----
    if (isCiResult(result)) {
      var ciSection = buildRuleCards(ciRuleSpecs(result), {
        title: '格律规则检测（词）',
        foot: '词轨按词林正韵十九部逐字核对；多音字只要有一个读音满足即通过。' +
          '领字 high 跳过平仄、medium 只放宽为「中」，均不减格律完整度；词体不要求对仗。',
        alwaysExpanded: { 'ci-pingze': 1, 'ci-rhyme': 1 },
        extra: function (section) { renderCiPolyphoneNotes(result, section); }
      });
      host.appendChild(ciSection);
      return;
    }

    // ---- 古体：押韵（含换韵）/ 齐言字数 / 通用诗病----
    if (isGuResult(result)) {
      var guSection = buildRuleCards(guRuleSpecs(result), {
        title: '格律规则检测（古体 · 宽松口径）',
        foot: '古体诗只核对押韵（含换韵）、齐言字数与通用诗病；' +
          '不检查粘对、孤平、三平三仄与对仗——这些是近体诗规则，不适用于古体。' +
          '查无字未判定、不减格律完整度。',
        alwaysExpanded: { 'gu-rhyme': 1, 'gu-faults': 1 }
      });
      host.appendChild(guSection);
      return;
    }

    // ---- 近体：沿用 RhythmRules.detect 的六项 + 诗病六项 ----
    if (!window.RhythmRules || !window.PoemData) return;
    var pattern = window.PoemData.getPattern(result.formId, result.patternId);
    var data = window.RhythmRules.detect(result.lines, pattern);
    var specs = (data.checks || []).map(function (check) {
      var tipKey = {
        niandui: '粘对', guping: '孤平', sanping: '三平调',
        aojiu: '拗救', duizhang: '对仗',
        sanyewei: '三仄尾', chongzi: '重字', zhuangyun: '撞韵',
        lianyun: '连韵', jiyun: '挤韵', hezhang: '合掌'
      }[check.key] || check.name;
      // 押韵卡片的 ⓘ 按当前韵谱切换词条，悬浮简述与详情锚点都随韵谱走
      if (check.key === 'rhyme') {
        tipKey = '押韵·' + (window.PoemData && window.PoemData.getRhymeSystemName
          ? window.PoemData.getRhymeSystemName() : '中华新韵');
      }
      // 优先取引擎 cardCuts（真实生效值，Σ=100-总分）；无引擎数据时回退到规则自带 cutScore。
      // 引擎的「平仄不合谱」扣减并入「粘对」卡（二者同属平仄维度），不新增卡片，
      // 保持既有 12 张卡契约与「押韵卡在首位」的 UI 约定。
      var ccKey = check.key;
      var shown = (result.cardCuts && result.cardCuts[ccKey] != null)
        ? result.cardCuts[ccKey] : ((check.counts && check.counts.cutScore) || 0);
      if (ccKey === 'niandui' && result.cardCuts && result.cardCuts.pingze != null) {
        shown += result.cardCuts.pingze;
      }
      var notes = (check.notes || []).slice();
      if (ccKey === 'niandui' && result.pingze && result.pingze.mismatch > 0) {
        notes.unshift('逐字平仄：' + result.pingze.mismatch + ' 处不合谱，每处减 2%；' +
          (result.pingze.unknown || 0) + ' 处未收字跳过（未判定、不减格律完整度）。');
      }
      return {
        key: check.key, name: check.name, status: check.status, tipKey: tipKey,
        notes: notes, cutScore: shown
      };
    });
    var section = buildRuleCards(specs, {
      title: '格律规则检测',
      structureMessage: data.structureMessage,
      extra: function (hostSection) { renderPolyphoneNotes(result, pattern, hostSection); },
      foot: '以上提示按' + (window.PoemData && window.PoemData.getRhymeSystemName ? window.PoemData.getRhymeSystemName() : '中华新韵') +
        '的常用读音检查；押韵、粘对、孤平、三平调、三仄尾、重字、撞韵、连韵与挤韵的结论已并入完整度扣减明细；合掌只作疑似提示，不减格律完整度。'
    });
    host.appendChild(section);
  }

  /* 词牌联想组件（手写 Combo Box）：不依赖 datalist，弹层高度与滚动条由 CSS 控制。
   * 只接管词牌输入的视觉与交互；input 的 id / input 事件 / populateCiFormats() 契约不变。 */
  function buildCiCombo(input) {
    var wrap = document.createElement('div');
    wrap.className = 'ci-combo';
    wrap.appendChild(input);
    var menu = document.createElement('ul');
    menu.className = 'ci-combo-menu';
    menu.setAttribute('role', 'listbox');
    menu.setAttribute('hidden', '');
    wrap.appendChild(menu);

    var D = window.CiTunesData;
    var names = [];
    if (D) {
      names = (D.names && D.names.length ? D.names : Object.keys(D.tunes || {})).slice();
      if (D.aliases) Object.keys(D.aliases).forEach(function (n) {
        if (names.indexOf(n) < 0) names.push(n);
      });
    }

    var state = { open: false, items: [], active: -1 };
    var suppressRender = false;

    function hide() {
      if (!state.open) return;
      state.open = false;
      menu.setAttribute('hidden', '');
      if (wrap.classList) wrap.classList.remove('is-open');
    }
    function show() {
      state.open = true;
      menu.removeAttribute('hidden');
      if (wrap.classList) wrap.classList.add('is-open');
    }
    /* 模糊匹配：子串/前缀优先；否则按字序子序列匹配（如「沁园」命中「沁园春」）。 */
    function matchScore(name, q) {
      var direct = name.indexOf(q);
      if (direct >= 0) return direct;
      var pos = 0, gap = 0;
      for (var i = 0; i < q.length; i++) {
        var at = name.indexOf(q.charAt(i), pos);
        if (at < 0) return -1;
        gap += at - pos;
        pos = at + 1;
      }
      return 100 + gap;
    }
    function setActive(next) {
      if (!state.items.length) return;
      state.active = (next + state.items.length) % state.items.length;
      state.items.forEach(function (li, i) {
        if (li.classList) {
          if (i === state.active) li.classList.add('is-active');
          else li.classList.remove('is-active');
        }
      });
      if (state.items[state.active].scrollIntoView) {
        try { state.items[state.active].scrollIntoView({ block: 'nearest' }); } catch (e) { /* 老浏览器忽略 */ }
      }
    }
    function choose(name) {
      input.value = name;
      hide();
      suppressRender = true;
      try {
        input.dispatchEvent(new Event('input', { bubbles: true }));
      } catch (err) {
        suppressRender = false;
        if (typeof populateCiFormats === 'function') populateCiFormats();
      }
    }
    function render(query) {
      var q = String(query || '').trim();
      state.items = [];
      state.active = -1;
      menu.innerHTML = '';
      var hits = [];
      if (!q) {
        names.slice(0, 80).forEach(function (n) { hits.push({ name: n, score: 0 }); });
      } else {
        names.forEach(function (n) {
          var s = matchScore(n, q);
          if (s >= 0) hits.push({ name: n, score: s });
        });
        hits.sort(function (a, b) {
          return a.score - b.score || a.name.length - b.name.length || (a.name < b.name ? -1 : 1);
        });
        hits = hits.slice(0, 120);
      }
      if (!hits.length) {
        var empty = document.createElement('li');
        empty.className = 'ci-combo-empty';
        empty.textContent = '未找到匹配词牌，可继续输入或手动填写';
        menu.appendChild(empty);
      }
      hits.forEach(function (h) {
        var alias = D && D.aliases && D.aliases[h.name];
        var li = document.createElement('li');
        li.className = 'ci-combo-item';
        li.setAttribute('role', 'option');
        li.setAttribute('data-name', h.name);
        li.textContent = alias ? h.name + '（别名 → ' + alias + '）' : h.name;
        li.addEventListener('mousedown', function (e) { if (e.preventDefault) e.preventDefault(); });
        li.addEventListener('click', function () { choose(h.name); });
        menu.appendChild(li);
        state.items.push(li);
      });
      show();
    }

    input.addEventListener('focus', function () { render(input.value); });
    input.addEventListener('input', function () {
      if (suppressRender) { suppressRender = false; return; }
      render(input.value);
    });
    input.addEventListener('keydown', function (e) {
      var key = e.key || '';
      if (key === 'ArrowDown' || e.keyCode === 40) {
        if (e.preventDefault) e.preventDefault();
        if (!state.open) render(input.value); else setActive(state.active + 1);
      } else if (key === 'ArrowUp' || e.keyCode === 38) {
        if (e.preventDefault) e.preventDefault();
        if (!state.open) render(input.value); else setActive(state.active - 1);
      } else if (key === 'Enter' || e.keyCode === 13) {
        if (state.open && state.active >= 0 && state.items[state.active]) {
          if (e.preventDefault) e.preventDefault();
          var chosen = state.items[state.active].getAttribute('data-name');
          if (chosen) choose(chosen);
        }
      } else if (key === 'Escape' || e.keyCode === 27) {
        hide();
      }
    });
    document.addEventListener('click', function (e) {
      if (!state.open) return;
      if (wrap.contains && e.target && wrap.contains(e.target)) return;
      hide();
    });

    // 暴露关闭接口：顶层大类切换（键盘 Enter 等非 click 路径）时也要收起弹层，
    // 否则切回词轨后旧联想列表残留在清空后的输入框下。
    wrap._ciComboHide = hide;
    return wrap;
  }

  /* ---------- 词轨 UI：动态注入词牌输入与格式下拉，不改 index.html ----------
   * 词牌/词谱行由顶层大类 track-group=ci 控制显隐；近体/古体时隐藏并清空。
   * 词牌输入用手写 Combo Box（818 牌 + 别名），格式下拉复用 InkDropdown 契约。 */
  function ensureCiUi() {
    var formSel = document.getElementById('poem-form');
    if (!formSel) return;
    if (document.getElementById('ci-tune-row')) return;

    var section = formSel.closest('.input-section') || formSel.parentNode;
    var tuneRow = document.createElement('div');
    tuneRow.className = 'form-row ci-tune-row';
    tuneRow.id = 'ci-tune-row';
    tuneRow.setAttribute('hidden', '');
    var label = document.createElement('label');
    label.className = 'field-label';
    label.setAttribute('for', 'ci-tune-input');
    label.textContent = '词牌';
    var input = document.createElement('input');
    input.id = 'ci-tune-input';
    input.className = 'poem-title-input';
    input.type = 'text';
    input.autocomplete = 'off';
    input.placeholder = '输入词牌名，如：沁园春、清平乐、调笑令';
    tuneRow.appendChild(label);
    // 手写联想组件：保留 input id 与 input 事件，词谱自动选谱逻辑完全不变
    tuneRow.appendChild(buildCiCombo(input));

    var fmtRow = document.createElement('div');
    fmtRow.className = 'form-row ci-format-row';
    fmtRow.id = 'ci-format-row';
    fmtRow.setAttribute('hidden', '');
    var fmtLabel = document.createElement('label');
    fmtLabel.className = 'field-label';
    fmtLabel.setAttribute('for', 'ci-format-select');
    fmtLabel.textContent = '词谱';
    var fmtSel = document.createElement('select');
    fmtSel.id = 'ci-format-select';
    fmtSel.className = 'form-select form-select-pattern';
    fmtRow.appendChild(fmtLabel);
    fmtRow.appendChild(fmtSel);

    // 插到「格律谱」行之后，保持视觉顺序：诗体 / 韵谱 / 格律谱 / 词牌 / 词谱
    var patternRow = document.querySelector('.pattern-row');
    if (patternRow && patternRow.parentNode) {
      patternRow.parentNode.insertBefore(tuneRow, patternRow.nextSibling);
      patternRow.parentNode.insertBefore(fmtRow, tuneRow.nextSibling);
    } else {
      section.appendChild(tuneRow);
      section.appendChild(fmtRow);
    }
    if (window.InkDropdown) window.InkDropdown.mount('ci-format-select');
  }

  /* 顶层大类联动：按大类重建二级体裁、三级句式，控制词牌栏显隐并清空脏数据。
   *  - 近体诗：二级=绝句/律诗，三级=五言/七言，显示韵谱+格律谱，隐藏词牌栏
   *  - 古体诗：二级=五古/七古/杂言（占位），三级隐藏，显示韵谱、隐藏格律谱与词牌栏
   *  - 词：隐藏二级/三级/韵谱/格律谱，显示词牌+词谱栏，并清空非词轨残留 */
  function showRow(el, visible) {
    if (!el || typeof el.setAttribute !== 'function') return;
    if (visible && typeof el.removeAttribute === 'function') el.removeAttribute('hidden');
    else if (!visible) el.setAttribute('hidden', '');
  }
  function fillSelect(sel, opts, keepInk) {
    if (!sel || typeof sel.appendChild !== 'function') return;
    sel.innerHTML = '';
    opts.forEach(function (o) {
      var op = document.createElement('option');
      op.value = o.v; op.textContent = o.t;
      sel.appendChild(op);
    });
    if (window.InkDropdown && keepInk) window.InkDropdown.refresh(sel.id);
  }

  function applyTrackMode() {
    var group = document.getElementById('track-group');
    var formSel = document.getElementById('poem-form');
    var subRow = document.getElementById('subtype-row');
    var subSel = document.getElementById('subtype-select');
    var tuneRow = document.getElementById('ci-tune-row');
    var fmtRow = document.getElementById('ci-format-row');
    var rhymeRow = document.querySelector('.rhyme-row');
    var patternRow = document.querySelector('.pattern-row');
    var formRow = formSel ? formSel.parentNode : null;
    var track = group ? String(group.value || TRACK_JINTAI) : TRACK_JINTAI;
    var isCi = track === TRACK_CI;
    var isGuti = track === TRACK_GUTI;

    // 大类切换一律清空词牌栏脏数据（无论进出词轨），避免上一轨残留词牌名被误用
    var ciInput = document.getElementById('ci-tune-input');
    if (ciInput) {
      ciInput.value = '';
      // 同步收起联想弹层：键盘切换大类不经 document click，旧列表会残留
      var comboWrap = ciInput.parentNode;
      if (comboWrap && typeof comboWrap._ciComboHide === 'function') comboWrap._ciComboHide();
    }
    if (window.InkDropdown) window.InkDropdown.setValue('ci-format-select', '__auto__', true);

    showRow(formRow, !isCi);
    showRow(subRow, !isCi && !isGuti);
    showRow(tuneRow, isCi);
    showRow(fmtRow, isCi);
    showRow(rhymeRow, !isCi);
    showRow(patternRow, !isCi && !isGuti);

    if (isCi) {
      populateCiFormats();
      return;
    }

    // 二级体裁：两个大类都在最顶部提供「系统自动识别（推荐）」并设为默认
    var autoOpt = { v: AUTO_FORM_VALUE, t: AUTO_FORM_LABEL };
    var formOpts = isGuti ? [autoOpt].concat(GUTI_FORMS) :
      [autoOpt, { v: 'jueju', t: '绝句' }, { v: 'lvshi', t: '律诗' }];
    fillSelect(formSel, formOpts, true);
    if (formSel) {
      formSel.value = AUTO_FORM_VALUE;
      if (window.InkDropdown) window.InkDropdown.setValue('poem-form', AUTO_FORM_VALUE, true);
    }

    // 三级句式：近体可见，古体沿用隐藏行，但两个下拉同样带自动项，契约一致
    fillSelect(subSel, [autoOpt, { v: 'wu', t: '五言' }, { v: 'qi', t: '七言' }], true);
    if (subSel) {
      subSel.value = AUTO_FORM_VALUE;
      if (window.InkDropdown) window.InkDropdown.setValue('subtype-select', AUTO_FORM_VALUE, true);
    }
    if (!isGuti) refreshSubtypePattern();
  }

  /* 由顶层大类 + 二级体裁 + 三级句式拼出诗轨 formId（如 jueju-wu）；古体返回其占位 id；词返回哨兵 */
  function currentFormId() {
    var group = document.getElementById('track-group');
    var formSel = document.getElementById('poem-form');
    var subSel = document.getElementById('subtype-select');
    var track = group ? String(group.value || TRACK_JINTAI) : TRACK_JINTAI;
    if (track === TRACK_CI) return CI_FORM_VALUE;
    if (!formSel) return '';
    var base = String(formSel.value || '');
    if (track === TRACK_GUTI) return base;
    // 任一维度选了自动，就交给引擎按字数/句数识别；未选的维度作为候选约束
    if (base === AUTO_FORM_VALUE) return AUTO_FORM_VALUE;
    // 兼容旧调用方直接给完整 formId（如 jueju-wu）：不再拼接三级
    if (/^(jueju|lvshi)-(wu|qi)$/.test(base)) return base;
    var sub = subSel && subSel.value ? String(subSel.value) : 'wu';
    if (sub === AUTO_FORM_VALUE) return AUTO_FORM_VALUE;
    return base ? base + '-' + sub : '';
  }

  /* 自动识别的候选诗体：用户手选了「体裁」或「句式」其中一项时，
   * 自动只在该维度允许的范围内找，避免选了绝句却识别成律诗。 */
  function allowedFormIds() {
    var group = document.getElementById('track-group');
    var formSel = document.getElementById('poem-form');
    var subSel = document.getElementById('subtype-select');
    var track = group ? String(group.value || TRACK_JINTAI) : TRACK_JINTAI;
    var f = formSel ? String(formSel.value || '') : '';
    var s = subSel ? String(subSel.value || '') : '';
    var allGu = ['guti-wu', 'guti-qi', 'guti-za'];
    if (track === TRACK_GUTI) return f === AUTO_FORM_VALUE ? allGu : (f ? [f] : allGu);
    if (track === TRACK_CI) return [];
    var all = ['jueju-wu', 'jueju-qi', 'lvshi-wu', 'lvshi-qi'];
    var autoF = f === AUTO_FORM_VALUE || !f;
    var autoS = s === AUTO_FORM_VALUE || !s;
    if (autoF && autoS) return all;
    if (autoF) return all.filter(function (id) { return id.slice(id.indexOf('-') + 1) === s; });
    if (autoS) return all.filter(function (id) { return id.indexOf(f + '-') === 0; });
    var exact = f + '-' + s;
    return all.indexOf(exact) >= 0 ? [exact] : [];
  }

  /* 二级体裁或三级句式变化时刷新格律谱下拉（近体诗才需要） */
  function refreshSubtypePattern() {
    var id = currentFormId();
    if (id && id !== CI_FORM_VALUE && id.indexOf('guti') !== 0) populatePatternSelect(id);
  }

  /* 按词牌输入填充格式下拉：首项自动选谱，其后列出各体 sketch */
  function populateCiFormats() {
    var sel = document.getElementById('ci-format-select');
    var input = document.getElementById('ci-tune-input');
    var E = window.ScoreEngine;
    if (!sel || !input || !E) return;
    var name = String(input.value || '').trim();
    var auto = document.createElement('option');
    auto.value = E.AUTO_VALUE || '__auto__';
    auto.textContent = '系统自动选谱（推荐）';
    sel.innerHTML = '';
    sel.appendChild(auto);
    var real = E.resolveCiName ? E.resolveCiName(name) : '';
    if (real && E.ciGetFormats) {
      E.ciGetFormats(real).forEach(function (f) {
        var o = document.createElement('option');
        o.value = String(f.idx);
        o.textContent = '第' + (f.idx + 1) + '体 · ' + (f.sketch || f.author || '');
        sel.appendChild(o);
      });
    }
    sel.value = auto.value;
    if (window.InkDropdown) window.InkDropdown.refresh('ci-format-select');
  }

  /* 填充「格律谱」下拉框：首项固定为「系统自动选谱（推荐）」，切换诗体重置为自动模式 */
  function populatePatternSelect(formId) {
    var sel = document.getElementById('pattern-select');
    var Data = window.PoemData;
    if (!sel || !Data) return;
    var autoValue = (window.ScoreEngine && window.ScoreEngine.AUTO_VALUE) || '__auto__';
    var autoFormValue = (window.ScoreEngine && window.ScoreEngine.AUTO_FORM_VALUE) || '__auto__';
    var autoOpt = document.createElement('option');
    autoOpt.value = autoValue;
    autoOpt.textContent = '系统自动选谱（推荐）';
    autoOpt.selected = true;

    sel.innerHTML = '';
    if (formId === autoFormValue) {
      // 诗体尚未识别：谱式只保留自动项，评分后按识别结果再填
      sel.appendChild(autoOpt);
      sel.value = autoValue;
      patternManual = false;
      lastAutoPatternId = '';
      if (window.InkDropdown) window.InkDropdown.refresh('pattern-select');
      return;
    }

    var variants = Data.getPatternVariants(formId);
    sel.appendChild(autoOpt);

    variants.forEach(function (v) {
      var opt = document.createElement('option');
      opt.value = v.id;
      opt.textContent = v.variantName || v.label;
      sel.appendChild(opt);
    });
    sel.value = autoValue;
    patternManual = false;
    lastAutoPatternId = '';
    if (window.InkDropdown) window.InkDropdown.refresh('pattern-select');
  }

  /* 古体提交：调用 guScore 宽松口径；结构错误单独渲染，成功复用 applyResult */
  function handleGuSubmit(input, resultContent, formId, explicitTitle) {
    var E = window.ScoreEngine;
    if (!E || !E.guScore) return;
    var raw = E.guScore(input.value, formId, { allowedForms: allowedFormIds() });
    if (raw._status === 'error') {
      lastResult = null;
      resultContent.innerHTML = '';
      var err = document.createElement('div');
      err.className = 'result-structure-error';
      if (String(raw.message || '').indexOf('【格式错误】') === 0) {
        appendLead(err, '【格式错误】', String(raw.message).slice('【格式错误】'.length));
      } else {
        err.textContent = raw.message || '检测失败';
      }
      resultContent.appendChild(err);
      return;
    }
    if (explicitTitle) raw.title = explicitTitle;
    applyResult(E.arbitrate(raw));
  }

  /* 词轨提交：读词牌输入 + 格式选择，调用 ciScore；结构错误单独渲染，成功则复用 applyResult */
  function handleCiSubmit(input, resultContent, explicitTitle) {
    var E = window.ScoreEngine;
    var tuneInput = document.getElementById('ci-tune-input');
    var fmtSel = document.getElementById('ci-format-select');
    if (!E || !E.ciScore || !tuneInput) return;
    var name = String(tuneInput.value || '').trim();
    if (!name) {
      resultContent.innerHTML = '<p class="result-placeholder">请先填写词牌名（如：沁园春）。</p>';
      return;
    }
    var fmtId = fmtSel ? String(fmtSel.value || '') : '';
    var raw = E.ciScore(input.value, name, { patternId: fmtId });
    if (raw._status === 'error') {
      lastResult = null;
      resultContent.innerHTML = '';
      var err = document.createElement('div');
      err.className = 'result-structure-error';
      if (String(raw.message || '').indexOf('【格式错误】') === 0) {
        appendLead(err, '【格式错误】', String(raw.message).slice('【格式错误】'.length));
      } else {
        err.textContent = raw.message || (raw.patternSelection && raw.patternSelection.reason) || '检测失败';
      }
      resultContent.appendChild(err);
      return;
    }
    if (explicitTitle) raw.title = explicitTitle;
    // 词轨格式选定后，回写格式下拉为实际采用的体（自动选谱时不改）
    if (fmtSel && raw.patternSelection && raw.patternSelection.source === 'auto' &&
        raw.ci && raw.ci.formatIndex != null) {
      var autoVal = E.AUTO_VALUE || '__auto__';
      if (window.InkDropdown) window.InkDropdown.setValue('ci-format-select', autoVal, true);
      else fmtSel.value = autoVal;
    }
    applyResult(E.arbitrate(raw));
  }

  function handleSubmit() {
    var input = document.getElementById('poem-input');
    var formSelect = document.getElementById('poem-form');
    var resultContent = document.getElementById('result-content');
    if (!input || !formSelect || !resultContent) return;

    var Engine = window.ScoreEngine;
    var titleEl = document.getElementById('poem-title');
    var explicitTitle = titleEl && titleEl.value ? String(titleEl.value).trim() : '';
    var rawText = String(input.value || '');
    var resolvedTitle = explicitTitle;
    var bodyText = rawText;
    var formId = currentFormId();
    var allowedForms = allowedFormIds();
    var group = document.getElementById('track-group');
    var track = group ? String(group.value || TRACK_JINTAI) : TRACK_JINTAI;

    // ---- 词轨分支：按词牌检测，走 ScoreEngine.ciScore，不触碰诗轨判定 ----
    if (formId === CI_FORM_VALUE || track === TRACK_CI) {
      handleCiSubmit(input, resultContent, resolvedTitle);
      return;
    }

    // ---- 古体诗分支：宽松口径检测，不误用近体格律谱 ----
    if (track === TRACK_GUTI || formId.indexOf('guti') === 0) {
      handleGuSubmit(input, resultContent, formId, resolvedTitle);
      return;
    }

    // 独立诗题框为空时，才尝试从正文首行兜底剥离标题；判定权在「剥离后是否完全合规」
    if (!explicitTitle && Engine.extractTitleFromText) {
      var extracted = Engine.extractTitleFromText(bodyText, formId, allowedForms);
      if (extracted && extracted.stripped) {
        resolvedTitle = extracted.title;
        bodyText = extracted.bodyText;
        if (titleEl) titleEl.value = resolvedTitle;
        input.value = bodyText;
      }
    }

    // 正文解析只处理诗句：标题剥离与结构校验共用同一份 lines
    var lines = Engine.splitLines(bodyText);
    if (!lines.length) {
      resultContent.innerHTML = '<p class="result-placeholder">请先输入诗句。</p>';
      return;
    }

    // 结构校验：诗体与句数/字数不匹配时拦截，不进入平仄比对与打分
    var check = Engine.validateStructure(lines, formId, allowedForms);
    if (check && !check.ok) {
      lastResult = null;
      resultContent.innerHTML = '';
      var err = document.createElement('div');
      err.className = 'result-structure-error';
      if (String(check.message).indexOf('【格式错误】') === 0) {
        appendLead(err, '【格式错误】', String(check.message).slice('【格式错误】'.length));
      } else {
        err.textContent = check.message;
      }
      resultContent.appendChild(err);

      // 连写只提示、不自动拆字，引导用户改用诗题框
      if (!explicitTitle && Engine.titleConcatHint) {
        var hintText = Engine.titleConcatHint(rawText, formId, allowedForms);
        if (hintText) {
          var hint = document.createElement('p');
          hint.className = 'result-title-hint';
          hint.textContent = hintText;
          resultContent.appendChild(hint);
        }
      }
      return;
    }

    // 自动选谱：四种正格谱都试算一遍，取完整度最高者；手动选谱时尊重用户选择
    var patternSel = document.getElementById('pattern-select');
    var autoValue = Engine.AUTO_VALUE || '__auto__';
    var rawPatternId = patternSel ? String(patternSel.value || '') : '';
    var manualId = (patternManual && rawPatternId && rawPatternId !== autoValue) ? rawPatternId : '';
    var chosen = Engine.selectPattern(lines, formId, manualId, allowedForms);
    var chosenPattern = chosen.pattern || window.PoemData.getPattern(formId);

    // 自动模式保持「系统自动选谱（推荐）」选中，具体谱式在结果提示行说明
    if (patternSel && !manualId && patternSel.value !== autoValue) {
      if (window.InkDropdown) window.InkDropdown.setValue('pattern-select', autoValue, true);
      else patternSel.value = autoValue;
    }
    var scored = Engine.score(lines, formId, { patternId: chosenPattern.id });
    scored.patternSelection = chosen;
    if (resolvedTitle) scored.title = resolvedTitle;

    // 自动诗体：识别成功后按具体诗体刷新谱式列表，但保持「自动选谱」选中
    if (scored.autoForm && scored.formId && patternSel) {
      populatePatternSelect(scored.formId);
    }
    lastAutoPatternId = chosenPattern.id;

    applyResult(Engine.arbitrate(scored));
  }

  /* 应用一份检测结果（供首次检测与修改页返回重算共用） */
  function applyResult(raw, meta) {
    lastResult = raw;
    renderResult(raw, meta);
  }

  function bindSubmit() {
    var btn = document.getElementById('submit-btn');
    if (btn) btn.addEventListener('click', handleSubmit);
  }

  /* 诗魂赏析预留接口：暂不接入大模型，只渲染待激活占位。
   * 后续接入时把 available 置 true 并替换 render 即可，主界面无需改结构。 */
  window.SoulApp = {
    available: false,
    render: function (host, result) {
      if (!host) return;
      // 未接入 AI 前不显示任何占位文案；容器为空时由 CSS :empty 自动隐藏。
      // 未来接入时只需在此写入赏析内容，容器与样式会自动恢复显示。
      host.innerHTML = '';
    }
  };

  /* 供模块④读取当前结果；不在此处绑定逐句点击 */
  window.MainView = {
    getResult: function () { return lastResult; },
    applyResult: applyResult,
    getPatternSelection: function () {
      var sel = document.getElementById('pattern-select');
      return { manual: patternManual, value: sel ? sel.value : '', autoId: lastAutoPatternId };
    },
    populatePatternSelect: populatePatternSelect,
    getAnnotatedPoem: function () {
      var el = document.querySelector('.annotated-poem');
      return el || null;
    }
  };

  window.DetectView = {
    reset: resetDetect,
    getResult: function () { return lastResult; }
  };

  /* 单文档架构：视图 DOM 常驻，来回切页不销毁，无需快照恢复。
   * 仅在回主菜单时按既定策略清空检测页，下次进入是全新检测。 */
  function resetDetect() {
    var poem = document.getElementById('poem-input');
    var title = document.getElementById('poem-title');
    var result = document.getElementById('result-content');
    if (poem) poem.value = '';
    if (title) title.value = '';
    if (result) result.innerHTML = '<p class="result-placeholder">检测结果将在此显示，内容较长时可滚动查看。</p>';
    lastResult = null;
    patternManual = false;
    lastAutoPatternId = '';
    var autoValue = (window.ScoreEngine && window.ScoreEngine.AUTO_VALUE) || '__auto__';
    var groupEl = document.getElementById('track-group');
    if (window.InkDropdown) {
      window.InkDropdown.setValue('track-group', TRACK_JINTAI, true);
      window.InkDropdown.setValue('rhyme-select', 'xinyun', true);
    } else {
      if (groupEl) groupEl.value = TRACK_JINTAI;
      var r = document.getElementById('rhyme-select');
      if (r) r.value = 'xinyun';
    }
    if (window.PoemData && window.PoemData.setRhymeSystem) window.PoemData.setRhymeSystem('xinyun');
    applyTrackMode();
    var ciInput = document.getElementById('ci-tune-input');
    if (ciInput) ciInput.value = '';
    populatePatternSelect(currentFormId() || 'jueju-wu');
    populateCiFormats();
    if (window.InkDropdown) window.InkDropdown.setValue('pattern-select', autoValue, true);
    var soul = document.getElementById('soul-appreciation');
    if (soul) soul.innerHTML = ''; // 诗魂赏析接口保留，未接入前不显示占位
    var viewEdit = document.getElementById('view-edit');
    var viewMain = document.getElementById('view-main');
    if (viewEdit) viewEdit.setAttribute('hidden', '');
    if (viewMain) viewMain.removeAttribute('hidden');
  }

  function init() {
    renderDecor();
    bindSubmit();
    ensureCiUi();

    // 水墨风自定义下拉框：保留原生 select 的 value / change 契约
    if (window.InkDropdown) {
      window.InkDropdown.mount('track-group');
      window.InkDropdown.mount('poem-form');
      window.InkDropdown.mount('subtype-select');
      window.InkDropdown.mount('pattern-select');
      window.InkDropdown.mount('rhyme-select');
    }

    // 韵谱切换：同步到双轨引擎；若已有检测结果则按新韵谱立即重算
    var rhymeEl = document.getElementById('rhyme-select');
    if (rhymeEl) {
      var Data = window.PoemData;
      if (Data && Data.getRhymeSystem) rhymeEl.value = Data.getRhymeSystem();
      if (window.InkDropdown) window.InkDropdown.refresh('rhyme-select');
      rhymeEl.addEventListener('change', function () {
        var sys = String(rhymeEl.value || 'xinyun');
        if (window.PoemData && window.PoemData.setRhymeSystem) window.PoemData.setRhymeSystem(sys);
        if (lastResult && lastResult.lines && lastResult.lines.length) handleSubmit();
      });
    }

    // 顶层大类变化：重建二级/三级、切换显隐、清空非当前轨的脏数据
    var groupEl = document.getElementById('track-group');
    if (groupEl) groupEl.addEventListener('change', applyTrackMode);

    var formEl = document.getElementById('poem-form');
    if (formEl) formEl.addEventListener('change', refreshSubtypePattern);

    var subEl = document.getElementById('subtype-select');
    if (subEl) subEl.addEventListener('change', refreshSubtypePattern);

    // 初始态：按默认大类（近体诗）重建联动并填谱
    applyTrackMode();
    populatePatternSelect(currentFormId() || 'jueju-wu');

    var patternSel = document.getElementById('pattern-select');
    if (patternSel) {
      patternSel.addEventListener('change', function () { patternManual = true; });
    }
    var ciInput = document.getElementById('ci-tune-input');
    if (ciInput) ciInput.addEventListener('input', populateCiFormats);
    var ciFmt = document.getElementById('ci-format-select');
    if (ciFmt) ciFmt.addEventListener('change', function () { patternManual = true; });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
