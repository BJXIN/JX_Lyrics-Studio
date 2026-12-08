# 敬新 · 歌词操作台 · 项目文档

一个纯前端单页小工具：把「段落内容 → 段落结构 → 完整歌词」串成一条流水线，边写边看成品歌词，并支持段落的多段/多版与逐字对照着色。

- 打开方式：双击 `index.html`（`file://` 直接可用，无需服务器）
- 技术栈：原生 HTML + CSS + JavaScript，无框架、无构建、无网络依赖
- 数据存储：浏览器 `localStorage`，自动保存文字与段落结构（含当前预设、单/双 `[Pre-Verse]`、追加的桥），关掉页面再打开原样还在；首次打开默认「经典」预设

---

## 1. 目录结构

```
├── index.html                    主页面（三栏工作台骨架 + 外链 css/js，带 ?v= 版本号）
├── css/
│   └── lyric-section-merger.css  全部样式（深色录音室风 + 稿纸质感）
├── js/
│   └── lyric-section-merger.js   全部逻辑（状态、渲染、拖拽、对比着色、导出）
├── README.md                     本文件
└── _backup/                      上一个版本的备份（只保留一套），不参与运行
```

> `index.html` 里两个资源都带 `?v=NN`。**每次改动 css/js/html 后必须把 NN 加 1**，否则 Edge 会吃缓存，看到的还是旧页面。

---

## 2. 界面与三栏职责

| 面板 | 标题 | 头部 | 作用 |
| --- | --- | --- | --- |
| 01 | 段落内容 | 左 `!` 说明、右「清空全部」 | 每个可填写段落一张卡片（`[Pre-Verse]`→`[Outro]`），填第一段，按需开第二、三段做逐字对照 |
| 02 | 段落结构 | 左 `!` 说明 | 选「经典 / 完全」预设 → 设 `[Pre-Verse]` 单或双 → 追加 `[Bridge]` → 下方是带锁的结构序列 |
| 03 | 完整歌词 | 左 `!` 说明、右「复制歌词 / 下载 .txt」 | 按结构实时拼出成品歌词，可切中文标题、可跳过空段 |

三栏是单向流水：01 决定文字、02 决定顺序与段数、03 只读渲染，改动任何一栏另外两栏立即跟着更新。

顶栏右侧只留「草稿自动保存」状态，「清空全部」在 01 面板头部右侧、与 `!` 同行；任何输入都会在 380ms 防抖后写入 localStorage。「清空全部」只清文字、不动段落结构，也不重置预设。

页面最底部是页脚 `© BJ_Xin白敬新 · 版权所有`（`.site-footer`，文字上下各 8px 内边距、约 28px 高，上方一条细线、等宽小字居中）。宽屏（≥1200px）时三栏高度按 `calc(100dvh - 132px)` 计算，已把页脚高度算进去，所以整页刚好一屏、不出现纵向滚动条。

---

## 3. 01 段落内容

### 3.1 卡片结构

```
04 ■ [Pre-Chorus] 预副歌 v1   ☐ v2 ☐ v3
   3 次 · 0 行 · 0 字                    清空
──────────────────────────────────────────
v1 清空   v2 清空   v3 清空
[ 第一段输入 ]  ⇄  [ 第二段输入 + 着色层 ]  ⇄  [ 第三段输入 + 着色层 ]
```

- 标题格式：序号 + 色点 + `[类型]` + 中文名 + 段序；中文名后的 v1 只有存在第二段的类型才显示（`[Intro]`、`[Interlude]`、`[Outro]` 不显示）。
- `[Intro]` 与 `[Interlude]` 一样只占位、不出卡片：01 里没有它们的输入框，序号从 `[Pre-Verse]` 或 `[Verse]` 起算。
- 统计行「N 次 · N 行 · N 字」＝该类型在结构里出现的次数 + 第一段的行数/字数。
- 「清空」按钮：单栏时清第一段；分栏时每列标签行右侧各有自己的清空。
- 所有输入文字、占位文字均为居中排版。

### 3.2 段落类型

