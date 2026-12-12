/* ==========================================================================
   敬新 · 歌词操作台 —— 主脚本
   单个 IIFE，'use strict'，无依赖、无构建。
   目录
     1  段落类型定义    TYPES / TYPE_MAP / 版本容量 / 存储键 / 预设
     2  DOM            所有元素引用集中在此
     3  状态           默认状态、读写存档
     4  小工具         toast、统计、段落取值、通用节点操作
     5  01 段落内容卡  渲染卡片、双栏/三栏对照、拖拽排序、高度拖条
     6  02 段落结构    预设套用与高亮、结构列表
     7  Bridge 定位追加
     8  Pre-Verse 单 / 双
     9  03 完整歌词    选项、稿纸渲染、导出拼接
    10  复制 / 下载 / 重置
    11  撤销 / 重做
    12  导入歌词       整首歌词拆回 01 / 02
    13  作者 / 作品名  内联输入的读写与显隐
    14  初始化         绑定事件、恢复存档
   ========================================================================== */
(function(){
  'use strict';

  /* ===== 1 段落类型定义 ===== */
  /* cap：这个类型能开几版（1＝只有 v1，2＝可开 v2，3＝可开 v3） */
  var TYPES = [
    {id:'intro',     label:'Intro',      cn:'前奏', tag:'#7a8794', ink:'#666c73', cap:1, noInput:true, emptyTip:'（前奏，无需填写）'},
    {id:'preverse',  label:'Pre-Verse',  cn:'预主歌',    tag:'#8ba0b0', ink:'#5b6f7d', cap:2, ph:'进入主歌之前的铺垫'},
    {id:'verse',     label:'Verse',      cn:'主歌',      tag:'#9ab6cb', ink:'#4d6a82', cap:3, ph:'叙事与铺陈，交代场景与情绪'},
    {id:'prechorus', label:'Pre-Chorus', cn:'预副歌',    tag:'#cf9870', ink:'#9a5a2e', cap:3, ph:'把情绪往上顶的过渡句'},
    {id:'chorus',    label:'Chorus',     cn:'副歌',      tag:'#e0a63f', ink:'#a3741a', cap:3, ph:'记忆点、核心情绪与重复句'},
    {id:'interlude', label:'Interlude',  cn:'间奏',      tag:'#a3aab1', ink:'#586066', cap:1, noInput:true, emptyTip:'（间奏，无需填写）'},
    {id:'bridge',    label:'Bridge',     cn:'桥/特殊段落', tag:'#88b39b', ink:'#3f6d55', cap:3, ph:'视角、节奏或情绪的转折'},
    {id:'outro',     label:'Outro',      cn:'尾奏/结尾', tag:'#7a8794', ink:'#666c73', cap:1, ph:'收束、回响或余韵'}
  ];
  var TYPE_MAP = {};
  TYPES.forEach(function(t){ TYPE_MAP[t.id] = t; });

  var STORE_KEY = 'lyric-section-merger:v4';
  var LEGACY_KEYS = ['lyric-section-merger:v3', 'lyric-section-merger:v2', 'lyric-section-merger:v1'];
  var MAX_SECTIONS = 24;
  var AUTHOR_DEFAULT = 'BJ_Xin白敬新';

  /* 三套预设：经典＝最简结构，完全＝13 段（多 Pre-Chorus 与桥后副歌），空白＝0 段；
     前两套第一段 [Verse] 前都带一段带锁的 [Pre-Verse]（＝默认单），选双时再补第二段。
     导入由顶栏「导入歌词」生成：导入出来的段落整份锁死，不可拖动、不可删 */
  var PRESETS = {
    full:    ['intro','preverse','verse','prechorus','chorus','interlude','verse','prechorus','chorus','bridge','prechorus','chorus','outro'],
    classic: ['intro','preverse','verse','chorus','interlude','verse','chorus','bridge','chorus','outro'],
    import:  []
  };
  /* 版本容量统一从 TYPES.cap 读，不再各存一张表 */
  function canDual(type){ var t = TYPE_MAP[type]; return !!t && t.cap >= 2; }
  function canThird(type){ var t = TYPE_MAP[type]; return !!t && t.cap >= 3; }

  /* ===== 2 DOM ===== */
  var elContent = document.getElementById('contentList');
  var elList = document.getElementById('structureList');
  var elBridgeVerseNth = document.getElementById('bridgeVerseNth');
  var elBridgeAddVerse = document.getElementById('bridgeAddVerse');
  var elBridgePCNth = document.getElementById('bridgePCNth');
  var elBridgeAddPC = document.getElementById('bridgeAddPC');
  var elBridgeChorusNth = document.getElementById('bridgeChorusNth');
  var elBridgeAddChorus = document.getElementById('bridgeAddChorus');
  var elBridgeTools = document.getElementById('bridgeTools');
  var elPvTools = document.getElementById('pvTools');
  var elPvTipI = document.getElementById('pvTipI');
  var elPvSingle = document.getElementById('pvSingle');
  var elPvDual = document.getElementById('pvDual');
  var elEmpty = document.getElementById('structureEmpty');
  var elBtnImport = document.getElementById('btnImport');
  var elSheet = document.getElementById('lyricSheet');
  var elStats = document.getElementById('stats');
  var elSave = document.getElementById('saveStatus');
  var elToast = document.getElementById('toast');
  var optCn = document.getElementById('optCn');
  var optSkip = document.getElementById('optSkip');
  var optWork = document.getElementById('optWork');
  var optAuthor = document.getElementById('optAuthor');
  var elModal = document.getElementById('importModal');
  var elImportText = document.getElementById('importText');
  var elImportMsg = document.getElementById('importMsg');
  var elImportFileBtn = document.getElementById('importFileBtn');
  var elImportFile = document.getElementById('importFile');
  var elWorkName = document.getElementById('workName');
  var elAuthorName = document.getElementById('authorName');
  var elMetaFields = document.getElementById('metaFields');
  var elFieldWork = document.getElementById('fieldWork');
  var elFieldAuthor = document.getElementById('fieldAuthor');

  /* ===== 3 状态 ===== */
  var uidSeq = 0;
  function mkSection(type){
    uidSeq = (uidSeq + 1) % 9999;
    return { uid: 'u' + Date.now().toString(36) + uidSeq, type: type };
  }
  /* 结构段的字段清单只写这一处：存档、撤销快照、读档、撤销还原都走下面三个函数。
     manual / fixed / slot 各自都曾漏改过一处，收拢后加字段只需改这里 */
  function serializeSections(){
    return state.sections.map(function(s){
      return { uid: s.uid, type: s.type, manual: s.manual || null, fixed: !!s.fixed, slot: s.slot || 0 };
    });
  }
  function sectionFromRaw(s){
    var item = mkSection(s.type);
    if(s.uid) item.uid = s.uid;
    if(s.manual) item.manual = s.manual;
    if(s.fixed) item.fixed = true;
    if(s.slot) item.slot = s.slot;
    return item;
  }
  function deserializeSections(list){
    return (Array.isArray(list) ? list : []).map(sectionFromRaw);
  }
  function defaultState(){
    var texts = {};
    TYPES.forEach(function(t){ texts[t.id] = ''; });
    return {
      texts: texts,
      sections: PRESETS.classic.map(mkSection),
      presetKey: null,
      showCn: false,
      skipEmpty: true,
      workOn: true,
      authorOn: true,
      authorName: AUTHOR_DEFAULT,
      workName: '',
      dualOn: { preverse: false, verse: false, prechorus: false, chorus: false, bridge: false },
      thirdOn: { prechorus: false, chorus: false, bridge: false },
      altTexts: { preverse: '', verse: '', prechorus: '', chorus: '', bridge: '' },
      altTexts3: { prechorus: '', chorus: '', bridge: '' }
    };
  }
  /* 新键写入；旧键只迁移已填写的歌词文字，结构统一使用新的默认预设 */
  function readStore(){
    try {
      var raw = localStorage.getItem(STORE_KEY);
      if(raw) return JSON.parse(raw);
    } catch(e){}
    for(var i = 0; i < LEGACY_KEYS.length; i++){
      try {
        var old = localStorage.getItem(LEGACY_KEYS[i]);
        if(old){
          var parsed = JSON.parse(old);
          if(parsed && typeof parsed === 'object' && parsed.texts){
            return {
              texts: parsed.texts,
              showCn: parsed.showCn,
              sections: null
            };
          }
        }
      } catch(e2){}
    }
    return null;
  }
  function isObject(v){ return !!v && typeof v === 'object'; }
  /* 把存档里同键的字符串搬进 target（键以 target 为准，多余字段忽略） */
  function mergeStrings(target, src){
    if(!isObject(src)) return;
    Object.keys(target).forEach(function(k){
      if(typeof src[k] === 'string') target[k] = src[k];
    });
  }
  /* 把存档里同键的真值搬进 target */
  function mergeFlags(target, src){
    if(!isObject(src)) return;
    Object.keys(target).forEach(function(k){
      if(src[k]) target[k] = true;
    });
  }
  function loadState(){
    try {
      var saved = readStore();
      if(!isObject(saved)) return defaultState();
      var st = defaultState();
      if(isObject(saved.texts)){
        TYPES.forEach(function(t){
          if(!t.noInput && typeof saved.texts[t.id] === 'string') st.texts[t.id] = saved.texts[t.id];
        });
      }
      /* 结构也恢复：上次选的预设、单/双 Pre-Verse、追加的桥都原样回来；
         [].length 为 0 也照存（导入生成的空结构），只有从来没存过才用默认的「经典」 */
      if(Array.isArray(saved.sections)){
        st.sections = normalizeSections(deserializeSections(saved.sections.slice(0, MAX_SECTIONS)));
      }
      /* 旧存档里的 blank 就是现在的导入结构 */
      var savedKey = saved.presetKey === 'blank' ? 'import' : saved.presetKey;
      st.presetKey = PRESETS[savedKey] ? savedKey : detectPresetKeyOf(st.sections);
      st.showCn = !!saved.showCn;
      st.skipEmpty = (saved.skipEmpty === undefined) ? true : !!saved.skipEmpty;
      st.workOn = (saved.workOn === undefined) ? true : !!saved.workOn;
      st.authorOn = (saved.authorOn === undefined) ? true : !!saved.authorOn;
      /* 作者名可以为空，空即用默认名；只有存的是字符串才采纳 */
      if(typeof saved.authorName === 'string') st.authorName = saved.authorName.trim();
      if(typeof saved.workName === 'string') st.workName = saved.workName.trim();
      mergeFlags(st.dualOn, saved.dualOn);
      mergeFlags(st.thirdOn, saved.thirdOn);
      mergeStrings(st.altTexts, saved.altTexts);
      mergeStrings(st.altTexts3, saved.altTexts3);
      return st;
    } catch(e){
      return defaultState();
    }
  }
  var state = loadState();

  /* ===== 4 小工具 ===== */
  var toastTimer = null;
  function toast(msg){
    elToast.textContent = msg;
    elToast.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function(){ elToast.classList.remove('show'); }, 1800);
  }

  var saveTimer = null;
  function scheduleSave(){
    if(elSave) elSave.textContent = '正在保存…';
    /* 任何改动（打字、换预设、导入、加桥、清空…）都顺带记一步撤销 */
    rememberSoon();
    clearTimeout(saveTimer);
    saveTimer = setTimeout(function(){
      var ok = true;
      /* 存在一起：文字、开关、当前预设与整段结构（含追加的桥、单/双 Pre-Verse） */
      var dump = {
        texts: state.texts,
        altTexts: state.altTexts,
        altTexts3: state.altTexts3,
        dualOn: state.dualOn,
        thirdOn: state.thirdOn,
        showCn: state.showCn,
        skipEmpty: state.skipEmpty,
        workOn: state.workOn,
        authorOn: state.authorOn,
        authorName: state.authorName,
        workName: state.workName,
        presetKey: state.presetKey,
        sections: serializeSections()
      };
      try { localStorage.setItem(STORE_KEY, JSON.stringify(dump)); } catch(e){ ok = false; }
      if(elSave) elSave.textContent = ok ? '草稿已保存' : '本地存储不可用';
    }, 380);
  }

  function pad2(n){ return n < 10 ? '0' + n : String(n); }
  function textOf(type){ return (state.texts[type] || ''); }
  function altOf(type){ return (state.altTexts && state.altTexts[type]) || ''; }
  function alt3Of(type){ return (state.altTexts3 && state.altTexts3[type]) || ''; }
  /* 惰性建好第二段、第三段的容器，省得每处都写一遍判空 */
  function ensureAlt(){ return state.altTexts || (state.altTexts = {}); }
  function ensureAlt3(){ return state.altTexts3 || (state.altTexts3 = {}); }
  function trimmedStr(s){ return (s || '').replace(/[ \t]+$/gm, '').replace(/\n{3,}/g, '\n\n').trim(); }
  function trimmedOf(type){ return trimmedStr(textOf(type)); }
  function trimmedAlt(type){ return trimmedStr(altOf(type)); }
  function trimmedAlt3(type){ return trimmedStr(alt3Of(type)); }
  /* 某类型在结构里出现了几次 */
  function countInStructure(type){
    return state.sections.filter(function(s){ return s.type === type; }).length;
  }
  function manualBridgeTotal(){
    return state.sections.filter(function(s){ return s.type === 'bridge' && s.manual; }).length;
  }
  /* 桥的版本规则：
     预设桥＝第一版；追加的桥默认第二版；
     ｜仅当「[Verse] 前」和「[Pre-Chorus] 前」同时有桥｜，[Pre-Chorus] 前才升为第三版 */
  function bridgeThirdReady(){
    return hasManualKind(function(kind){ return kind === 'beforeVerse'; })
      && hasManualKind(function(kind){ return kind === 'beforePC'; });
  }
  function bridgeVersionOf(kind){
    if(kind === 'beforePC' && bridgeThirdReady()) return 3;
    return 2;
  }
  /* 有任一追加桥才启用第二版 */
  function secondSlotReady(type){
    if(type === 'bridge') return manualBridgeTotal() > 0;
    return countInStructure(type) >= 2;
  }
  function secondSlotTip(type, label){
    if(type === 'bridge') return '还没有追加的桥，先存着';
    return '结构里还没有第二个 [' + label + ']，先存着';
  }
  /* 只有 Verse 前与 Pre-Chorus 前都有桥，[Pre-Chorus] 前才用第三版 */
  function thirdSlotReady(type){
    if(type === 'bridge') return bridgeThirdReady();
    return countInStructure(type) >= 3;
  }
  function thirdSlotTip(type, label){
    if(type === 'bridge') return '[Verse] 前和 [Pre-Chorus] 前都有桥时才用第三版';
    return '结构里还没有第三个 [' + label + ']，先存着';
  }
  function hasManualKind(test){
    return state.sections.some(function(s){
      return s.type === 'bridge' && s.manual && test(s.manual);
    });
  }
  /* 第 idx 段真正要展示的文字：同类型第 2 段用「第二段」，第 3 段用「第三段」；
     桥按上面的版本规则取值，同落点多处共用同一版 */
  function isDualOn(type){ return !!(state.dualOn && state.dualOn[type]); }
  function isThirdOn(type){ return isDualOn(type) && !!(state.thirdOn && state.thirdOn[type]); }
  /* 第 idx 段是同类段落里的第几个（从 1 起） */
  function nthOf(idx, type){
    var nth = 0;
    for(var i = 0; i <= idx; i++){
      if(state.sections[i].type === type) nth++;
    }
    return nth;
  }
  function textAtSection(idx){
    var s = state.sections[idx];
    if(!s) return '';
    var type = s.type;
    /* 前奏、间奏只占位，不参与文字输出（含旧草稿里残留的内容） */
    if(TYPE_MAP[type].noInput) return '';
    if(!canDual(type)) return trimmedOf(type);
    /* 第二/三段只有勾选开启时才参与输出；关闭只影响显示，输入内容仍保留在 state 里 */
    var dualOn = isDualOn(type);
    var thirdOn = isThirdOn(type);
    if(type === 'bridge'){
      if(!s.manual) return trimmedOf(type);
      if(!dualOn) return trimmedOf(type);
      if(thirdOn && bridgeVersionOf(s.manual) === 3){
        return trimmedAlt3(type) || trimmedAlt(type) || trimmedOf(type);
      }
      return trimmedAlt(type) || trimmedOf(type);
    }
    var nth = nthOf(idx, type);
    /* 段上标了 slot 就按 slot 取字（导入时会按内容去重指定），否则按第几次出现算 */
    var slot = s.slot || 0;
    if(slot >= 3) return (thirdOn && trimmedAlt3(type)) || (dualOn && trimmedAlt(type)) || trimmedOf(type);
    if(slot === 2) return (dualOn && trimmedAlt(type)) || trimmedOf(type);
    if(slot) return trimmedOf(type);
    if(nth === 2 && dualOn && trimmedAlt(type)) return trimmedAlt(type);
    if(nth >= 3 && canThird(type)){
      if(thirdOn && trimmedAlt3(type)) return trimmedAlt3(type);
      if(dualOn && trimmedAlt(type)) return trimmedAlt(type);
    }
    return trimmedOf(type);
  }
  function countLines(str){
    if(!str) return 0;
    return str.split('\n').filter(function(l){ return l.trim() !== ''; }).length;
  }

  /* ===== 5 01 段落内容卡 ===== */

  function buildCards(){
    var frag = document.createDocumentFragment();
    TYPES.filter(function(t){ return !t.noInput; }).forEach(function(t, i){
      var card = document.createElement('article');
      card.className = 'sec-card';
      card.style.setProperty('--tag', t.tag);

      var head = document.createElement('div');
      head.className = 'sec-head';

      var idx = document.createElement('span');
      idx.className = 'sec-index';
      idx.textContent = pad2(i + 1);

      var dot = document.createElement('span');
      dot.className = 'dot';
      dot.setAttribute('aria-hidden', 'true');

      var tag = document.createElement('span');
      tag.className = 'sec-tag';
      tag.textContent = '[' + t.label + ']';

      var cn = document.createElement('span');
      cn.className = 'sec-cn';
      cn.textContent = t.cn;

      var seq1 = null;
      if(canDual(t.id)){
        seq1 = document.createElement('span');
        seq1.className = 'sec-seq';
        seq1.textContent = 'v1';
      }

      var dual = null;
      if(canDual(t.id)){
        dual = document.createElement('label');
        dual.className = 'dual-switch';
        dual.title = t.id === 'bridge'
          ? '写入「追加的 [Bridge]」内容（第二版）；跟在副歌后的桥是第一版'
          : '写入结构里第二个 [' + t.label + '] 的内容，与本段逐字对照着色';
        var cb = document.createElement('input');
        cb.type = 'checkbox';
        cb.setAttribute('data-dual', t.id);
        cb.checked = isDualOn(t.id);
        dual.appendChild(cb);
        var cbLabel = document.createElement('span');
        cbLabel.textContent = 'v2';
        dual.appendChild(cbLabel);
      }

      var third = null;
      if(canThird(t.id)){
        third = document.createElement('label');
        third.className = 'dual-switch';
        third.title = t.id === 'bridge'
          ? '写入第二个追加的 [Bridge] 内容（第三版）'
          : '写入结构里第三个 [' + t.label + '] 的内容，与第一段逐字对照着色';
        var cb3 = document.createElement('input');
        cb3.type = 'checkbox';
        cb3.setAttribute('data-third', t.id);
        cb3.checked = isThirdOn(t.id);
        cb3.disabled = !isDualOn(t.id);
        third.hidden = !isDualOn(t.id);
        third.appendChild(cb3);
        var cb3Label = document.createElement('span');
        cb3Label.textContent = 'v3';
        third.appendChild(cb3Label);
      }

      head.appendChild(idx);
      head.appendChild(dot);
      head.appendChild(tag);
      head.appendChild(cn);
      if(seq1) head.appendChild(seq1);
      if(dual) head.appendChild(dual);
      if(third) head.appendChild(third);

      var body = document.createElement('div');
      body.className = 'sec-body';
      body.setAttribute('data-body', t.id);
      fillCardBody(body, t);

      card.appendChild(head);
      card.appendChild(body);
      frag.appendChild(card);
    });
    elContent.appendChild(frag);
    /* 卡片插入 DOM 之后再绘一遍着色层（建卡时还在 fragment 里，查不到） */
    TYPES.forEach(function(t){
      if(canDual(t.id)) paintAlt(t.id);
      if(canThird(t.id)) paintAlt3(t.id);
    });
  }

  /* 每个文本框上方的「清空」按钮：which=0 第一段/第一版，2 第二段，3 第三段 */
  function clearBtn(type, which){
    var b = document.createElement('button');
    b.type = 'button';
    b.className = 'mini-clear';
    b.setAttribute('data-clear', type);
    if(which) b.setAttribute('data-which', String(which));
    b.textContent = '清空';
    b.title = which === 3 ? '清空第三段内容' : which === 2 ? '清空第二段内容' : '清空本段内容';
    b.setAttribute('aria-label', type + (which === 3 ? ' 第三段' : which === 2 ? ' 第二段' : ' 第一段') + ' 清空');
    return b;
  }

  function fillCardBody(body, t){
    body.innerHTML = '';
    var dual = !!(canDual(t.id) && isDualOn(t.id));
    var triple = !!(dual && canThird(t.id) && isThirdOn(t.id));
    body.classList.toggle('is-dual', dual);
    body.classList.toggle('is-triple', triple);

    var bar = document.createElement('div');
    bar.className = 'sec-bar';
    var meta = document.createElement('span');
    meta.className = 'sec-meta';
    meta.setAttribute('data-meta', t.id);
    meta.textContent = '0 次 · 0 行 · 0 字';
    bar.appendChild(meta);

    var ta = document.createElement('textarea');
    ta.className = 'sec-input';
    ta.rows = 3;
    ta.spellcheck = false;
    ta.setAttribute('data-type', t.id);
    ta.placeholder = t.ph;
    ta.value = textOf(t.id);
    ta.setAttribute('aria-label', t.label + ' 原文');

    if(!dual){
      bar.appendChild(clearBtn(t.id, 0));
      body.appendChild(bar);
      body.appendChild(ta);
      addGrip(body);
      return;
    }
    body.appendChild(bar);

    var isBridge = (t.id === 'bridge');

    var colA = document.createElement('div');
    colA.className = 'dual-col';
    var lbA = document.createElement('span');
    lbA.className = 'dual-label';
    var lbAText = document.createElement('span');
    lbAText.textContent = 'v1';
    lbA.appendChild(lbAText);
    lbA.appendChild(clearBtn(t.id, 0));
    colA.appendChild(lbA);
    colA.appendChild(ta);
    if(triple){
      /* 三列各留一条等高提示区，文本框才能上下对齐 */
      var tipA = document.createElement('span');
      tipA.className = 'dual-tip';
      tipA.setAttribute('aria-hidden', 'true');
      tipA.textContent = '\u00A0';
      colA.appendChild(tipA);
    }

    var swap = document.createElement('button');
    swap.type = 'button';
    swap.className = 'swap-btn';
    swap.setAttribute('data-swap', t.id);
    swap.title = isBridge ? '互换第一版与第二版' : '互换第一段与第二段';
    swap.setAttribute('aria-label', '互换 ' + t.label + (isBridge ? ' 第一版与第二版' : ' 第一段与第二段'));
    swap.textContent = '⇄';

    var colB = document.createElement('div');
    colB.className = 'dual-col';
    var lbB = document.createElement('span');
    lbB.className = 'dual-label';
    var lbBText = document.createElement('span');
    lbBText.textContent = 'v2';
    lbB.appendChild(lbBText);
    lbB.appendChild(clearBtn(t.id, 2));
    var boxB = document.createElement('div');
    boxB.className = 'alt-box';

    var paint = document.createElement('div');
    paint.className = 'alt-paint';
    paint.setAttribute('data-paint', t.id);
    paint.setAttribute('aria-hidden', 'true');

    var tb = document.createElement('textarea');
    tb.className = 'alt-input';
    tb.spellcheck = false;
    tb.setAttribute('data-alt', t.id);
    tb.placeholder = isBridge
      ? '写「追加的 [Bridge]」内容，与第一版实时对照'
      : '写结构里第二个 [' + t.label + '] 的内容，与本段实时对照';
    tb.value = altOf(t.id);
    tb.setAttribute('aria-label', t.label + (isBridge ? ' 第二版内容，与第一版实时对照' : ' 第二段内容，与本段实时对照'));

    boxB.appendChild(paint);
    boxB.appendChild(tb);
    colB.appendChild(lbB);
    colB.appendChild(boxB);
    var tip = document.createElement('span');
    tip.className = 'dual-tip';
    tip.setAttribute('data-tip', t.id);
    tip.hidden = secondSlotReady(t.id);
    if(!tip.hidden) tip.textContent = secondSlotTip(t.id, t.label);
    colB.appendChild(tip);

    body.appendChild(colA);
    body.appendChild(swap);
    body.appendChild(colB);

    if(triple){
      var swap2 = document.createElement('button');
      swap2.type = 'button';
      swap2.className = 'swap-btn';
      swap2.setAttribute('data-swap3', t.id);
      swap2.title = isBridge ? '互换第二版与第三版' : '互换第二段与第三段';
      swap2.setAttribute('aria-label', '互换 ' + t.label + (isBridge ? ' 第二版与第三版' : ' 第二段与第三段'));
      swap2.textContent = '⇄';

      var colC = document.createElement('div');
      colC.className = 'dual-col';
      var lbC = document.createElement('span');
      lbC.className = 'dual-label';
      var lbCText = document.createElement('span');
      lbCText.textContent = 'v3';
      lbC.appendChild(lbCText);
      lbC.appendChild(clearBtn(t.id, 3));

      var boxC = document.createElement('div');
      boxC.className = 'alt-box';

      var paintC = document.createElement('div');
      paintC.className = 'alt-paint';
      paintC.setAttribute('data-paint3', t.id);
      paintC.setAttribute('aria-hidden', 'true');

      var tc = document.createElement('textarea');
      tc.className = 'alt-input';
      tc.spellcheck = false;
      tc.setAttribute('data-alt3', t.id);
      tc.placeholder = isBridge
        ? '[Verse] 前与 [Pre-Chorus] 前都有桥时，[Pre-Chorus] 前用这一版'
        : '写结构里第三个 [' + t.label + '] 的内容，与第一段实时对照';
      tc.value = alt3Of(t.id);
      tc.setAttribute('aria-label', t.label + (isBridge ? ' 第三版内容，与第一版实时对照' : ' 第三段内容，与第一段实时对照'));

      boxC.appendChild(paintC);
      boxC.appendChild(tc);
      colC.appendChild(lbC);
      colC.appendChild(boxC);
      var tipC = document.createElement('span');
      tipC.className = 'dual-tip';
      tipC.setAttribute('data-tip3', t.id);
      tipC.hidden = thirdSlotReady(t.id);
      if(!tipC.hidden) tipC.textContent = thirdSlotTip(t.id, t.label);
      colC.appendChild(tipC);

      body.appendChild(swap2);
      body.appendChild(colC);
    }

    paintAlt(t.id);
    if(triple) paintAlt3(t.id);
    addGrip(body);
  }

  /* 拖动条：拖它统一调整本卡片内所有文本框的高度，多列一起变高 */
  function addGrip(body){
    var areas = Array.prototype.slice.call(body.querySelectorAll('.sec-input, .alt-input'));
    if(!areas.length) return;
    var grip = document.createElement('button');
    grip.type = 'button';
    grip.className = 'grip';
    grip.title = '上下拖动调整文本框高度';
    grip.setAttribute('aria-label', '上下拖动调整文本框高度');
    body.appendChild(grip);
    var dragging = false, startY = 0, startH = [];
    var setH = function(el, h){
      var v = h < 64 ? 64 : h;
      el.style.height = v + 'px';
    };
    var end = function(e){
      dragging = false;
      if(e && e.pointerId !== undefined && grip.releasePointerCapture){
        try{ grip.releasePointerCapture(e.pointerId); }catch(err){}
      }
    };
    grip.addEventListener('pointerdown', function(e){
      dragging = true;
      startY = e.clientY;
      startH = areas.map(function(a){ return a.offsetHeight; });
      if(grip.setPointerCapture){ try{ grip.setPointerCapture(e.pointerId); }catch(err){} }
      e.preventDefault();
    });
    grip.addEventListener('pointermove', function(e){
      if(!dragging) return;
      var d = e.clientY - startY;
      startH.forEach(function(h, i){
        setH(areas[i], Math.max(60, Math.min(680, h + d)));
      });
    });
    grip.addEventListener('pointerup', end);
    grip.addEventListener('pointercancel', end);
    /* 初次渲染后把各文本框高度对齐到同一基准，多列才不会一高一矮 */
    requestAnimationFrame(function(){
      var base = areas[0].offsetHeight;
      if(base > 0){
        areas.forEach(function(a){ setH(a, base); });
      }
    });
  }

  /* 在对照框内逐行着色：整行相同整行绿；否则逐字比——同位同字蓝、同位异字红、多出来的字黄 */
  function paintLine(line, src){
    var row = document.createElement('div');
    row.className = 'paint-line';
    if(!line){
      row.textContent = '\u00a0';
      return row;
    }
    if(src && line === src){
      row.classList.add('is-eqlen');
      row.textContent = line;
      return row;
    }
    for(var k = 0; k < line.length; k++){
      var ch = line.charAt(k);
      var sp = document.createElement('span');
      sp.textContent = ch;
      sp.className = k >= src.length ? 'ch-more' : (src.charAt(k) === ch ? 'ch-same' : 'ch-diff');
      row.appendChild(sp);
    }
    return row;
  }

  function paintAlt(type){ paintLayer(type, 2); }
  function paintAlt3(type){ paintLayer(type, 3); }

  function paintLayer(type, which){
    var paintSel = which === 3 ? '[data-paint3="' + type + '"]' : '[data-paint="' + type + '"]';
    var taSel = which === 3 ? 'textarea[data-alt3="' + type + '"]' : 'textarea[data-alt="' + type + '"]';
    var paint = elContent.querySelector(paintSel);
    if(!paint) return;
    paint.innerHTML = '';
    var altText = which === 3 ? alt3Of(type) : altOf(type);
    if(altText){
      var a = textOf(type).split('\n');
      var frag = document.createDocumentFragment();
      altText.split('\n').forEach(function(line, i){
        frag.appendChild(paintLine(line, a[i] || ''));
      });
      paint.appendChild(frag);
    }
    var ta = elContent.querySelector(taSel);
    if(ta){
      paint.scrollTop = ta.scrollTop;
      paint.scrollLeft = ta.scrollLeft;
    }
  }

  elContent.addEventListener('input', function(e){
    var ta = e.target.closest('textarea');
    if(!ta) return;
    exported = false;   /* 又改了内容，关闭前的提醒重新生效 */
    var type = ta.getAttribute('data-type');
    var alt = ta.getAttribute('data-alt');
    var alt3 = ta.getAttribute('data-alt3');
    if(type){
      state.texts[type] = ta.value;
      TYPES.forEach(function(x){
        if(canDual(x.id)) paintAlt(x.id);
        if(canThird(x.id)) paintAlt3(x.id);
      });
      updateMeta();
      renderLyric();
    } else if(alt){
      ensureAlt()[alt] = ta.value;
      paintAlt(alt);
      renderLyric();
    } else if(alt3){
      ensureAlt3()[alt3] = ta.value;
      paintAlt3(alt3);
      renderLyric();
    } else {
      return;
    }
    scheduleSave();
  });

  elContent.addEventListener('change', function(e){
    var cbt = e.target.closest('input[data-third]');
    if(cbt){
      var tType = cbt.getAttribute('data-third');
      state.thirdOn[tType] = cbt.checked;
      var tBody = elContent.querySelector('[data-body="' + tType + '"]');
      if(tBody && TYPE_MAP[tType]) fillCardBody(tBody, TYPE_MAP[tType]);
      renderLyric(); updateMeta(); scheduleSave();
      return;
    }
    var cb = e.target.closest('input[data-dual]');
    if(!cb) return;
    var type = cb.getAttribute('data-dual');
    state.dualOn[type] = cb.checked;
    if(!cb.checked && state.thirdOn[type]){
      /* v3 还亮着时不让他关 v2：提示先关 v3，避免误点丢内容 */
      state.dualOn[type] = true;
      cb.checked = true;
      toast('请先关闭 v3');
      return;
    }
    var thirdCb = elContent.querySelector('input[data-third="' + type + '"]');
    if(thirdCb){
      thirdCb.disabled = !cb.checked;
      thirdCb.checked = !!state.thirdOn[type];
      /* 只有打开 v2 时才露出 v3 选项 */
      var thirdWrap = thirdCb.closest('.dual-switch');
      if(thirdWrap) thirdWrap.hidden = !cb.checked;
    }
    var body = elContent.querySelector('[data-body="' + type + '"]');
    if(body && TYPE_MAP[type]) fillCardBody(body, TYPE_MAP[type]);
    renderLyric(); updateMeta(); scheduleSave();
  });

  /* 修改稿框内滚动时，着色层跟着走 */
  elContent.addEventListener('scroll', function(e){
    var ta = e.target;
    if(!ta || ta.tagName !== 'TEXTAREA') return;
    var alt = ta.getAttribute('data-alt');
    var alt3 = ta.getAttribute('data-alt3');
    var paint = null;
    if(alt) paint = elContent.querySelector('[data-paint="' + alt + '"]');
    else if(alt3) paint = elContent.querySelector('[data-paint3="' + alt3 + '"]');
    if(!paint) return;
    paint.scrollTop = ta.scrollTop;
    paint.scrollLeft = ta.scrollLeft;
  }, true);

  elContent.addEventListener('click', function(e){
    var clr = e.target.closest('button.mini-clear');
    if(clr){
      var cType = clr.getAttribute('data-clear');
      var which = clr.getAttribute('data-which') || '';
      if(which === '2'){
        ensureAlt()[cType] = '';
      } else if(which === '3'){
        ensureAlt3()[cType] = '';
      } else {
        state.texts[cType] = '';
      }
      var cBody = elContent.querySelector('[data-body="' + cType + '"]');
      if(cBody && TYPE_MAP[cType]) fillCardBody(cBody, TYPE_MAP[cType]);
      updateMeta();
      renderLyric();
      scheduleSave();
      return;
    }
    var swap3 = e.target.closest('button[data-swap3]');
    if(swap3){
      var t3 = swap3.getAttribute('data-swap3');
      var alt2 = ensureAlt(), alt4 = ensureAlt3();
      var tmp3 = alt2[t3] || '';
      alt2[t3] = alt4[t3] || '';
      alt4[t3] = tmp3;
      var body3 = elContent.querySelector('[data-body="' + t3 + '"]');
      if(body3 && TYPE_MAP[t3]) fillCardBody(body3, TYPE_MAP[t3]);
      renderLyric();
      scheduleSave();
      toast('已互换第二段与第三段');
      return;
    }
    var swap = e.target.closest('button[data-swap]');
    if(swap){
      var type = swap.getAttribute('data-swap');
      var alt = ensureAlt();
      var tmp = state.texts[type] || '';
      state.texts[type] = alt[type] || '';
      alt[type] = tmp;
      var body = elContent.querySelector('[data-body="' + type + '"]');
      if(body && TYPE_MAP[type]){
        fillCardBody(body, TYPE_MAP[type]);
      }
      updateMeta();
      renderLyric();
      scheduleSave();
      toast('已互换原文与修改稿');
      return;
    }
  });

  /* ===== 6 02 段落结构（只用预设，不显示段落标签） ===== */
  function bindPresets(){
    document.querySelectorAll('button[data-preset]').forEach(function(b){
      b.addEventListener('click', function(){
        var key = b.getAttribute('data-preset');
        if(!PRESETS[key]) return;
        flushHistory();  /* 先把换预设前的状态落一笔，撤销才能退回来 */
        state.presetKey = key;
        state.sections = normalizeSections(PRESETS[key].map(mkSection));
        renderStructure(); renderLyric(); updateMeta(); scheduleSave();
        toast('已套用预设结构');
      });
    });
  }

  /* ===== 7 Bridge 定位追加：按「第几段 [X] 前」定位，留空＝全部，多个用「、」隔开 ===== */
  var BRIDGE_KINDS = {
    beforeVerse:  { type: 'verse',     label: 'Verse' },
    beforePC:     { type: 'prechorus', label: 'Pre-Chorus' },
    beforeChorus: { type: 'chorus',    label: 'Chorus' }
  };
  /* 三套预设（经典 / 完全 / 空白）的 02 栏完全一样，桥的落点以「完全」为准：
     三个落点全部开放，结构里没有对应段落的那一行置灰 */
  /* 一组段落匹配哪套预设（忽略手动加的段），匹配不上返回 null */
  function detectPresetKeyOf(list){
    var seq = (list || []).filter(function(s){ return !s.manual; }).map(function(s){ return s.type; });
    if(!seq.length) return null;
    for(var key in PRESETS){
      var ref = PRESETS[key];
      if(ref.length !== seq.length) continue;
      if(ref.every(function(t, i){ return t === seq[i]; })) return key;
    }
    return null;
  }
  /* 当前结构匹配哪套预设 */
  function detectPresetKey(){ return detectPresetKeyOf(state.sections); }
  /* 当前用的哪套预设：优先用记住的 key（单/双 Pre-Verse 改动后序列会和别的预设撞形），认不出来再按序列猜 */
  function currentPresetKey(){
    if(state.presetKey && PRESETS[state.presetKey]) return state.presetKey;
    return detectPresetKey();
  }
  /* 预设按钮：当前生效的那套高亮（与 [Pre-Verse] 单/双 同一种选中样式） */
  function syncPresetButtons(){
    var cur = currentPresetKey();
    document.querySelectorAll('button[data-preset]').forEach(function(b){
      var on = !!cur && b.getAttribute('data-preset') === cur;
      b.classList.toggle('is-on', on);
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
  }

  /* ===== 8 Pre-Verse 单 / 双 ===== */
  function presetPreverseCount(){
    return state.sections.filter(function(s){ return s.type === 'preverse' && !s.manual; }).length;
  }
  /* 统一按「第 n 个 [Verse] 前」重新摆预设里的 [Pre-Verse]：
     单＝第一段前一段，双＝第一、二段前各一段；紧贴 [Verse] 的追加桥留在 [Verse] 旁 */
  function applyPreverse(single){
    state.sections = state.sections.filter(function(s){ return !(s.type === 'preverse' && !s.manual); });
    var verseAt = [];
    state.sections.forEach(function(s, i){ if(s.type === 'verse') verseAt.push(i); });
    var want = single ? 1 : 2;
    var put = Math.min(want, verseAt.length);
    if(!put) return false;
    verseAt.slice(0, put).sort(function(a, b){ return b - a; }).forEach(function(at){
      while(at > 0 && state.sections[at - 1].type === 'bridge' && state.sections[at - 1].manual) at--;
      state.sections.splice(at, 0, mkSection('preverse'));
    });
    return put > 1;
  }
  function setPreverseMode(single){
    var verseCount = state.sections.filter(function(s){ return s.type === 'verse'; }).length;
    if(!verseCount){ toast('结构里还没有 [Verse]，先搭出主歌段再设置 [Pre-Verse]'); return; }
    var had = presetPreverseCount();
    if(single && had === 1){ toast('现在已经是单 [Pre-Verse]'); return; }
    if(!single && had >= 2){ toast('现在已经是双 [Pre-Verse]'); return; }

    var dual = applyPreverse(single);
    renderStructure(); renderLyric(); updateMeta(); scheduleSave();
    toast(dual ? '已设为双 [Pre-Verse]' : '已设为单 [Pre-Verse]');
  }
  /* [Pre-Verse] 卡三套预设都常驻；结构里没有 [Verse] 时两个按钮置灰 */
  function syncPvChecks(){
    if(!elPvTools) return;
    elPvTools.hidden = false;
    var canSet = state.sections.some(function(s){ return s.type === 'verse'; });
    elPvTools.classList.toggle('is-off', !canSet);
    var n = presetPreverseCount();
    if(elPvSingle){
      elPvSingle.disabled = !canSet;
      elPvSingle.classList.toggle('is-on', canSet && n === 1);
      elPvSingle.setAttribute('aria-pressed', canSet && n === 1 ? 'true' : 'false');
    }
    if(elPvDual){
      elPvDual.disabled = !canSet;
      elPvDual.classList.toggle('is-on', canSet && n >= 2);
      elPvDual.setAttribute('aria-pressed', canSet && n >= 2 ? 'true' : 'false');
    }
    if(elPvTipI){
      elPvTipI.setAttribute('data-tip', '默认单 [Pre-Verse]；选单将保留第一段 [Verse] 前的 [Pre-Verse]；选双则同时保留两段 [Verse] 前的 [Pre-Verse]。');
    }
  }
  /* 读「第几段」：留空＝全部；支持 1、3 / 1,3 / 1 3 等写法 */
  function parseNth(el){
    var raw = ((el && el.value) || '').replace(/[，,；;／/\s]+/g, '、').trim();
    if(!raw) return { all: true, nums: [] };
    var parts = raw.split('、').filter(function(x){ return x !== ''; });
    var nums = [];
    for(var i = 0; i < parts.length; i++){
      if(!/^\d+$/.test(parts[i])) return { all: false, bad: true, nums: [] };
      var n = parseInt(parts[i], 10);
      if(n <= 0) return { all: false, bad: true, nums: [] };
      if(nums.indexOf(n) < 0) nums.push(n);
    }
    if(!nums.length) return { all: false, bad: true, nums: [] };
    nums.sort(function(a, b){ return a - b; });
    return { all: false, nums: nums };
  }
  /* 这个落点可以插在哪些位置：每个同类段落前都是一个位置 */
  function bridgeTargets(kind){
    var spec = BRIDGE_KINDS[kind];
    var out = [];
    if(!spec) return out;
    state.sections.forEach(function(s, i){
      if(s.type === spec.type) out.push(i);
    });
    return out;
  }
  /* 「添加」：只把还没放桥的位置补上，已有的跳过 */
  function addBridge(kind, nthEl){
    var spec = BRIDGE_KINDS[kind];
    if(!spec) return;
    if(!state.sections.length){ toast('先选择一套预设结构，再追加 Bridge'); return; }
    var targets = bridgeTargets(kind);
    if(!targets.length){
      toast('结构里没有可放 [' + spec.label + '] 的位置（跟在 [Pre-Chorus] 前的段已并入「前」这一项）');
      return;
    }
    var sel = parseNth(nthEl);
    if(sel.bad){
      toast('「第」请填 1–' + targets.length + ' 的数字，多个用「、」隔开，留空＝全部位置');
      return;
    }
    var nums = sel.all ? targets.map(function(_, i){ return i + 1; }) : sel.nums.slice();
    for(var q = 0; q < nums.length; q++){
      if(nums[q] > targets.length){
        toast('结构里只有 ' + targets.length + ' 段 [' + spec.label + ']，第 ' + nums[q] + ' 处放不下');
        return;
      }
    }
    /* 目标位置前已经紧挨着一个桥（预设桥或已追加的），这个位置就算有桥了，不再添加 */
    var occupied = nums.filter(function(n){
      var p = targets[n - 1];
      return p > 0 && state.sections[p - 1] && state.sections[p - 1].type === 'bridge';
    });
    var free = nums.filter(function(n){ return occupied.indexOf(n) < 0; });
    if(!free.length){ toast('第 ' + occupied.join('、') + ' 处已经有 [Bridge] 了'); return; }
    var overflow = false, added = 0;
    free.slice().sort(function(a, b){ return b - a; }).forEach(function(n){
      if(state.sections.length >= MAX_SECTIONS){ overflow = true; return; }
      var item = mkSection('bridge');
      item.manual = kind;
      state.sections.splice(targets[n - 1], 0, item);
      added++;
    });
    renderStructure(); renderLyric(); updateMeta(); scheduleSave(); syncBridgeChecks();
    if(!added) return;
    var note = '已添加到第 ' + free.join('、') + ' 处 [' + spec.label + '] 前';
    if(occupied.length) note += '（第 ' + occupied.join('、') + ' 处已经有桥）';
    if(overflow) note += '；结构最多 ' + MAX_SECTIONS + ' 段，剩下的没放下';
    toast(note);
  }

  function hasPresetSegments(){
    return state.sections.some(function(s){ return !s.manual; });
  }
  function syncBridgeChecks(){
    var ready = state.sections.length > 0;
    [
      ['beforeVerse', elBridgeVerseNth, elBridgeAddVerse],
      ['beforePC', elBridgePCNth, elBridgeAddPC],
      ['beforeChorus', elBridgeChorusNth, elBridgeAddChorus]
    ].forEach(function(row){
      var kind = row[0], nthEl = row[1], addBtn = row[2];
      var count = bridgeTargets(kind).length;
      /* 三套预设都显示全部三个落点；结构里没有这类段落（或结构为空）的行置灰不可填 */
      var open = ready && count > 0;
      var off = !open;
      if(addBtn) addBtn.disabled = off;
      if(nthEl){
        nthEl.disabled = off;
        nthEl.placeholder = count > 1 ? '全部' : '1';
        if(off){ nthEl.value = ''; }
        else {
          var val = (nthEl.value || '').trim();
          if(val){
            var ps = parseNth(nthEl);
            var over = ps.bad || (ps.nums || []).some(function(n){ return n > count; });
            if(over) nthEl.value = '';
          }
        }
      }
    });
    if(elBridgeTools) elBridgeTools.hidden = false;
    if(elBridgeTools) elBridgeTools.classList.toggle('is-off', !ready);
  }

  /* 安全绑定：元素不在页面上就跳过，不让单个缺失 id 把整支脚本打断 */
  function on(el, ev, fn){
    if(el) el.addEventListener(ev, fn);
  }
  function onEnter(el, fn){
    on(el, 'keydown', function(e){
      if(e.key === 'Enter'){ e.preventDefault(); fn(); }
    });
  }

  on(elPvSingle, 'click', function(){ setPreverseMode(true); });
  on(elPvDual, 'click', function(){ setPreverseMode(false); });

  on(elBridgeAddVerse, 'click', function(){ addBridge('beforeVerse', elBridgeVerseNth); });
  on(elBridgeAddPC, 'click', function(){ addBridge('beforePC', elBridgePCNth); });
  on(elBridgeAddChorus, 'click', function(){ addBridge('beforeChorus', elBridgeChorusNth); });
  onEnter(elBridgeVerseNth, function(){ addBridge('beforeVerse', elBridgeVerseNth); });
  onEnter(elBridgePCNth, function(){ addBridge('beforePC', elBridgePCNth); });
  onEnter(elBridgeChorusNth, function(){ addBridge('beforeChorus', elBridgeChorusNth); });

  /* 前奏只留一个、都放最前；尾奏只留一个并放到最后，其余保持顺序 */
  function normalizeSections(list){
    var seen = {};
    var rest = [];
    var intro = null;
    var outro = null;
    list.forEach(function(s){
      if(!s || !TYPE_MAP[s.type]) return;
      /* 前奏、尾奏各只认第一个，其余重复的丢掉 */
      if(s.type === 'intro' || s.type === 'outro'){
        if(seen[s.type]) return;
        seen[s.type] = true;
      }
      var item = sectionFromRaw(s);
      if(s.type === 'intro') intro = item;
      else if(s.type === 'outro') outro = item;
      else rest.push(item);
    });
    var out = intro ? [intro].concat(rest) : rest;
    if(outro) out.push(outro);
    return out;
  }

  /* 结构列表里标签后的版本标记：默认 v1，开启第二/三段后按位置给 v2 / v3 */
  var NO_SEQ_TYPES = { intro:1, interlude:1, outro:1 };
  function seqLabelOf(idx){
    var s = state.sections[idx];
    if(!s || NO_SEQ_TYPES[s.type]) return '';
    var type = s.type;
    var dualOn = !!(state.dualOn && state.dualOn[type]);
    var thirdOn = !!(dualOn && state.thirdOn && state.thirdOn[type]);
    if(type === 'bridge'){
      if(!s.manual || !dualOn) return 'v1';
      return 'v' + bridgeVersionOf(s.manual);
    }
    if(!dualOn) return 'v1';
    if(s.slot) return 'v' + s.slot;
    var nth = nthOf(idx, type);
    if(nth <= 1) return 'v1';
    if(nth >= 3 && canThird(type)){
      return thirdOn ? 'v3' : 'v2';
    }
    return 'v2';
  }

  function renderStructure(){
    /* 每次渲染都归一：前奏只留一个且在最前，尾奏只留一个且在最后 */
    state.sections = normalizeSections(state.sections);
    syncPresetButtons();
    elList.innerHTML = '';
    elEmpty.hidden = state.sections.length > 0;
    syncPins();

    state.sections.forEach(function(s, i){
      var t = TYPE_MAP[s.type];
      var li = document.createElement('li');
      li.className = 'st-item';
      /* fixed：导入出来的段，结构锁死；manual：手动追加的桥 */
      var pinned = (s.type === 'intro' || s.type === 'outro');
      var locked = !s.manual || !!s.fixed;
      var lockedBridge = (s.type === 'bridge' && s.manual && !s.fixed);
      li.setAttribute('data-uid', s.uid);
      li.setAttribute('draggable', (!locked && !lockedBridge) ? 'true' : 'false');
      li.style.setProperty('--tag', t.tag);
      if(pinned) li.classList.add('is-pinned');

      var num = document.createElement('span');
      num.className = 'st-num';
      num.textContent = pad2(i + 1);

      var tag = document.createElement('span');
      tag.className = 'st-tag';
      tag.textContent = '[' + t.label + ']';
      tag.style.color = t.tag;

      var seq = document.createElement('span');
      seq.className = 'st-seq';
      seq.textContent = seqLabelOf(i);

      var acts = document.createElement('span');
      acts.className = 'st-actions';

      if(locked){
        /* 预设 / 导入出来的段落：位置与去留都固定 */
        var lock = document.createElement('span');
        lock.className = 'st-lock';
        lock.title = s.fixed ? '导入生成的结构固定' : '预设结构固定';
        lock.setAttribute('aria-label', lock.title);
        lock.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="4" y="10" width="16" height="10" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/></svg>';
        acts.appendChild(lock);
      } else if(lockedBridge){
        /* 追加的桥固定在落点上，只能点 ✕ 撤掉 */
        var delB = document.createElement('button');
        delB.type = 'button'; delB.className = 'icon-btn del'; delB.setAttribute('data-act', 'del');
        delB.setAttribute('aria-label', '移除 ' + t.label); delB.textContent = '✕';
        acts.appendChild(delB);
      } else {

      var pinnedHead = (s.type === 'intro');
      var pinnedTail = (s.type === 'outro');

      var up = document.createElement('button');
      up.type = 'button'; up.className = 'icon-btn'; up.setAttribute('data-act', 'up');
      up.setAttribute('aria-label', '上移 ' + t.label); up.textContent = '↑';
      if(pinnedHead || pinnedTail || i === 0){
        up.disabled = true;
        up.style.opacity = '.32';
        up.style.cursor = 'default';
        up.title = pinnedHead ? '前奏固定在最前面' : '';
      }

      var down = document.createElement('button');
      down.type = 'button'; down.className = 'icon-btn'; down.setAttribute('data-act', 'down');
      down.setAttribute('aria-label', '下移 ' + t.label); down.textContent = '↓';
      if(pinnedHead || pinnedTail || i === state.sections.length - 1){
        down.disabled = true;
        down.style.opacity = '.32';
        down.style.cursor = 'default';
        down.title = pinnedTail ? '尾奏固定在最后面' : '';
      }

      var del = document.createElement('button');
      del.type = 'button'; del.className = 'icon-btn del'; del.setAttribute('data-act', 'del');
      del.setAttribute('aria-label', '移除 ' + t.label); del.textContent = '✕';

      acts.appendChild(up); acts.appendChild(down); acts.appendChild(del);
      }

      var dot = document.createElement('span');
      dot.className = 'dot';
      dot.style.background = t.tag;
      dot.setAttribute('aria-hidden', 'true');

      li.appendChild(dot);
      li.appendChild(num);
      li.appendChild(tag);
      li.appendChild(seq);
      li.appendChild(acts);
      elList.appendChild(li);
    });

    syncBridgeChecks();
    syncPvChecks();
  }

  elList.addEventListener('click', function(e){
    var btn = e.target.closest('button[data-act]');
    if(!btn) return;
    var li = btn.closest('.st-item');
    if(!li) return;
    var uid = li.getAttribute('data-uid');
    var idx = state.sections.findIndex(function(s){ return s.uid === uid; });
    if(idx < 0) return;
    var act = btn.getAttribute('data-act');
    var item = state.sections[idx];

    if(!item.manual || item.fixed) return;   /* 预设 / 导入的结构固定，不响应移序与删除 */
    if(item.type === 'bridge' && act !== 'del'){ toast('追加的 [Bridge] 位置固定，只能点 ✕ 撤掉'); return; }

    if(act === 'up'){
      if(idx === 0) return;
      if(item.type === 'intro' || item.type === 'outro'){ toast('这一段的顺序是固定的'); return; }
      if(state.sections[idx - 1].type === 'intro'){ toast('前奏固定在最前面'); return; }
      state.sections.splice(idx - 1, 0, state.sections.splice(idx, 1)[0]);
    } else if(act === 'down'){
      if(idx === state.sections.length - 1) return;
      if(item.type === 'intro' || item.type === 'outro'){ toast('这一段的顺序是固定的'); return; }
      if(state.sections[idx + 1].type === 'outro'){ toast('尾奏固定在最后面'); return; }
      state.sections.splice(idx + 1, 0, state.sections.splice(idx, 1)[0]);
    } else if(act === 'del'){
      state.sections.splice(idx, 1);
    } else {
      return;
    }
    renderStructure(); renderLyric(); updateMeta(); scheduleSave();
  });

  /* 拖拽排序 */
  var dragUid = null;
  var dropIdx = null;
  var headUid = null;
  var tailUid = null;
  function syncPins(){
    headUid = null;
    tailUid = null;
    state.sections.forEach(function(s){
      if(s.type === 'intro' && !headUid) headUid = s.uid;
      if(s.type === 'outro') tailUid = s.uid;
    });
  }
  function clearDropMarks(){
    elList.querySelectorAll('.st-item').forEach(function(n){
      n.classList.remove('drop-before', 'drop-after');
    });
  }
  elList.addEventListener('dragstart', function(e){
    var li = e.target.closest('.st-item');
    if(!li) return;
    dragUid = li.getAttribute('data-uid');
    li.classList.add('is-dragging');
    try { e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', dragUid); } catch(err){}
  });
  elList.addEventListener('dragend', function(){
    dragUid = null; dropIdx = null;
    clearDropMarks();
    elList.querySelectorAll('.is-dragging').forEach(function(n){ n.classList.remove('is-dragging'); });
  });
  elList.addEventListener('dragover', function(e){
    if(!dragUid) return;
    e.preventDefault();
    clearDropMarks();
    var li = e.target.closest('.st-item');
    dropIdx = null;
    if(!li) return;
    if(li.getAttribute('data-uid') === dragUid) return;
    var moving = state.sections.filter(function(s){ return s.uid === dragUid; })[0];
    if(!moving || !moving.manual || moving.fixed) return;
    var r = li.getBoundingClientRect();
    var after = (e.clientY - r.top) > r.height / 2;
    /* 前奏之前、尾奏之后都不可以落点 */
    if(!after && li.getAttribute('data-uid') === headUid) return;
    if(after && li.getAttribute('data-uid') === tailUid) return;
    li.classList.add(after ? 'drop-after' : 'drop-before');
    var i = state.sections.findIndex(function(s){ return s.uid === li.getAttribute('data-uid'); });
    if(i >= 0) dropIdx = i + (after ? 1 : 0);
  });
  elList.addEventListener('drop', function(e){
    e.preventDefault();
    if(!dragUid || dropIdx === null) return;
    var from = state.sections.findIndex(function(s){ return s.uid === dragUid; });
    if(from < 0) return;
    var item = state.sections.splice(from, 1)[0];
    var to = dropIdx;
    if(from < to) to -= 1;
    var introCount = state.sections.filter(function(s){ return s.type === 'intro'; }).length;
    var minIdx = introCount || 0;
    var maxIdx = state.sections.some(function(s){ return s.type === 'outro'; })
      ? state.sections.length - 1
      : state.sections.length;
    to = Math.max(minIdx, Math.min(to, maxIdx));
    state.sections.splice(to, 0, item);
    dragUid = null; dropIdx = null;
    clearDropMarks();
    renderStructure(); renderLyric(); updateMeta(); scheduleSave();
  });

  /* ===== 9 03 完整歌词 ===== */
  /* 段落标题：带中文名时用中文（前奏段固定叫「前奏」） */
  function titleFor(t){
    return state.showCn ? '[' + t.label + ' ' + t.cn + ']' : '[' + t.label + ']';
  }

  /* 作者信息：勾选后预览与导出都在最前面加「作品名 / 词Lyrics by：作者名」
     作者名留空就用默认名；作品名留空则不输出这一行 */
  function authorLine(){
    var name = (state.authorName || '').trim() || AUTHOR_DEFAULT;
    return '词Lyrics by：' + name;
  }
  /* 作品名：非空时带上书名号，如 《夜色未眠》；留空则不输出这一行 */
  function workLine(){
    var title = (state.workName || '').trim();
    return title ? '《' + title + '》' : '';
  }
  function metaLines(){
    var arr = [];
    if(state.workOn && workLine()) arr.push(workLine());   /* 作品名开关关掉：不显示、不导出 */
    if(state.authorOn) arr.push(authorLine());             /* 作者名开关关掉：同样不显示 */
    return arr;
  }

  function renderLyric(){
    elSheet.innerHTML = '';
    metaLines().forEach(function(line){
      var p = document.createElement('p');
      p.className = (line.indexOf('词Lyrics by：') === 0) ? 'ly-author' : 'ly-work';
      p.textContent = line;
      elSheet.appendChild(p);
    });

    if(!state.sections.length){
      var hint = document.createElement('p');
      hint.className = 'sheet-hint';
      hint.textContent = '结构还是空的——在中间栏选一套预设，或用顶部的「导入歌词」按歌词拆出结构，这里就会实时生成完整歌词。';
      elSheet.appendChild(hint);
      updateStats();
      return;
    }

    state.sections.forEach(function(s, idx){
      var t = TYPE_MAP[s.type];
      var block = document.createElement('div');
      block.className = 'ly-block';
      block.style.setProperty('--ptag', t.ink);

      var head = document.createElement('p');
      head.className = 'ly-tag';
      head.textContent = titleFor(t);
      block.appendChild(head);

      var body = textAtSection(idx);
      var p = document.createElement('p');
      if(body){
        p.className = 'ly-body';
        p.textContent = body;
      } else {
        p.className = 'ly-empty';
        p.textContent = t.emptyTip || '（这一段还没有内容）';
      }
      block.appendChild(p);
      elSheet.appendChild(block);
    });
    updateStats();
    refreshSeqLabels();
  }

  /* 第二/三段开关变化后，只刷新结构行里的段序，不整列重建 */
  function refreshSeqLabels(){
    if(!elList) return;
    state.sections.forEach(function(s, i){
      var li = elList.querySelector('[data-uid="' + s.uid + '"]');
      if(!li) return;
      var el = li.querySelector('.st-seq');
      if(el) el.textContent = seqLabelOf(i);
    });
  }

  function updateStats(){
    var blocks = state.sections.map(function(s, i){ return textAtSection(i); }).filter(Boolean);
    var lines = blocks.reduce(function(a, b){ return a + countLines(b); }, 0);
    var chars = blocks.reduce(function(a, b){ return a + b.replace(/\s/g, '').length; }, 0);
    elStats.textContent = state.sections.length + ' 段 · ' + lines + ' 行 · ' + chars + ' 字';
  }

  function updateMeta(){
    var counts = {};
    state.sections.forEach(function(s){ counts[s.type] = (counts[s.type] || 0) + 1; });
    TYPES.forEach(function(t){
      var node = elContent.querySelector('[data-meta="' + t.id + '"]');
      if(!node) return;
      var body = trimmedOf(t.id);
      var chars = body.replace(/\s/g, '').length;
      node.textContent = (counts[t.id] || 0) + ' 次 · ' + countLines(body) + ' 行 · ' + chars + ' 字';

      var tip = elContent.querySelector('[data-tip="' + t.id + '"]');
      if(tip){
        var ready = secondSlotReady(t.id);
        tip.hidden = ready;
        if(!ready) tip.textContent = secondSlotTip(t.id, t.label);
      }
      var tip3 = elContent.querySelector('[data-tip3="' + t.id + '"]');
      if(tip3){
        var ready3 = thirdSlotReady(t.id);
        tip3.hidden = ready3;
        if(!ready3) tip3.textContent = thirdSlotTip(t.id, t.label);
      }
    });
  }

  var KEEP_WHEN_EMPTY = { intro: true, interlude: true, outro: true };

  function buildLyrics(){
    var out = [];
    var meta = metaLines().join('\n\n');   /* 作品名与作者名之间也空一行 */
    if(meta) out.push(meta);            /* 没有作品信息时不留空行 */
    state.sections.forEach(function(s, idx){
      var t = TYPE_MAP[s.type];
      var body = textAtSection(idx);
      if(state.skipEmpty && !body && !KEEP_WHEN_EMPTY[s.type]) return;
      var title = titleFor(t);
      out.push(body ? title + '\n' + body : title);
    });
    return out.join('\n\n');
  }

  /* ===== 10 复制 / 下载 / 重置 ===== */
  /* 本次打开是否已经复制或下载过；导出过就不再拦关闭 */
  var exported = false;
  function hasAnyText(){
    var pool = [state.texts, state.altTexts, state.altTexts3];
    for(var i = 0; i < pool.length; i++){
      var obj = pool[i];
      if(!obj) continue;
      for(var k in obj){
        if(obj[k] && obj[k].trim()) return true;
      }
    }
    return false;
  }
  /* 关闭 / 刷新前提醒：浏览器只显示自己的通用文案，这里的自定义文字仅在部分浏览器可见 */
  window.addEventListener('beforeunload', function(e){
    if(exported || !hasAnyText()) return;
    e.preventDefault();
    e.returnValue = '请确认歌词已保存/复制';
    return e.returnValue;
  });

  function copyText(text){
    if(navigator.clipboard && navigator.clipboard.writeText){
      return navigator.clipboard.writeText(text).then(function(){ return true; })
        .catch(function(){ return legacyCopy(text); });
    }
    return Promise.resolve(legacyCopy(text));
  }
  function legacyCopy(text){
    var ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.top = '-9999px';
    ta.setAttribute('readonly', '');
    document.body.appendChild(ta);
    ta.select();
    var ok = false;
    try { ok = document.execCommand('copy'); } catch(e){ ok = false; }
    document.body.removeChild(ta);
    return ok;
  }

  document.getElementById('btnCopy').addEventListener('click', function(){
    var text = buildLyrics();
    if(!text.trim()){ toast('还没有可复制的内容'); return; }
    copyText(text).then(function(ok){
      if(ok) exported = true;
      toast(ok ? '歌词已复制到剪贴板' : '复制失败，请手动选中稿纸文字');
    });
  });

  document.getElementById('btnDownload').addEventListener('click', function(){
    var text = buildLyrics();
    if(!text.trim()){ toast('还没有可导出的内容'); return; }
    var d = new Date();
    var stamp = '' + d.getFullYear() + pad2(d.getMonth() + 1) + pad2(d.getDate());
    var blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = '歌词-' + stamp + '.txt';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(function(){ URL.revokeObjectURL(url); }, 1000);
    exported = true;
    toast('已下载 歌词-' + stamp + '.txt');
  });

  document.getElementById('btnReset').addEventListener('click', function(){
    if(!confirm('将清空所有段落文字，以及作品名称和作者名（段落结构保留），确定继续？')) return;
    flushHistory();  /* 清空前的状态先进撤销栈 */
    var altTexts = ensureAlt(), altTexts3 = ensureAlt3();
    TYPES.forEach(function(t){
      state.texts[t.id] = '';
      altTexts[t.id] = '';
      altTexts3[t.id] = '';
    });
    /* 作品名、作者名一起清掉，输入框同步变空 */
    state.workName = '';
    state.authorName = '';
    elContent.innerHTML = '';
    buildCards();
    syncMetaInputs();
    renderStructure(); renderLyric(); updateMeta(); scheduleSave();
    toast('已清空内容、作品名与作者名，段落结构保留');
  });

  optCn.addEventListener('change', function(){
    state.showCn = optCn.checked;
    renderLyric(); scheduleSave();
  });
  optSkip.addEventListener('change', function(){
    state.skipEmpty = optSkip.checked;
    scheduleSave();
  });
  optWork.addEventListener('change', function(){
    state.workOn = optWork.checked;
    syncMetaArea(); renderLyric(); scheduleSave();
  });
  optAuthor.addEventListener('change', function(){
    state.authorOn = optAuthor.checked;
    syncMetaArea(); renderLyric(); scheduleSave();
  });

  /* 说明气泡：body 上的 fixed 浮层，自动避开视口四边与面板裁切 */
  var elTipPop = null;
  function tipPop(){
    if(!elTipPop){
      elTipPop = document.createElement('div');
      elTipPop.className = 'tip-pop';
      document.body.appendChild(elTipPop);
    }
    return elTipPop;
  }
  function showTip(el){
    if(!el) return;
    var text = el.getAttribute('data-tip');
    if(!text) return;
    var p = tipPop();
    var title = el.getAttribute('data-tip-title');
    p.textContent = '';
    if(title){
      var h = document.createElement('span');
      h.className = 'tip-title';
      h.textContent = title;
      p.appendChild(h);
    }
    p.appendChild(document.createTextNode(text.replace(/；/g, '；\n')));  /* 按分号断行，说明更好读 */
    p.classList.toggle('has-title', !!title);
    p.classList.add('is-on');
    p.style.left = '0px';
    p.style.top = '0px';
    var r = el.getBoundingClientRect();
    var w = p.offsetWidth, h = p.offsetHeight;
    var vw = window.innerWidth, vh = window.innerHeight;
    var left = r.left + r.width / 2 - w / 2;
    left = Math.max(8, Math.min(left, vw - w - 8));
    var top = r.top - h - 8;
    if(top < 8) top = r.bottom + 8;                       /* 上方放不下就翻到下方 */
    if(top + h > vh - 8) top = Math.max(8, r.top - h - 8);
    p.style.left = left + 'px';
    p.style.top = top + 'px';
  }
  function hideTip(){
    if(elTipPop) elTipPop.classList.remove('is-on');
  }
  function tipOf(e){
    return e.target && e.target.closest ? e.target.closest('.tip-i') : null;
  }
  document.addEventListener('mouseover', function(e){ var t = tipOf(e); if(t) showTip(t); }, true);
  document.addEventListener('mouseout', function(e){ var t = tipOf(e); if(t) hideTip(); }, true);
  document.addEventListener('focusin', function(e){ var t = tipOf(e); if(t) showTip(t); });
  document.addEventListener('focusout', function(e){ var t = tipOf(e); if(t) hideTip(); });
  document.addEventListener('scroll', hideTip, true);
  window.addEventListener('resize', hideTip);

  /* ===== 11 撤销 / 重做 ===== */
  /* 每步存一份快照：文字（三段）、两个开关表、预设与整段结构；视图类开关不参与，免得撤销把显示设置也翻回去 */
  var HISTORY_MAX = 60;
  var history = [], hIdx = -1, hTimer = null, applying = false;
  function snap(){
    return JSON.stringify({
      texts: state.texts,
      altTexts: state.altTexts,
      altTexts3: state.altTexts3,
      dualOn: state.dualOn,
      thirdOn: state.thirdOn,
      presetKey: state.presetKey,
      authorName: state.authorName,
      workName: state.workName,
      sections: serializeSections()
    });
  }

  function historyReset(){
    clearTimeout(hTimer);
    history = [snap()];
    hIdx = 0;
  }
  function pushHistory(){
    if(applying) return;
    var s = snap();
    if(s === history[hIdx]) return;
    history = history.slice(0, hIdx + 1);
    history.push(s);
    if(history.length > HISTORY_MAX) history.shift();
    hIdx = history.length - 1;
  }
  /* 连续敲字只算一步：停顿 420ms 后才落一笔 */
  function rememberSoon(){
    if(applying) return;
    clearTimeout(hTimer);
    hTimer = setTimeout(pushHistory, 420);
  }
  function flushHistory(){
    clearTimeout(hTimer);
    pushHistory();
  }
  function applySnap(json){
    var d = JSON.parse(json);
    applying = true;
    state.texts = d.texts;
    state.altTexts = d.altTexts;
    state.altTexts3 = d.altTexts3;
    state.dualOn = d.dualOn;
    state.thirdOn = d.thirdOn;
    state.presetKey = d.presetKey;
    state.authorName = d.authorName || '';
    state.workName = d.workName || '';
    syncMetaInputs();
    state.sections = deserializeSections(d.sections);
    elContent.innerHTML = '';
    buildCards();
    renderStructure(); renderLyric(); updateMeta();
    scheduleSave();
    applying = false;
  }
  function undo(){
    flushHistory();
    if(hIdx <= 0){ toast('没有可撤销的操作'); return; }
    hIdx--;
    applySnap(history[hIdx]);
    toast('已撤销');
  }
  function redo(){
    flushHistory();
    if(hIdx >= history.length - 1){ toast('没有可重做的操作'); return; }
    hIdx++;
    applySnap(history[hIdx]);
    toast('已重做');
  }
  document.addEventListener('keydown', function(e){
    if(!(e.ctrlKey || e.metaKey) || e.altKey) return;
    if(elModal && !elModal.hidden) return;      /* 弹窗里交给输入框自己的撤销 */
    var k = (e.key || '').toLowerCase();
    if(k === 'z'){ e.preventDefault(); if(e.shiftKey){ redo(); } else { undo(); } }
    else if(k === 'y'){ e.preventDefault(); redo(); }
  });

  /* ===== 12 导入歌词：整首歌词拆回 01 / 02 ===== */
  /* 标签别名按优先级排：先认 pre-verse / pre-chorus，别被 verse / chorus 抢走 */
  var TAG_RULES = [
    [/pre[\s-]?verse|预主歌/, 'preverse'],
    [/pre[\s-]?chorus|预副歌/, 'prechorus'],
    [/verse|主歌/, 'verse'],
    [/chorus|副歌/, 'chorus'],
    [/intro|前奏/, 'intro'],
    [/interlude|间奏/, 'interlude'],
    [/bridge|桥/, 'bridge'],
    [/outro|尾奏|结尾|尾声/, 'outro']
  ];
  function typeOfTag(raw){
    var s = String(raw || '').toLowerCase().trim();
    if(!s) return '';
    for(var i = 0; i < TAG_RULES.length; i++){
      if(TAG_RULES[i][0].test(s)) return TAG_RULES[i][1];
    }
    return '';
  }
  /* 只认独占一行的 [标签] 或 【标签】；多出来的标签自动删掉，正文照留 */
  var TAG_LEAD = /^\s*[\[【]([^\]】]+)[\]】]\s*(.*)$/;
  /* 不带括号的裸标签行：Verse / Verse 2 / 副歌： 这类整行只有标签的也认 */
  var TAG_BARE = /^\s*(intro|interlude|outro|pre[\s-]?verse|pre[\s-]?chorus|verse|chorus|bridge|前奏|间奏|尾奏|结尾|尾声|预主歌|主歌|预副歌|副歌|桥)\s*[0-9一二三四五六七八九十]{0,2}\s*[:：]?\s*$/i;
  var TAG_ANY = /[\[【][^\[\]【】]{1,32}[\]】]/g;
  /* 正文行里夹带的标签（行首、行中、行尾）一律剥掉，顺手收掉多余空格与孤立标点 */
  function stripTags(line){
    return line.replace(TAG_ANY, '').replace(/\s{2,}/g, ' ').replace(/^[\s·、,，。:：;；-]+|[\s·、,，:：;；-]+$/g, '');
  }
  function splitLyrics(text){
    var items = [], cur = null, unknown = 0, orphan = false, stripped = 0;
    String(text || '').replace(/\r\n?/g, '\n').split('\n').forEach(function(line){
      var lead = TAG_LEAD.exec(line);
      if(lead){
        var type = typeOfTag(lead[1]);
        var rest = stripTags(lead[2]);
        if(rest !== lead[2].trim()) stripped++;
        /* 认得出的标签开新段；标签后面同一行还写了词，就当作这段的第一行 */
        if(type){
          cur = { type: type, body: [] };
          items.push(cur);
        }else{
          /* 认不出的标签也当多余标签删掉，只删标签本身，文字照留 */
          unknown++;
          if(!rest.trim()) return;
        }
        if(rest.trim()){
          if(cur) cur.body.push(rest); else orphan = true;
        }
        return;
      }
      /* 裸标签（不带括号）：同样开新段 */
      var bare = TAG_BARE.exec(line);
      if(bare){
        var bareType = typeOfTag(bare[1]);
        if(bareType){
          cur = { type: bareType, body: [] };
          items.push(cur);
          return;
        }
      }
      var clean = line;
      if(clean.indexOf('[') !== -1 || clean.indexOf('【') !== -1){
        clean = stripTags(clean);
        if(clean !== line.trim()) stripped++;
      }
      if(!clean.trim()) return;
      if(!cur){ orphan = true; return; }
      cur.body.push(clean);
    });
    return { items: items, unknown: unknown, orphan: orphan, stripped: stripped };
  }

  function importLyrics(text){
    var res = splitLyrics(text);
    var items = res.items.slice(0, MAX_SECTIONS);
    if(!items.length){ toast('没认出段落标签，请按 [Verse]、[Chorus] 这样写'); return false; }
    flushHistory();  /* 导入前的状态先进撤销栈 */

    /* 建结构：整份结构都由导入生成，全部打上 fixed＝不可拖动、不可删；
       桥另外记下它后面跟的段落，用来算版本（v1 / v2 / v3） */
    var list = items.map(function(it, i){
      var s = mkSection(it.type);
      s.fixed = true;
      if(it.type === 'bridge'){
        var next = '';
        for(var j = i + 1; j < items.length; j++){
          if(items[j].type !== 'bridge'){ next = items[j].type; break; }
        }
        s.manual = next === 'verse' ? 'beforeVerse' : next === 'prechorus' ? 'beforePC' : 'beforeChorus';
      }
      return s;
    });

    /* 每段落到哪一版：和 02 栏同一套规则——
       普通段落按同类第几次出现；桥看落点，且只有两个以上桥时才用第二版起 */
    var seen = {};
    list.forEach(function(s){ seen[s.type] = (seen[s.type] || 0) + 1; });
    var kinds = {};
    list.forEach(function(s){ if(s.type === 'bridge' && s.manual) kinds[s.manual] = true; });

    /* 分版本：同一类的多次出现先按内容去重——
       内容和已有某一版一模一样就复用那一版（不占新版本），
       内容不一样才依次占 v1 / v2 / v3 */
    var capOf = function(type){ var t = TYPE_MAP[type]; return t ? t.cap : 1; };
    var used = {}, slots = [], overflow = 0;
    list.forEach(function(s, i){
      var type = s.type;
      if(TYPE_MAP[type].noInput){ slots.push(0); return; }
      if(type === 'bridge'){
        if(seen.bridge < 2){ slots.push(1); return; }
        slots.push(s.manual && s.manual === 'beforePC' && kinds.beforeVerse ? 3 : 2);
        return;
      }
      var body = trimmedStr(((items[i] && items[i].body) || []).join('\n'));
      if(!body){ slots.push(0); return; }
      var pool = used[type] || (used[type] = []);
      var hit = -1;
      for(var k = 0; k < pool.length; k++){
        if(pool[k] === body){ hit = k; break; }
      }
      if(hit >= 0){ slots.push(hit + 1); return; }
      if(pool.length >= capOf(type)){ overflow++; slots.push(0); return; }
      pool.push(body);
      slots.push(pool.length);
    });

    /* 写文字：同一版只写一次（内容重复的就是同一版）；导入里没出现的类型保持原样 */
    var alt = ensureAlt(), alt3 = ensureAlt3();
    list.forEach(function(s, i){
      var which = slots[i];
      s.slot = which || 0;
      if(!which) return;
      var body = trimmedStr(((items[i] && items[i].body) || []).join('\n'));
      if(which === 1) state.texts[s.type] = body;
      else if(which === 2) alt[s.type] = body;
      else alt3[s.type] = body;
    });

    /* 开关：用到第二 / 第三版才打开；桥只有一段时就回到第一版 */
    Object.keys(seen).forEach(function(type){
      if(!canDual(type) || type === 'bridge') return;
      var maxSlot = 0;
      list.forEach(function(s){ if(s.type === type) maxSlot = Math.max(maxSlot, s.slot || 0); });
      if(maxSlot >= 2) state.dualOn[type] = true;
      if(maxSlot >= 3 && canThird(type)) state.thirdOn[type] = true;
    });
    if(seen.bridge) state.dualOn.bridge = seen.bridge >= 2;

    state.sections = normalizeSections(list);
    /* 导入出来的结构都是可自由拖删的自定义段，不属于经典 / 完全，
       所以预设高亮落在「空白」这套上（＝从零起稿的底） */
    state.presetKey = detectPresetKeyOf(state.sections) || 'import';
    elContent.innerHTML = '';
    buildCards();
    renderStructure(); renderLyric(); updateMeta(); scheduleSave();

    var note = '已拆回 ' + items.length + ' 段';
    if(res.items.length > items.length) note += '（超过 ' + MAX_SECTIONS + ' 段，后面的没导入）';
    if(overflow) note += '；' + overflow + ' 段超出可存版本（同类最多 v1–v3），文字没放进去';
    if(res.unknown) note += '；' + res.unknown + ' 个多余标签已删掉';
    if(res.stripped) note += '；' + res.stripped + ' 行里夹带的标签已清掉';
    if(res.orphan) note += '；第一个标签前的文字已忽略';
    toast(note);
    return true;
  }

  function openImport(){
    if(!elModal) return;
    elModal.hidden = false;
    if(elImportMsg) elImportMsg.textContent = '';
    if(elImportText){ elImportText.value = ''; setTimeout(function(){ elImportText.focus(); }, 20); }
  }
  function closeImport(){ if(elModal) elModal.hidden = true; }
  /* 选 .txt：优先按 UTF-8 解，出现乱码替换符再退 GB18030（老记事本存的 txt） */
  function decodeTxt(buf){
    var utf8 = new TextDecoder('utf-8', {fatal:false}).decode(buf);
    if(utf8.indexOf('\uFFFD') === -1) return utf8;
    try{ return new TextDecoder('gb18030').decode(buf); }catch(e){ return utf8; }
  }
  function readTxtFile(file){
    if(!file) return;
    var reader = new FileReader();
    reader.onload = function(){
      var text = decodeTxt(reader.result).replace(/\r\n?/g, '\n').trim();
      if(!text){ if(elImportMsg) elImportMsg.textContent = '这个文件是空的'; return; }
      if(elImportText){ elImportText.value = text; elImportText.focus(); }
      if(elImportMsg) elImportMsg.textContent = '已读入「' + file.name + '」';
    };
    reader.onerror = function(){ if(elImportMsg) elImportMsg.textContent = '文件读不出来，换个 txt 再试'; };
    reader.readAsArrayBuffer(file);
  }
  on(elBtnImport, 'click', openImport);
  on(elImportFileBtn, 'click', function(){ if(elImportFile) elImportFile.click(); });
  on(elImportFile, 'change', function(){
    readTxtFile(elImportFile.files && elImportFile.files[0]);
    elImportFile.value = '';
  });
  on(document.getElementById('importCancel'), 'click', closeImport);
  on(document.getElementById('importGo'), 'click', function(){
    var text = elImportText ? elImportText.value : '';
    if(!text.trim()){ if(elImportMsg) elImportMsg.textContent = '先粘一段带段落标签的歌词进来'; return; }
    if(importLyrics(text)) closeImport();
  });
  on(elModal, 'click', function(e){ if(e.target === elModal) closeImport(); });

  /* ===== 13 作者 / 作品名（内联在稿纸上方） ===== */
  /* 输入框回填：作者名等于默认名时留空，让占位提示「默认作者为…」接管 */
  function syncMetaInputs(){
    if(elWorkName && elWorkName.value !== state.workName) elWorkName.value = state.workName || '';
    var name = (state.authorName || '').trim();
    var show = (name === AUTHOR_DEFAULT) ? '' : name;
    if(elAuthorName && elAuthorName.value !== show) elAuthorName.value = show;
  }
  /* 两个输入各自跟随自己的开关：关掉就隐藏，不占位；都关掉时整行收掉 */
  function syncMetaArea(){
    if(elFieldWork) elFieldWork.hidden = !state.workOn;
    if(elFieldAuthor) elFieldAuthor.hidden = !state.authorOn;
    if(elMetaFields) elMetaFields.hidden = !(state.workOn || state.authorOn);
  }
  function bindMetaInput(el, key){
    on(el, 'input', function(){
      state[key] = el.value.trim();
      renderLyric(); scheduleSave();
    });
  }
  bindMetaInput(elWorkName, 'workName');
  bindMetaInput(elAuthorName, 'authorName');
  on(elAuthorName, 'blur', function(){
    /* 清空后仍显示占位提示，导出时会自动用默认名 */
    if(!(elAuthorName.value || '').trim()) toast('未填作者名，将使用默认的 ' + AUTHOR_DEFAULT);
  });

  document.addEventListener('keydown', function(e){
    if(e.key !== 'Escape') return;
    if(elModal && !elModal.hidden) closeImport();
  });

  /* ===== 14 初始化 ===== */
  /* 认不出预设就留空（反向导入出来的自定义结构），别硬套一套预设去限制追加桥的落点 */
  if(!state.presetKey) state.presetKey = detectPresetKey();
  /* 旧草稿里没有 [Pre-Verse] 的预设结构，统一补成默认的单 */
  if(hasPresetSegments() && presetPreverseCount() === 0) applyPreverse(true);
  buildCards();
  bindPresets();
  optCn.checked = state.showCn;
  optSkip.checked = state.skipEmpty;
  optWork.checked = state.workOn;
  optAuthor.checked = state.authorOn;
  syncMetaInputs();
  syncMetaArea();
  renderStructure();
  renderLyric();
  updateMeta();
  historyReset();
  if(elSave) elSave.textContent = '草稿自动保存';
})();
