/* 微科普 Tooltip：术语小字典 + 双端交互（桌面悬停 / 点击定格）
 *   - 纯前端，无第三方依赖；事件委托，支持动态生成的 ⓘ 图标
 *   - 点击图标定格后，点页面任意其他区域或按 Esc 才关闭
 *   - 动画与样式见 css/style.css 的 .tip-icon / .tip-pop
 */
(function (global) {
  'use strict';

  /* 通俗解释字典。中文键为主，英文别名为同一对象的引用，便于代码里取用。 */
  var tooltipDict = {
    /* 核心词条只留一句话简述，完整解释放知识库；「了解详情」由下方 DETAIL_ANCHORS 联动 */
    '一三五不论': {
      title: '一三五不论',
      lines: [
        '释义：五言第1、3字，七言第1、3、5字平仄较松，只提示、不减格律完整度。'
      ]
    },
    '孤平': {
      title: '孤平',
      lines: [
        '释义：押平声韵句除韵字外只剩一个平声，按当前韵谱检查，一处减 5%。'
      ]
    },
    '三平调': {
      title: '三平调',
      lines: [
        '释义：句末连着三个平声，近体诗须避开，发现一处减 5%。'
      ]
    },
    '拗救': {
      title: '拗救',
      lines: [
        '释义：不合谱为「拗」，同句或对句补回为「救」；系统只提示、不减格律完整度。'
      ]
    },
    '失对': {
      title: '失对',
      lines: [
        '释义：同联上下句关键位完全相同，每联减 3%。'
      ]
    },
    '失粘': {
      title: '失粘',
      lines: [
        '释义：上联下句与下联上句关键位不同，每处减 3%。'
      ]
    },
    '粘对': {
      title: '粘对（失对 / 失粘）',
      lines: [
        '释义：同联要「对」、联间要「粘」；失对每联减 3%，失粘每处减 3%。'
      ]
    },
    '押韵·中华新韵': {
      title: '押韵·中华新韵',
      lines: [
        '释义：按中华新韵十四韵部逐字查表核对韵脚，不用拼音尾韵近似；一处不合减 10%，查无此字则未判定、不减格律完整度。'
      ]
    },
    '押韵·平水韵': {
      title: '押韵·平水韵',
      lines: [
        '释义：按平水韵一百零六韵部查表核对，入声字归仄、不能作平声韵脚；一处不合减 10%，查无此字则未判定、不减格律完整度。'
      ]
    },
    '三仄尾': {
      title: '三仄尾',
      lines: [
        '释义：白脚句末三字全是仄声，近体诗须避开；每句减 3%，未定字只提示、不减格律完整度。'
      ]
    },
    '重字': {
      title: '重字',
      lines: [
        '释义：全篇同字重复，韵脚重复也算；每处减 2%，紧邻叠字按修辞处理、不减格律完整度。'
      ]
    },
    '撞韵': {
      title: '撞韵',
      lines: [
        '释义：白脚末字与韵脚同韵系、平仄相反，读来粘滞；每处减 3%。'
      ]
    },
    '连韵': {
      title: '连韵',
      lines: [
        '释义：相邻两个韵脚同字或同音，听觉黏连；每处减 2%，中间隔一韵脚则不算。'
      ]
    },
    '挤韵': {
      title: '挤韵',
      lines: [
        '释义：句中堆砌与韵脚同韵系的字，一句内达 2 个才判违规、减 3%；仅 1 个只提示、不减格律完整度。'
      ]
    },
    '合掌': {
      title: '合掌',
      lines: [
        '释义：一联上下句对应位置词义同或近，系统只报疑似、不减格律完整度，请自行核对。'
      ]
    },
    '入声与平水韵': {
      title: '入声与平水韵',
      lines: [
        '释义：平水韵查表判平仄，入声字一律归仄；新韵按普通话声调，部分入声字会读成平声。'
      ]
    },
    '多音字读音集合': {
      title: '多音字读音集合',
      lines: [
        '释义：约 16% 常用字平仄两读；本系统取常用读音标「多」，你可在修改页手动指定。'
      ]
    },
    '对仗': {
      title: '对仗',
      lines: [
        '要求：律诗颔联、颈联两两相对；绝句不要求，系统只做浅层判断。'
      ]
    },
    '仄起': {
      title: '仄起',
      lines: [
        '「起」说的是第一句：第一句第 2 个字是仄声，就叫仄起。',
        '比如「仄仄平平仄」，第 2 字「仄」是仄声，属于仄起句。'
      ]
    },
    '平起': {
      title: '平起',
      lines: [
        '「起」说的是第一句：第一句第 2 个字是平声，就叫平起。',
        '比如「平平平仄仄」，第 2 字「平」是平声，属于平起句。'
      ]
    },
    '首句入韵': {
      title: '首句入韵',
      lines: [
        '指诗的第一句结尾也押韵：最后一个字是平声，并和后面各句的韵脚同韵。',
        '选这种谱式时，第一句末字也要参加押韵检查。'
      ]
    },
    '首句不入韵': {
      title: '首句不入韵',
      lines: [
        '指诗的第一句结尾不押韵：最后一个字是仄声，不需要和后面的韵脚同韵。',
        '选这种谱式时，只检查后面各句的韵脚，首句末字按平仄谱比对。'
      ]
    },
    '仄起·首句不入韵': {
      title: '仄起·首句不入韵',
      lines: [
        '仄起：第一句第 2 个字是仄声。',
        '首句不入韵：第一句结尾不押韵，末字是仄声，不必和后面的韵脚同韵。'
      ]
    },
    '仄起·首句入韵': {
      title: '仄起·首句入韵',
      lines: [
        '仄起：第一句第 2 个字是仄声。',
        '首句入韵：第一句结尾也押韵，末字是平声，且和后面的韵脚同韵。'
      ]
    },
    '平起·首句不入韵': {
      title: '平起·首句不入韵',
      lines: [
        '平起：第一句第 2 个字是平声。',
        '首句不入韵：第一句结尾不押韵，末字是仄声，不必和后面的韵脚同韵。'
      ]
    },
    '平起·首句入韵': {
      title: '平起·首句入韵',
      lines: [
        '平起：第一句第 2 个字是平声。',
        '首句入韵：第一句结尾也押韵，末字是平声，且和后面的韵脚同韵。'
      ]
    },

    /* ---- 古体诗：宽松口径（只查押韵 / 齐言 / 通用诗病）---- */
    '古体诗宽松口径': {
      title: '古体诗宽松口径',
      lines: [
        '释义：古体诗没有固定平仄谱，只核对押韵（含换韵）、齐言字数与通用诗病三项。',
        '边界：粘对、孤平、三平三仄、对仗是近体诗规则，古体一律不查。'
      ]
    },
    '古体押韵规则': {
      title: '古体押韵规则',
      lines: [
        '释义：偶句押韵，首句与奇句也可入韵；仄韵合法，换韵后每段自立基准。',
        '系统：押韵严格按你上方选择的韵谱核对——新韵按十四部查表，平水按韵系通押；孤韵只提示，查无字未判定、不减格律完整度。'
      ]
    },
    '邻韵通押与平水韵系': {
      title: '邻韵通押与平水韵系',
      lines: [
        '释义：古体允许邻韵通押。仅当选「平水韵」时，系统把平水韵部归入韵系，同系的邻韵按通押处理。',
        '边界：选「中华新韵」时按十四部严格查表，不借平水韵系放宽；近体诗仍须同一韵部一押到底。'
      ]
    },
    '古体齐言与杂言': {
      title: '古体齐言与杂言',
      lines: [
        '释义：五古每句五字、七古每句七字，称齐言；杂言句长不齐，只要求每句至少一字。',
        '系统：齐言字数不合会拦截检测；杂言不校字数，改由押韵与诗病两项计入百分比。'
      ]
    },
    '古体通用诗病口径': {
      title: '古体通用诗病口径',
      lines: [
        '释义：重字、连韵每处各减 2%；合掌只报疑似，不减格律完整度。',
        '系统：偶句与入韵奇句都参与连韵比对；近体的撞韵、挤韵与三仄尾在古体不减格律完整度。'
      ]
    },
    '未判定不减格律完整度': {
      title: '未判定不减格律完整度',
      lines: [
        '释义：字不在韵字表或平仄表里时，系统标「未判定」并跳过该项比对。',
        '原则：宁可少判，不猜读音、不误减格律完整度。'
      ]
    },

    /* ---- 词：按词谱字位流 + 词林正韵---- */
    '词牌与词谱': {
      title: '词牌与词谱',
      lines: [
        '释义：词牌是曲调名，同一词牌常有体格多体；系统内置正名与别名（如调笑令即古调笑）。',
        '选谱：默认按字数筛出可行体格并自动择优；也可在词牌栏下方手动指定体。'
      ]
    },
    '词林正韵十九部': {
      title: '词林正韵十九部',
      lines: [
        '释义：词林正韵把韵字分为十九部，系统按字查部，不用普通话韵母近似。',
        '判定：同部才算押韵；串韵每处减 10%，查无字未判定、不减格律完整度。'
      ]
    },
    '词谱标记读法': {
      title: '词谱标记读法',
      lines: [
        '释义：谱中「平/仄/中」是每字要求，「中」表示平仄皆可；斜杠后的句、韵、读、换是节奏标记。',
        '界符：「^」表示换阕；换韵处韵脚另立基准韵部。'
      ]
    },
    '词牌领字说明': {
      title: '词牌领字说明',
      lines: [
        '释义：领字位于句首，领起下文，本身平仄较自由，常见于慢词长调。',
        '系统：high（经典词作逐字核对）跳过平仄；medium（规律推断）只放宽为「中」并提示，不跳过节奏、不减格律完整度。'
      ]
    },
    '词林多音字判定': {
      title: '词林多音字判定',
      lines: [
        '释义：同一字在词林正韵中可有平、仄多读；判定时只要存在一个读音满足谱字要求即通过。',
        '边界：只用韵书的平仄与韵部参与判定，拼音仅作展示；词轨与诗轨字表完全隔离。'
      ]
    },
    '词体押韵分段': {
      title: '词体押韵分段',
      lines: [
        '释义：词按阕界与换韵标记分段，每段取第一个可识别韵脚为基准，段内逐韵脚核对。',
        '系统：串韵每处减 10%；段间换韵合法，查无字未判定、不减格律完整度。'
      ]
    },
    '词体无硬性对仗': {
      title: '词体无硬性对仗',
      lines: [
        '释义：词没有律诗那样的固定对仗要求，对偶多为修辞选择而非硬性格律。',
        '系统：对仗维度记满 20%、不减格律完整度，与近体律诗的判定口径不同。'
      ]
    },
    '词牌平仄合谱': {
      title: '词牌平仄合谱',
      lines: [
        '释义：按词谱逐字位比对平仄，「中」位不比对，领字按放宽策略处理。',
        '系统：不合谱每处减 2%；多音字存在一个读音满足即通过，查无字跳过。'
      ]
    }
  };

  var aliases = {
    yisanwu: '一三五不论', guping: '孤平', sanping: '三平调',
    aojiu: '拗救', shidui: '失对', shinian: '失粘',
    niandui: '粘对', duizhang: '对仗',
    zeqi: '仄起', pingqi: '平起',
    shoururun: '首句入韵', shouruburun: '首句不入韵'
  };
  Object.keys(aliases).forEach(function (k) { tooltipDict[k] = tooltipDict[aliases[k]]; });
  global.tooltipDict = tooltipDict;

  /* 需要「了解详情」的词条 → 知识库章节锚点。按 title 匹配，兼容英文别名入口。 */
  var DETAIL_ANCHORS = {
    '一三五不论': 'yisanwu',
    '粘对（失对 / 失粘）': 'niandui',
    '失对': 'niandui',
    '失粘': 'niandui',
    '孤平': 'guping',
    '三平调': 'sanping',
    '拗救': 'aojiu',
    '对仗': 'duizhang',
    '押韵·中华新韵': 'rhyme-xinyun',
    '押韵·平水韵': 'rhyme-pingshui',
    '三仄尾': 'bing-sanyewei',
    '重字': 'bing-chongzi',
    '撞韵': 'bing-zhuangyun',
    '连韵': 'bing-lianyun',
    '挤韵': 'bing-jiyun',
    '合掌': 'bing-hezhang',
    '入声与平水韵': 'rusheng',
    '多音字读音集合': 'duoyin',
    '特拗（鲤鱼翻波）': 'teao',
    '对仗的判定边界': 'duizhang-boundary',
    '名家用拗案例': 'mingjia',
    /* 古体诗专题 */
    '古体诗宽松口径': 'gu-kuansong',
    '古体押韵规则': 'gu-yayun',
    '邻韵通押与平水韵系': 'gu-linyun',
    '古体齐言与杂言': 'gu-qiyan',
    '古体通用诗病口径': 'gu-shibing',
    '未判定不减格律完整度': 'weipanding',
    /* 词学专题 */
    '词牌与词谱': 'ci-cipai',
    '词林正韵十九部': 'ci-cilin',
    '词谱标记读法': 'ci-biaoji',
    '词牌领字说明': 'ci-lingzi',
    '词林多音字判定': 'ci-duoyin',
    '词体押韵分段': 'ci-yayun',
    '词体无硬性对仗': 'ci-duizhang',
    '词牌平仄合谱': 'ci-pingze'
  };

  var pop = null, popTitle = null, popBody = null, detailBtn = null;
  var pinned = false, currentIcon = null;

  function ensurePop() {
    if (pop) return pop;
    pop = document.createElement('div');
    pop.className = 'tip-pop';
    pop.setAttribute('role', 'tooltip');

    popTitle = document.createElement('div');
    popTitle.className = 'tip-pop-title';
    popBody = document.createElement('div');
    popBody.className = 'tip-pop-body';
    pop.appendChild(popTitle);
    pop.appendChild(popBody);

    // 一句话简述下方的详情入口；悬停态浮层不可点击，点 ⓘ 定格后才可操作
    detailBtn = document.createElement('button');
    detailBtn.type = 'button';
    detailBtn.className = 'tip-detail';
    detailBtn.textContent = '了解详情 →';
    detailBtn.style.display = 'none';
    detailBtn.addEventListener('click', function (e) {
      e.stopPropagation();
      var anchor = pop.getAttribute('data-anchor');
      if (anchor && global.FrameBridge && global.FrameBridge.go) {
        global.FrameBridge.go('knowledge', anchor);
      }
      unpin();
    });
    pop.appendChild(detailBtn);
    document.body.appendChild(pop);
    return pop;
  }

  function getIcon(target) {
    if (!target || !target.closest) return null;
    return target.closest('.tip-icon');
  }

  function renderContent(key) {
    var data = tooltipDict[key] || tooltipDict[String(key).trim()];
    if (!data) return false;
    ensurePop();
    popTitle.textContent = data.title || String(key);
    var anchor = DETAIL_ANCHORS[data.title] || DETAIL_ANCHORS[key] || '';
    if (anchor && detailBtn) {
      pop.setAttribute('data-anchor', anchor);
      // 显式设为 block：清空内联样式会被 .tip-pop .tip-detail{display:none} 覆盖，按钮永远不显示
      detailBtn.style.display = 'block';
    } else {
      pop.removeAttribute('data-anchor');
      if (detailBtn) detailBtn.style.display = 'none';
    }
    popBody.innerHTML = '';
    data.lines.forEach(function (line) {
      var row = document.createElement('div');
      row.className = 'tip-line';
      // 形如「释义：…」的行拆成加粗标签 + 正文；无冒号的老词条保持纯文本
      var m = /^([^：]{1,8})：\s*/.exec(line);
      if (m) {
        var label = document.createElement('strong');
        label.className = 'tip-label';
        label.textContent = m[1] + '：';
        row.appendChild(label);
        row.appendChild(document.createTextNode(line.slice(m[0].length)));
      } else {
        row.appendChild(document.createTextNode(line));
      }
      popBody.appendChild(row);
    });
    return true;
  }

  function position(icon) {
    if (!pop || !icon || !icon.getBoundingClientRect) return;
    var rect = icon.getBoundingClientRect();
    var pw = pop.offsetWidth || 280;
    var ph = pop.offsetHeight || 110;
    var vw = (global.innerWidth || document.documentElement.clientWidth || 800);
    var vh = (global.innerHeight || document.documentElement.clientHeight || 600);

    var left = rect.left + rect.width / 2 - pw / 2;
    if (left < 8) left = 8;
    if (left + pw > vw - 8) left = Math.max(8, vw - pw - 8);

    var top = rect.top - ph - 10;
    if (top < 8) top = rect.bottom + 10;
    if (top + ph > vh - 8) top = Math.max(8, vh - ph - 8);

    pop.style.left = Math.round(left) + 'px';
    pop.style.top = Math.round(top) + 'px';
  }

  function show(icon) {
    var key = icon.getAttribute('data-tip');
    if (!renderContent(key)) return;
    currentIcon = icon;
    icon.classList.add('is-active');
    position(icon);
    // 先量尺寸再显示，保证首次弹出也有回弹动画
    pop.classList.add('is-visible');
    pop.setAttribute('aria-hidden', 'false');
  }

  function hideNow() {
    if (!pop) return;
    pop.classList.remove('is-visible');
    pop.setAttribute('aria-hidden', 'true');
    if (currentIcon && currentIcon.classList) currentIcon.classList.remove('is-active');
    currentIcon = null;
  }

  function unpin() {
    pinned = false;
    if (pop) pop.classList.remove('is-pinned');
    hideNow();
  }

  document.addEventListener('mouseover', function (e) {
    var icon = getIcon(e.target);
    if (icon && !pinned) show(icon);
  });
  document.addEventListener('mouseout', function (e) {
    var icon = getIcon(e.target);
    if (icon && !pinned && currentIcon === icon) hideNow();
  });
  document.addEventListener('click', function (e) {
    if (pop && pop.contains && pop.contains(e.target)) return;
    var icon = getIcon(e.target);
    if (icon) {
      e.stopPropagation();
      if (pinned && currentIcon === icon) { unpin(); return; }
      pinned = true;
      if (pop) pop.classList.add('is-pinned');
      show(icon);
      return;
    }
    // 点击其他任意区域：定格消失
    if (pinned) unpin();
  });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' || e.keyCode === 27) {
      if (pinned) unpin();
      else hideNow();
    }
  });
  document.addEventListener('focusin', function (e) {
    var icon = getIcon(e.target);
    if (icon && !pinned) show(icon);
  });
  document.addEventListener('focusout', function (e) {
    var icon = getIcon(e.target);
    if (icon && !pinned && currentIcon === icon) hideNow();
  });
  if (typeof global.addEventListener === 'function') {
    global.addEventListener('scroll', function () {
      if (pop && pop.classList.contains('is-visible') && currentIcon) position(currentIcon);
    }, true);
    global.addEventListener('resize', function () {
      if (pop && pop.classList.contains('is-visible') && currentIcon) position(currentIcon);
    });
  }

  global.Tooltip = {
    dict: tooltipDict,
    show: show,
    hide: hideNow,
    unpin: unpin,
    isPinned: function () { return pinned; },
    getElement: function () { return pop; }
  };
})(window);