| id | 标签 | 中文名 | 可填内容 | 可开第二段 | 可开第三段 |
| --- | --- | --- | --- | --- | --- |
| intro | `[Intro]` | 前奏 | ❌（无需填写） | ❌ | ❌ |
| preverse | `[Pre-Verse]` | 预主歌 | ✅ | ✅ | ❌ |
| verse | `[Verse]` | 主歌 | ✅ | ✅ | ❌ |
| prechorus | `[Pre-Chorus]` | 预副歌 | ✅ | ✅ | ✅ |
| chorus | `[Chorus]` | 副歌 | ✅ | ✅ | ✅ |
| interlude | `[Interlude]` | 间奏 | ❌（无需填写） | ❌ | ❌ |
| bridge | `[Bridge]` | 桥 | ✅ | ✅ | ✅ |
| outro | `[Outro]` | 尾奏/结尾 | ✅ | ❌ | ❌ |

### 3.3 第二段 / 第三段的开关规则

- v3 复选框**只在勾上 v2 之后出现**，v2 一关就隐藏。
- v2、v3 都亮着时点取消 v2：**不会被取消**，勾选保持，并弹出提示「请先关闭 v3」。要真正关掉 v2，先关 v3。
- 关闭第二/三段只是不参与输出，**已输入的内容仍保留在 state 里**，重新勾上就能看到；结构里没有该类型的第 2/3 处时，输入框旁会给出「先存着」的提示。
- 结构里出现第 2 处该类型时，第 2 处显示第二段内容；第 3 处（仅 prechorus / chorus / bridge）显示第三段内容。

### 3.4 逐字对照着色

以**第一段**为基准，逐行、逐字给第二/第三段的文字上色（着色层叠在输入框背后，输入框文字透明）：

| 情况 | 颜色 |
| --- | --- |
| 整行与第一段对应行完全相同 | 整行绿 `#79c98a` |
| 同一位置、同一个字 | 蓝 `#67a9d6` |
| 同一位置、不同的字 | 红 `#e2725f` |
| 第一段没有的多出来的字 | 黄 `#e8bf4f` |

### 3.5 拖高

多段文本框统一 104px 高，拖动右下角的 `.grip`（自绘）会同步拉高同一卡片内的所有文本框。

---

## 4. 02 段落结构

### 4.1 预设（顺序固定为 经典 → 完全）

| 预设 | 结构序列 | 段数 |
| --- | --- | --- |
| 经典 classic | `Intro, Pre-Verse, Verse, Chorus, Interlude, Verse, Chorus, Bridge, Chorus, Outro` | 10 |
| 完全 full | `Intro, Pre-Verse, Verse, Pre-Chorus, Chorus, Interlude, Verse, Pre-Chorus, Chorus, Bridge, Pre-Chorus, Chorus, Outro` | 13 |

- 两套预设第一段 `[Verse]` 前都带一段带锁的 `[Pre-Verse]`，即默认单；经典 10 段、完全 13 段。
- 经典没有 `[Pre-Chorus]`；完全在第二段主歌前后补了 `[Pre-Chorus]`，并多一个桥后副歌。

- 点预设会重建整段结构（未手动追加的部分全部重置）。
- 预设内的段落**不可删除、不可拖动、不可改位置**（列表右侧显示锁形图标）。
- 列表行显示：序号 + `[类型]` + 段序（如 `（2）`、`（3）`），不显示已填写的文字预览。

### 4.2 设置 [Pre-Verse]

卡片内标题「设置 [Pre-Verse]」，版式与「追加 [Bridge]」一致。两套预设逻辑完全一致：只有「单」「双」两个按钮，默认单（第一段 `[Verse]` 前那一段，预设自带、带锁）。当前档位高亮，说明收在卡片左侧 `!` 气泡里：默认单 `[Pre-Verse]`；选单将保留第一段 `[Verse]` 前的 `[Pre-Verse]`；选双则同时保留两段 `[Verse]` 前的 `[Pre-Verse]`。

- 「单」：只保留第一段 `[Verse]` 前的一段（经典 10 段、完全 13 段）。
- 「双」：第一、二段 `[Verse]` 前各一段（经典 11 段、完全 14 段）；若该 `[Verse]` 前紧贴着追加的 `[Bridge]`，`[Pre-Verse]` 插在桥之前。
- 重排按「第 n 个 `[Verse]` 前」算，预设自带的段带锁、不可删不可拖，追加的 `[Bridge]` 不受影响。
- 已在该档时再点只提示、不改结构；切预设会重置成该预设的默认档。
- 因为经典与完全的单档序列相同，所以另外记住当前预设 key，避免选过完全后被认成经典、丢掉「`[Verse]` 前」这个桥落点。

