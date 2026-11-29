(function(){
  'use strict';

  /* ===== 段落类型定义 ===== */
  var TYPES = [
    {id:'intro',     label:'Intro',      cn:'前奏', tag:'#7a8794', ink:'#666c73', ph:'氛围、动机或一句开场白'},
    {id:'preverse',  label:'Pre-Verse',  cn:'预主歌',    tag:'#8ba0b0', ink:'#5b6f7d', ph:'进入主歌之前的铺垫'},
    {id:'verse',     label:'Verse',      cn:'主歌',      tag:'#9ab6cb', ink:'#4d6a82', ph:'叙事与铺陈，交代场景与情绪'},
    {id:'prechorus', label:'Pre-Chorus', cn:'预副歌',    tag:'#cf9870', ink:'#9a5a2e', ph:'把情绪往上顶的过渡句'},
    {id:'chorus',    label:'Chorus',     cn:'副歌',      tag:'#e0a63f', ink:'#a3741a', ph:'记忆点、核心情绪与重复句'},
    {id:'interlude', label:'Interlude',  cn:'间奏',      tag:'#a3aab1', ink:'#586066', ph:'段落之间的留白、器乐短句或插句', noInput:true},
    {id:'bridge',    label:'Bridge',     cn:'桥',        tag:'#88b39b', ink:'#3f6d55', ph:'视角、节奏或情绪的转折'},
    {id:'outro',     label:'Outro',      cn:'尾奏/结尾', tag:'#7a8794', ink:'#666c73', ph:'收束、回响或余韵'}
  ];
  var TYPE_MAP = {};
  TYPES.forEach(function(t){ TYPE_MAP[t.id] = t; });

  var STORE_KEY = 'lyric-section-merger:v4';
  var LEGACY_KEYS = ['lyric-section-merger:v3', 'lyric-section-merger:v2', 'lyric-section-merger:v1'];
  var MAX_SECTIONS = 24;

  var PRESETS = {
    full:    ['intro','preverse','verse','prechorus','chorus','interlude','preverse','verse','prechorus','chorus','bridge','prechorus','chorus','outro'],
    classic: ['intro','verse','prechorus','chorus','interlude','verse','prechorus','chorus','bridge','prechorus','chorus','outro'],
    basic:   ['intro','verse','chorus','interlude','verse','chorus','bridge','chorus','outro']
  };

  /* ===== DOM ===== */
  var elContent = document.getElementById('contentList');
  var elList = document.getElementById('structureList');
  var elBridgeVerseNth = document.getElementById('bridgeVerseNth');
  var elBridgeAddVerse = document.getElementById('bridgeAddVerse');
  var elBridgePCNth = document.getElementById('bridgePCNth');
  var elBridgeAddPC = document.getElementById('bridgeAddPC');
  var elBridgeChorusNth = document.getElementById('bridgeChorusNth');
  var elBridgeAddChorus = document.getElementById('bridgeAddChorus');
  var elBridgeTip = document.getElementById('bridgeTip');
  var elBridgeTools = document.getElementById('bridgeTools');
  var elEmpty = document.getElementById('structureEmpty');
  var elSheet = document.getElementById('lyricSheet');
  var elStats = document.getElementById('stats');
  var elSave = document.getElementById('saveStatus');
  var elToast = document.getElementById('toast');
  var optCn = document.getElementById('optCn');
  var optSkip = document.getElementById('optSkip');

  /* ===== 状态 ===== */
  var uidSeq = 0;
  function mkSection(type){
    uidSeq = (uidSeq + 1) % 9999;
    return { uid: 'u' + Date.now().toString(36) + uidSeq, type: type };
  }
  function defaultState(){
    var texts = {};
    TYPES.forEach(function(t){ texts[t.id] = ''; });
    return {
      texts: texts,
      sections: PRESETS.classic.map(mkSection),
      showCn: false,
      skipEmpty: true,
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
  function loadState(){
    try {
      var saved = readStore();
      if(!saved || typeof saved !== 'object') return defaultState();
      var st = defaultState();
      if(saved.texts && typeof saved.texts === 'object'){
        TYPES.forEach(function(t){
          if(typeof saved.texts[t.id] === 'string') st.texts[t.id] = saved.texts[t.id];
        });
      }
      if(Array.isArray(saved.sections)){
        st.sections = normalizeSections(saved.sections.slice(0, MAX_SECTIONS));
      }
      st.showCn = !!saved.showCn;
      st.skipEmpty = (saved.skipEmpty === undefined) ? true : !!saved.skipEmpty;
      if(saved.dualOn && typeof saved.dualOn === 'object'){
        Object.keys(st.dualOn).forEach(function(k){
          if(saved.dualOn[k]) st.dualOn[k] = true;
        });
      }
      if(saved.altTexts && typeof saved.altTexts === 'object'){
        Object.keys(st.altTexts).forEach(function(k){
          if(typeof saved.altTexts[k] === 'string') st.altTexts[k] = saved.altTexts[k];
        });
      }
      if(saved.thirdOn && typeof saved.thirdOn === 'object'){
        Object.keys(st.thirdOn).forEach(function(k){
          if(saved.thirdOn[k]) st.thirdOn[k] = true;
        });
      }
      if(saved.altTexts3 && typeof saved.altTexts3 === 'object'){
        Object.keys(st.altTexts3).forEach(function(k){
          if(typeof saved.altTexts3[k] === 'string') st.altTexts3[k] = saved.altTexts3[k];
        });
      }
      return st;
    } catch(e){
      return defaultState();
    }
  }
  var state = loadState();

  /* ===== 小工具 ===== */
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
    clearTimeout(saveTimer);
    saveTimer = setTimeout(function(){
      var ok = true;
      try { localStorage.setItem(STORE_KEY, JSON.stringify(state)); } catch(e){ ok = false; }
      if(elSave) elSave.textContent = ok ? '草稿已保存' : '本地存储不可用';
    }, 380);
  }

  function pad2(n){ return n < 10 ? '0' + n : String(n); }
  function textOf(type){ return (state.texts[type] || ''); }
  function altOf(type){ return (state.altTexts && state.altTexts[type]) || ''; }
  function alt3Of(type){ return (state.altTexts3 && state.altTexts3[type]) || ''; }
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
  function textAtSection(idx){
    var s = state.sections[idx];
    if(!s) return '';
    var type = s.type;
    if(!DUAL_TYPES[type]) return trimmedOf(type);
    /* 第二/三段只有勾选开启时才参与输出；关闭只影响显示，输入内容仍保留在 state 里 */
    var dualOn = !!(state.dualOn && state.dualOn[type]);
    var thirdOn = !!(dualOn && state.thirdOn && state.thirdOn[type]);
    if(type === 'bridge'){
      if(!s.manual) return trimmedOf(type);
      if(!dualOn) return trimmedOf(type);
      if(thirdOn && bridgeVersionOf(s.manual) === 3){
        return trimmedAlt3(type) || trimmedAlt(type) || trimmedOf(type);
      }
      return trimmedAlt(type) || trimmedOf(type);
    }
    var nth = 0;
    for(var i = 0; i <= idx; i++){
      if(state.sections[i].type === type) nth++;
    }
    if(nth === 2 && dualOn){
      var alt = trimmedAlt(type);
      if(alt) return alt;
    } else if(nth >= 3 && THIRD_TYPES[type]){
      if(thirdOn && trimmedAlt3(type)) return trimmedAlt3(type);
      if(dualOn && trimmedAlt(type)) return trimmedAlt(type);
    }
    return trimmedOf(type);
  }
  function countLines(str){
    if(!str) return 0;
    return str.split('\n').filter(function(l){ return l.trim() !== ''; }).length;
  }

  /* ===== 01 段落内容卡 ===== */
  var DUAL_TYPES = { preverse: true, verse: true, prechorus: true, chorus: true, bridge: true };
  var THIRD_TYPES = { prechorus: true, chorus: true, bridge: true };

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
      if(DUAL_TYPES[t.id]){
        seq1 = document.createElement('span');
        seq1.className = 'sec-seq';
        seq1.textContent = '（1）';
      }

      var dual = null;
      if(DUAL_TYPES[t.id]){
        dual = document.createElement('label');
        dual.className = 'dual-switch';
        dual.title = t.id === 'bridge'
          ? '写入「追加的 [Bridge]」内容（第二版）；跟在副歌后的桥是第一版'
          : '写入结构里第二个 [' + t.label + '] 的内容，与本段逐字对照着色';
        var cb = document.createElement('input');
        cb.type = 'checkbox';
        cb.setAttribute('data-dual', t.id);
        cb.checked = !!(state.dualOn && state.dualOn[t.id]);
        dual.appendChild(cb);
        var cbLabel = document.createElement('span');
        cbLabel.textContent = '（2）';
        dual.appendChild(cbLabel);
      }

      var third = null;
      if(THIRD_TYPES[t.id]){
        third = document.createElement('label');
        third.className = 'dual-switch';
        third.title = t.id === 'bridge'
          ? '写入第二个追加的 [Bridge] 内容（第三版）'
          : '写入结构里第三个 [' + t.label + '] 的内容，与第一段逐字对照着色';
        var cb3 = document.createElement('input');
        cb3.type = 'checkbox';
        cb3.setAttribute('data-third', t.id);
        cb3.checked = !!(state.thirdOn && state.thirdOn[t.id]);
        cb3.disabled = !(state.dualOn && state.dualOn[t.id]);
        third.hidden = !(state.dualOn && state.dualOn[t.id]);
        third.appendChild(cb3);
        var cb3Label = document.createElement('span');
        cb3Label.textContent = '（3）';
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
      if(DUAL_TYPES[t.id]) paintAlt(t.id);
      if(THIRD_TYPES[t.id]) paintAlt3(t.id);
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
    var dual = !!(DUAL_TYPES[t.id] && state.dualOn && state.dualOn[t.id]);
    var triple = !!(dual && THIRD_TYPES[t.id] && state.thirdOn && state.thirdOn[t.id]);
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
    lbAText.textContent = '（1）';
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
    lbBText.textContent = '（2）';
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
      lbCText.textContent = '（3）';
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
    var type = ta.getAttribute('data-type');
    var alt = ta.getAttribute('data-alt');
    var alt3 = ta.getAttribute('data-alt3');
    if(type){
      state.texts[type] = ta.value;
      TYPES.forEach(function(x){
        if(DUAL_TYPES[x.id]) paintAlt(x.id);
        if(THIRD_TYPES[x.id]) paintAlt3(x.id);
      });
      updateMeta();
      renderLyric();
    } else if(alt){
      if(!state.altTexts) state.altTexts = {};
      state.altTexts[alt] = ta.value;
      paintAlt(alt);
      renderLyric();
    } else if(alt3){
      if(!state.altTexts3) state.altTexts3 = {};
      state.altTexts3[alt3] = ta.value;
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
      if(!state.thirdOn) state.thirdOn = {};
      state.thirdOn[tType] = cbt.checked;
      var tBody = elContent.querySelector('[data-body="' + tType + '"]');
      if(tBody && TYPE_MAP[tType]) fillCardBody(tBody, TYPE_MAP[tType]);
      renderLyric(); updateMeta(); scheduleSave();
      return;
    }
    var cb = e.target.closest('input[data-dual]');
    if(!cb) return;
    var type = cb.getAttribute('data-dual');
    if(!state.dualOn) state.dualOn = {};
    if(!state.thirdOn) state.thirdOn = {};
    state.dualOn[type] = cb.checked;
    if(!cb.checked && state.thirdOn[type]){
      /* （3）还亮着时不让他关（2）：提示先关（3），避免误点丢内容 */
      state.dualOn[type] = true;
      cb.checked = true;
      toast('请先关闭（3）');
      return;
    }
    var thirdCb = elContent.querySelector('input[data-third="' + type + '"]');
    if(thirdCb){
      thirdCb.disabled = !cb.checked;
      thirdCb.checked = !!state.thirdOn[type];
      /* 只有打开（2）时才露出（3）选项 */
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
        if(!state.altTexts) state.altTexts = {};
        state.altTexts[cType] = '';
      } else if(which === '3'){
        if(!state.altTexts3) state.altTexts3 = {};
        state.altTexts3[cType] = '';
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
      if(!state.altTexts) state.altTexts = {};
      if(!state.altTexts3) state.altTexts3 = {};
      var tmp3 = state.altTexts[t3] || '';
      state.altTexts[t3] = state.altTexts3[t3] || '';
      state.altTexts3[t3] = tmp3;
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
      if(!state.altTexts) state.altTexts = {};
      var tmp = state.texts[type] || '';
      state.texts[type] = state.altTexts[type] || '';
      state.altTexts[type] = tmp;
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

  /* ===== 02 段落结构（只用预设，不显示段落标签） ===== */
  function bindPresets(){
    document.querySelectorAll('button[data-preset]').forEach(function(b){
      b.addEventListener('click', function(){
        var key = b.getAttribute('data-preset');
        if(!PRESETS[key]) return;
        state.sections = normalizeSections(PRESETS[key].map(mkSection));
        renderStructure(); renderLyric(); updateMeta(); scheduleSave();
        toast('已套用预设结构');
      });
    });
  }

  /* ===== Bridge 定位追加：按「第几段 [X] 前」定位，留空＝全部，多个用「、」隔开 ===== */
  var BRIDGE_KINDS = {
    beforeVerse:  { type: 'verse',     label: 'Verse' },
    beforePC:     { type: 'prechorus', label: 'Pre-Chorus' },
    beforeChorus: { type: 'chorus',    label: 'Chorus' }
  };
  /* 每套预设开放哪些落点，其余选项不出现 */
  var PRESET_BRIDGE_ROWS = {
    basic:   ['beforeChorus'],
    classic: ['beforePC', 'beforeChorus'],
    full:    ['beforeVerse', 'beforePC', 'beforeChorus']
  };
  /* 当前结构匹配哪套预设（忽略手动加的段），匹配不上返回 null */
  function detectPresetKey(){
    var seq = state.sections.filter(function(s){ return !s.manual; }).map(function(s){ return s.type; });
    if(!seq.length) return null;
    for(var key in PRESETS){
      var ref = PRESETS[key];
      if(ref.length !== seq.length) continue;
      var same = true;
      for(var i = 0; i < ref.length; i++){ if(ref[i] !== seq[i]){ same = false; break; } }
      if(same) return key;
    }
    return null;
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
    if(!hasPresetSegments()){ toast('先选择一套预设结构，再追加 Bridge'); return; }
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
    var ready = hasPresetSegments();
    var allow = PRESET_BRIDGE_ROWS[detectPresetKey()] || null;
    var anyOpt = false;
    [
      ['beforeVerse', elBridgeVerseNth, elBridgeAddVerse],
      ['beforePC', elBridgePCNth, elBridgeAddPC],
      ['beforeChorus', elBridgeChorusNth, elBridgeAddChorus]
    ].forEach(function(row){
      var kind = row[0], nthEl = row[1], addBtn = row[2];
      var count = bridgeTargets(kind).length;
      /* 没选预设、结构里没这类段落、或这套预设不开放这个落点，就不出现这个选项 */
      var open = count > 0 && (!allow || allow.indexOf(kind) >= 0);
      var rowEl = document.querySelector('[data-brow="' + kind + '"]');
      if(rowEl) rowEl.hidden = !open;
      if(open) anyOpt = true;
      var off = !ready || !open;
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
    if(elBridgeTools) elBridgeTools.hidden = !anyOpt;
    if(elBridgeTip) elBridgeTip.style.display = ready ? 'none' : 'block';
    if(elBridgeTools) elBridgeTools.classList.toggle('is-off', !ready);
  }

  elBridgeAddVerse.addEventListener('click', function(){ addBridge('beforeVerse', elBridgeVerseNth); });
  elBridgeAddPC.addEventListener('click', function(){ addBridge('beforePC', elBridgePCNth); });
  elBridgeAddChorus.addEventListener('click', function(){ addBridge('beforeChorus', elBridgeChorusNth); });
  elBridgeVerseNth.addEventListener('keydown', function(e){
    if(e.key === 'Enter'){ e.preventDefault(); addBridge('beforeVerse', elBridgeVerseNth); }
  });
  elBridgePCNth.addEventListener('keydown', function(e){
    if(e.key === 'Enter'){ e.preventDefault(); addBridge('beforePC', elBridgePCNth); }
  });
  elBridgeChorusNth.addEventListener('keydown', function(e){
    if(e.key === 'Enter'){ e.preventDefault(); addBridge('beforeChorus', elBridgeChorusNth); }
  });

  /* 前奏只留一个、都放最前；尾奏只留一个并放到最后，其余保持顺序 */
  function normalizeSections(list){
    var kept = [];
    list.forEach(function(s){
      if(!s || !TYPE_MAP[s.type]) return;
      if(s.type === 'outro' && kept.some(function(x){ return x.type === 'outro'; })) return;
      if(s.type === 'intro' && kept.some(function(x){ return x.type === 'intro'; })) return;
      kept.push({ uid: s.uid || mkSection(s.type).uid, type: s.type, manual: s.manual || null });
    });
    var intro = [], outro = null, rest = [];
    kept.forEach(function(s){
      if(s.type === 'intro') intro.push(s);
      else if(s.type === 'outro') outro = s;
      else rest.push(s);
    });
    var out = intro.concat(rest);
    if(outro) out.push(outro);
    return out;
  }

  /* 结构列表里标签后的段序：默认（1），开启第二/三段后按位置给（2）/（3） */
  var NO_SEQ_TYPES = { intro:1, interlude:1, outro:1 };
  function seqLabelOf(idx){
    var s = state.sections[idx];
    if(!s || NO_SEQ_TYPES[s.type]) return '';
    var type = s.type;
    var dualOn = !!(state.dualOn && state.dualOn[type]);
    var thirdOn = !!(dualOn && state.thirdOn && state.thirdOn[type]);
    if(type === 'bridge'){
      if(!s.manual || !dualOn) return '（1）';
      return '（' + bridgeVersionOf(s.manual) + '）';
    }
    if(!dualOn) return '（1）';
    var nth = 1;
    for(var i = 0; i < idx; i++){
      if(state.sections[i].type === type) nth++;
    }
    if(nth <= 1) return '（1）';
    if(nth >= 3 && THIRD_TYPES[type]){
      return thirdOn ? '（3）' : '（2）';
    }
    return '（2）';
  }

  function renderStructure(){
    /* 每次渲染都归一：前奏最多两个、都在最前，尾奏在最后 */
    state.sections = normalizeSections(state.sections);
    elList.innerHTML = '';
    elEmpty.style.display = state.sections.length ? 'none' : 'block';
    syncPins();

    state.sections.forEach(function(s, i){
      var t = TYPE_MAP[s.type];
      var li = document.createElement('li');
      li.className = 'st-item';
      var pinned = (s.type === 'intro' || s.type === 'outro');
      var lockedBridge = (s.type === 'bridge' && s.manual);
      li.setAttribute('data-uid', s.uid);
      li.setAttribute('draggable', (s.manual && !lockedBridge) ? 'true' : 'false');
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

      if(!s.manual){
        /* 预设结构内的段落：位置与去留都固定 */
        var lock = document.createElement('span');
        lock.className = 'st-lock';
        lock.title = '预设结构固定';
        lock.setAttribute('aria-label', '预设结构固定');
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

    if(!item.manual) return;   /* 预设结构固定，不响应移序与删除 */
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
    if(!moving || !moving.manual) return;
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

  /* ===== 03 完整歌词 ===== */
  /* 段落标题：带中文名时用中文（前奏段固定叫「前奏」） */
  function titleFor(t, cn){
    return state.showCn ? '[' + t.label + ' ' + (cn || t.cn) + ']' : '[' + t.label + ']';
  }
  function cnAt(s, idx){
    return TYPE_MAP[s.type].cn;
  }

  function renderLyric(){
    elSheet.innerHTML = '';

    if(!state.sections.length){
      var hint = document.createElement('p');
      hint.className = 'sheet-hint';
      hint.textContent = '结构还是空的——在中间栏选一套预设结构，这里就会实时生成完整歌词。';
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
      head.textContent = titleFor(t, cnAt(s, idx));
      block.appendChild(head);

      var body = textAtSection(idx);
      var p = document.createElement('p');
      if(body){
        p.className = 'ly-body';
        p.textContent = body;
      } else {
        p.className = 'ly-empty';
        p.textContent = t.noInput ? '（间奏，无需填写）' : '（这一段还没有内容）';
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
    state.sections.forEach(function(s, idx){
      var t = TYPE_MAP[s.type];
      var body = textAtSection(idx);
      if(state.skipEmpty && !body && !KEEP_WHEN_EMPTY[s.type]) return;
      out.push(body ? titleFor(t, cnAt(s, idx)) + '\n' + body : titleFor(t, cnAt(s, idx)));
    });
    return out.join('\n\n');
  }

  /* ===== 复制 / 下载 / 重置 ===== */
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
    toast('已下载 歌词-' + stamp + '.txt');
  });

  document.getElementById('btnReset').addEventListener('click', function(){
    if(!confirm('将清空所有段落文字与段落结构，确定继续？')) return;
    TYPES.forEach(function(t){
      state.texts[t.id] = '';
      if(state.altTexts) state.altTexts[t.id] = '';
      if(state.altTexts3) state.altTexts3[t.id] = '';
      if(state.dualOn) state.dualOn[t.id] = false;
      if(state.thirdOn) state.thirdOn[t.id] = false;
    });
    state.sections = [];
    elContent.innerHTML = '';
    buildCards();
    renderStructure(); renderLyric(); updateMeta(); scheduleSave();
    toast('已清空');
  });

  optCn.addEventListener('change', function(){
    state.showCn = optCn.checked;
    renderLyric(); scheduleSave();
  });
  optSkip.addEventListener('change', function(){
    state.skipEmpty = optSkip.checked;
    scheduleSave();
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
    p.textContent = text.replace(/；/g, '；\n');   /* 按分号断行，说明更好读 */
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

  /* ===== 初始化 ===== */
  buildCards();
  bindPresets();
  optCn.checked = state.showCn;
  optSkip.checked = state.skipEmpty;
  renderStructure();
  renderLyric();
  updateMeta();
  if(elSave) elSave.textContent = '草稿自动保存';
})();