### 4.3 追加 [Bridge]

卡片内标题「追加 [Bridge]」居中，`!` 说明图标在该卡片最左侧、与标题垂直居中。

- **可用落点随预设变化**：经典只有「`[Chorus]` 前」，完全有「`[Verse]` 前」「`[Pre-Chorus]` 前」「`[Chorus]` 前」。未选预设时整块不可用。
- 「添加到第〔  〕」：留空＝全部位置；可填多个，用「、」「，」「,」空格等分隔均可（内部统一归一为 `、`）。填非法字符会提示。
- 添加时**跳过该落点已经存在 Bridge 的位置**（不会重复加）。
- 追加出来的 Bridge 段落**只能点 ✕ 删除，不能拖动**。
- 每个 Bridge 段落共享 01 面板里的「桥」内容，按版本规则取文（见下）。

### 4.4 Bridge 版本规则

| 场景 | 用第几版 |
| --- | --- |
| 预设自带的 Bridge | 第一版 |
| 追加的 Bridge（只出现在「`[Chorus]` 前」等单一落点） | 第二版 |
| 同时存在「`[Verse]` 前」和「`[Pre-Chorus]` 前」的桥 | `[Verse]` 前用第二版，`[Pre-Chorus]` 前用第三版 |

取文时自上而下回退：目标版本没填内容时依次退到较前一版，再退到第一段，保证结构里不会出现空桥。

---

## 5. 03 完整歌词

- 按结构实时渲染：每段一个标题 + 内容块，空段显示「（这一段还没有内容）」；`[Intro]` 显示「（前奏，无需填写）」、「[Interlude]」显示「（间奏，无需填写）」，两者都不接受输入。
- 标题格式受「段落标题带中文名」控制：`[Verse]` 或 `[Verse 主歌]`。
- 统计「N 段 · N 行 · N 字」显示在勾选项下方、稿纸上方，居中。
- 「复制歌词」：优先 `navigator.clipboard`，失败回退 `execCommand('copy')`，并 toast 提示结果。
- 「下载 .txt」：文件名 `歌词-YYYYMMDD.txt`，UTF-8 编码。

### 导出规则

- 勾选「导出跳过空段落」（默认开）时，内容为空的段落在导出文本里被跳过，**但 `[Intro]`、`[Interlude]`、`[Outro]` 始终保留**（它们本身就是器乐/留白段）。
- 歌词换行＝导出换行：输入框里怎么换行，导出就怎么换行；段落之间空一行。
- 全部为空时复制/下载会提示「还没有可复制/导出的内容」。

---

## 6. 状态与持久化

```js
state = {
  texts:    { intro, preverse, verse, prechorus, chorus, interlude, bridge, outro },   // 第一段
  sections: [ { uid, type, manual? } ],                                               // 段落结构序列
  presetKey: 'classic',                                                               // 当前预设：classic / full
  showCn:   false,                                                                    // 标题带中文名
  skipEmpty:true,                                                                     // 导出跳过空段落
  dualOn:   { preverse, verse, prechorus, chorus, bridge },                            // 第二段开关
  thirdOn:  { prechorus, chorus, bridge },                                             // 第三段开关
  altTexts: { preverse, verse, prechorus, chorus, bridge },                            // 第二段内容
  altTexts3:{ prechorus, chorus, bridge }                                              // 第三段内容
}
```

- 存储键：`lyric-section-merger:v4`；旧版本键 `v1/v2/v3` 会被读取并只迁移已填写的歌词文字，结构换成默认「经典」预设。
- 落盘内容：文字、各开关、`presetKey` 与 `sections`（`uid` / `type` / `manual`）。刷新后上次选的预设、单/双 `[Pre-Verse]`、追加的桥都原样恢复；没有任何存档时用「经典」。
- `manual` 标记用来区分「预设段」与「手动追加的 Bridge」——拖动、加锁、删不删都靠它判断。
- 关闭 / 刷新提醒：`beforeunload` 里判断「有内容且本次还没复制或下载过」才拦一次；只要导出过就不再打扰，之后又改了内容会重新生效。自定义文案 `请确认歌词已保存/复制` 只在部分浏览器可见，Chrome / Edge 显示的是浏览器自带提示。
- 段落总数上限 `MAX_SECTIONS = 24`。

---

## 7. 代码结构（js/lyric-section-merger.js）

整体是一个 IIFE（`(function(){ 'use strict'; ... })()`），按注释分区：

| 区块 | 主要内容 |
| --- | --- |
| 类型与常量 | `TYPES`（8 类段落定义：标签/中文名/配色/占位）、`PRESETS`（经典 10 段 / 完全 13 段）、`PRESET_BRIDGE_ROWS`、`DUAL_TYPES`、`THIRD_TYPES`、`STORE_KEY`、`MAX_SECTIONS` |
| 存储 | `defaultState()`、`readStore()`、`loadState()`、`scheduleSave()`、`isObject()`、`mergeStrings()`、`mergeFlags()` |
| 取值工具 | `textOf / altOf / alt3Of`、`ensureAlt / ensureAlt3`、`trimmedStr`、`countLines`、`isDualOn / isThirdOn`、`nthOf(idx,type)`、`textAtSection(idx)`（核心：某段最终显示什么） |
| 版本判定 | `bridgeThirdReady()`、`bridgeVersionOf(kind)`、`secondSlotReady()`、`thirdSlotReady()` |
| 01 渲染 | `buildCards()`、`fillCardBody()`、`addGrip()`、`paintLine()/paintAlt()/paintAlt3()`、`updateMeta()` |
| 02 渲染与交互 | `bindPresets()`、`detectPresetKeyOf()/detectPresetKey()`、`currentPresetKey()`、`setPreverseMode()/applyPreverse()`、`syncPvChecks()`、`addBridge()`、`parseNth()`、`syncBridgeChecks()`、`renderStructure()`、拖拽事件组、`seqLabelOf()`、`normalizeSections()` |
| 03 渲染与导出 | `renderLyric()`、`titleFor(t)`、`buildLyrics()`、`copyText()/legacyCopy()`、下载与重置按钮 |
| 事件绑定 | `on(el,ev,fn)` / `onEnter(el,fn)` 安全绑定（元素缺失不打断脚本）；输入走 `elContent` 的 `input`/`change` 委托，结构列表走 `elList` 的拖拽委托 |
| 说明浮层 | `tip-pop` 气泡：`.tip-i` 圆形 `!`，悬停或键盘聚焦时显示 `data-tip` 文案（浮层挂 body，不受面板 overflow 裁切）；`[Pre-Verse]` 的气泡文案由 JS 统一写入 |

---

## 8. 维护约定

1. **改内容必升版本**：`index.html` 内 `?v=NN` 两个都加 1。
2. **改前备份，只留一版**：把改动前的 `index.html`、`css`、`js` 整套复制进 `_backup\`，命名 `index-vNN.html`、`lyric-section-merger-vNN.css/.js`（NN＝当前版本号）；写完后删掉更早的备份，`_backup\` 始终只保留上一个版本的一套。
3. **写文件用 UTF-8 无 BOM**，Windows 下用 PowerShell 的 `[IO.File]::ReadAllText / WriteAllText` + `UTF8Encoding($false)`，避免中文被编码破坏。
4. **每次改完跑一遍检查**：
   - 语法：`node --check js\lyric-section-merger.js`
   - 冗余：扫描未使用的 CSS 类、JS 死函数、只声明一次的变量、HTML 缺失的 id
   - 浏览器实测：用 `file:///` 打开本目录下的 `index.html`，Ctrl+Shift+R 强制刷新
5. **文案风格**：说明文字精简、按「；」断句、全部居中；不使用 emoji，图标一律用内联 SVG 或 CSS。
6. **命名**：主文件 `index.html`，样式 `css/lyric-section-merger.css`，脚本 `js/lyric-section-merger.js`，三处引用保持一致。

---

## 9. 已知限制

- 纯前端 + `localStorage`，清浏览器数据会丢草稿；没有导入/导出草稿 JSON 的入口。
- 预览与导出共用同一套「跳过空段」规则，但预览默认全量显示（预览不隐藏空段，只在导出时跳过）。
- 结构上限 24 段；追加 Bridge 不支持自定义落点，只能选预设开放的那几个位置。
- 不支持多首歌词并行编辑，刷新即恢复单一草稿。
- 窄屏：520px 以下顶栏会自动换成两行（状态单独一行，01 面板头部的「清空全部」仍在右侧），500px 宽实测完整；再窄到 430px 左右时右侧元素会贴边被裁，建议窗口保持在 500px 以上使用。
