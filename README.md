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
│   └── lyric-section-merger.css  全部样式（深色录音室风 + 稿纸质感，按 1–9 分区：变量与基础 / 通用组件 / 顶栏 / 工作区 / 01 / 02 / 03 / 页脚弹窗 / 响应式）
├── js/
│   └── lyric-section-merger.js   全部逻辑（状态、渲染、拖拽、对比着色、导出）
├── README.md                     本文件
├── LICENSE                       开源许可
├── .gitattributes                仓库内统一 LF 换行
└── _backup/                      上一个版本的备份（只保留一套），不参与运行
```

> `index.html` 里两个资源都带 `?v=NN`。**每次改动 css/js/html 后必须把 NN 加 1**，否则 Edge 会吃缓存，看到的还是旧页面。

---

## 2. 界面与三栏职责

| 面板 | 标题 | 头部 | 作用 |
| --- | --- | --- | --- |
| 01 | 段落内容 | 左 `!` 说明、右「清空全部」 | 每个可填写段落一张卡片（`[Pre-Verse]`→`[Outro]`），填第一段，按需开第二、三段做逐字对照 |
| 02 | 段落结构 | 左 `!` 说明 | 选「经典 / 完全」预设 → 设 `[Pre-Verse]` 单或双 → 追加 `[Bridge]` → 下方是带锁的结构序列 |
| 03 | 完整歌词 | 左「反向导入」、右「复制歌词 / 下载 .txt」 | 按结构实时拼出成品歌词，可切中文标题、跳过空段、分开关「作品名称」「作者信息」；也能把整首歌词反向拆回 01 / 02 |

三栏是单向流水：01 决定文字、02 决定顺序与段数、03 只读渲染，改动任何一栏另外两栏立即跟着更新。

顶栏右侧是「↶ 撤销 / ↷ 重做」两个按钮加「草稿自动保存」状态，「清空全部」在 01 面板头部右侧、与 `!` 同行；任何输入都会在 380ms 防抖后写入 localStorage。「清空全部」只清文字、不动段落结构，也不重置预设。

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
- 列表行显示：序号 + `[类型]` + 版本标记（如 `v2`、`v3`），不显示已填写的文字预览。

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
- 统计「N 段 · N 行 · N 字」显示在勾选项下方、稿纸上方，居中；「反向导入」按钮在 03 面板头部最左侧。
- 「作品名称 / 作者名」：常驻在统计行与稿纸之间的两个内联输入框（内容默认居中），不用勾选、不再走弹窗。作者框留空时按默认名 `BJ_Xin白敬新` 输出，占位提示「默认作者为BJ_Xin白敬新」；作品名留空则不输出作品名行，填了就带书名号渲染成 `《作品名》`。两行都排在稿纸最上方，作品名在作者行之上。
- 「复制歌词」：优先 `navigator.clipboard`，失败回退 `execCommand('copy')`，并 toast 提示结果。
- 「下载 .txt」：文件名 `歌词-YYYYMMDD.txt`，UTF-8 编码。

### 5.1 反向导入（03 → 01 / 02）

把整首歌词粘进弹窗，按段落标签拆回 01 的各段内容与 02 的结构，用于改别人的成品或续写自己的旧稿。

- **认标签**：独占一行的 `[标签]` 或 `【标签】`；英文 `Intro / Pre-Verse / Verse / Pre-Chorus / Chorus / Interlude / Bridge / Outro` 与中文 `前奏 / 预主歌 / 主歌 / 预副歌 / 副歌 / 间奏 / 桥 / 尾奏` 都认，大小写与多余空格不敏感；`[Verse 1]`、`[Chorus 副歌]` 这类带后缀的也能认出来。
- **拆结构**：按导入顺序重建，前奏、间奏、尾奏保持锁定；其余段落可移序、可删；桥按它后面跟的段落定位（`[Verse]` 前 / `[Pre-Chorus]` 前 / `[Chorus]` 前），再加桥时这些落点照常可用。
- **落版本**：同类第 1 次进 v1、第 2 次进 v2、第 3 次进 v3，并按出现次数自动打开对应开关；桥只有一段时回到第一版。
- **边界**：同类最多存 3 版（`verse` / `preverse` 只到 v2），超出部分文字不导入并在提示里说明；超过 24 段的截断；认不出的标签连同其下文字一起跳过；第一个标签之前的文字忽略。
- 导入会覆盖同类型的现有内容，未出现在导入里的类型保持原样；整次导入算一步，可以撤销。

---

## 5.2 撤销 / 重做

- 顶栏「↶ 撤销」「↷ 重做」，快捷键 `Ctrl+Z` / `Ctrl+Shift+Z`（或 `Ctrl+Y`）；弹窗打开时不接管快捷键，交给输入框自己。
- 一步 = 一次结构变化，或一段连续输入（停手 420ms 后落一笔）；文字、v2/v3 开关、预设、整段结构都在快照里，视图开关（中文标题、跳过空段）不参与。
- 最多保留 60 步；撤销后继续编辑会丢掉后面的重做分支。历史只在本次打开期间有效，刷新后从当前草稿重新开始。

### 导出规则

03 面板左侧的 `!` 气泡即「导出规则」清单，标题 + 三条规则：

- **段落标题带中文名**：勾选（默认关）后，每个段落标签后补上中文名，如 `[Verse] 主歌`。
- **跳过空段落**：勾选（默认开）时，内容为空的段落在导出文本里被跳过，**但 `[Intro]`、`[Interlude]`、`[Outro]` 始终保留**（它们本身就是器乐/留白段）。
- **作品名**：勾选（默认开）后，稿纸顶部与复制/导出文本最前面带上 `《作品名》`（留空则不输出这一行）；取消勾选时作品名输入框隐藏，稿纸与导出都不带。
- **作者名**：勾选（默认开）后带上 `词Lyrics by：作者名`（作者留空＝`BJ_Xin白敬新`）；取消勾选时作者输入框隐藏，稿纸与导出都不带。两个都取消时整行输入区收起，导出开头不留空行。
- 歌词换行＝导出换行：输入框里怎么换行，导出就怎么换行；段落之间空一行。
- 作品信息之间也空一行：`《作品名》` ⟶ 空行 ⟶ `词Lyrics by：作者名` ⟶ 空行 ⟶ 第一段；稿纸上同样的间距。
- 全部为空时复制/下载会提示「还没有可复制/导出的内容」。

---

## 6. 状态与持久化

```js
state = {
  texts:    { intro, preverse, verse, prechorus, chorus, interlude, bridge, outro },   // 第一段
  sections: [ { uid, type, manual? } ],                                               // 段落结构序列
  presetKey: 'classic',                                                               // 当前预设：classic / full；反向导入的结构为 null
  showCn:   false,                                                                    // 标题带中文名
  skipEmpty:true,                                                                     // 跳过空段落
  workOn:   true,                                                                     // 作品名称开关：关＝输入框隐藏、稿纸与导出都不带
  authorOn: true,                                                                    // 作者信息开关：关＝同上，两个都关则整行收起
  authorName:'',                                                                     // 作者名，空＝用默认 BJ_Xin白敬新
  workName: '',                                                                      // 作品名，空＝不输出；非空渲染为 《作品名》
  dualOn:   { preverse, verse, prechorus, chorus, bridge },                            // 第二段开关
  thirdOn:  { prechorus, chorus, bridge },                                             // 第三段开关
  altTexts: { preverse, verse, prechorus, chorus, bridge },                            // 第二段内容
  altTexts3:{ prechorus, chorus, bridge }                                              // 第三段内容
}
```

- 存储键：`lyric-section-merger:v4`；旧版本键 `v1/v2/v3` 会被读取并只迁移已填写的歌词文字，结构换成默认「经典」预设。
- 落盘内容：文字、各开关、`presetKey`、`authorName`/`workName` 与 `sections`（`uid` / `type` / `manual`）。刷新后上次选的预设、单/双 `[Pre-Verse]`、追加的桥、作者信息都原样恢复；没有任何存档时用「经典」。撤销历史不落盘，刷新即清空。
- 反向导入出来的自定义结构 `presetKey` 为 `null`，不会被硬套成「经典」而限制追加桥的落点。
- `manual` 标记用来区分「预设段」与「手动追加的 Bridge」——拖动、加锁、删不删都靠它判断。
- 关闭 / 刷新提醒：`beforeunload` 里判断「有内容且本次还没复制或下载过」才拦一次；只要导出过就不再打扰，之后又改了内容会重新生效。自定义文案 `请确认歌词已保存/复制` 只在部分浏览器可见，Chrome / Edge 显示的是浏览器自带提示。
- 段落总数上限 `MAX_SECTIONS = 24`。

---

## 7. 代码结构（js/lyric-section-merger.js）

整体是一个 IIFE（`(function(){ 'use strict'; ... })()`），文件顶部有目录注释，正文按 12 个区块自上而下排列（类型定义 → DOM → 状态 → 工具 → 01 → 02（含 Pre-Verse / Bridge 定位）→ 03 → 复制下载 → 撤销重做 → 反向导入 → 作者作品名 → 初始化），区块标题统一写成 `/* ===== 名称 ===== */`：

下表按职责归类函数。

| 区块 | 主要内容 |
| --- | --- |
| 类型与常量 | `TYPES`（8 类段落定义：标签/中文名/配色/占位）、`PRESETS`（经典 10 段 / 完全 13 段）、`PRESET_BRIDGE_ROWS`、`DUAL_TYPES`、`THIRD_TYPES`、`STORE_KEY`、`MAX_SECTIONS` |
| 存储 | `defaultState()`、`readStore()`、`loadState()`、`scheduleSave()`、`isObject()`、`mergeStrings()`、`mergeFlags()` |
| 取值工具 | `textOf / altOf / alt3Of`、`ensureAlt / ensureAlt3`、`trimmedStr`、`countLines`、`isDualOn / isThirdOn`、`nthOf(idx,type)`、`textAtSection(idx)`（核心：某段最终显示什么） |
| 版本判定 | `bridgeThirdReady()`、`bridgeVersionOf(kind)`、`secondSlotReady()`、`thirdSlotReady()` |
| 01 渲染 | `buildCards()`、`fillCardBody()`、`addGrip()`、`paintLine()/paintAlt()/paintAlt3()`、`updateMeta()` |
| 02 渲染与交互 | `bindPresets()`、`detectPresetKeyOf()/detectPresetKey()`、`currentPresetKey()`、`setPreverseMode()/applyPreverse()`、`syncPvChecks()`、`addBridge()`、`parseNth()`、`syncBridgeChecks()`、`renderStructure()`、拖拽事件组、`seqLabelOf()`、`normalizeSections()` |
| 03 渲染与导出 | `renderLyric()`、`titleFor(t)`、`authorLine()`/`workLine()`/`metaLines()`（作者与作品名行）、`buildLyrics()`、`copyText()/legacyCopy()`、下载与重置按钮 |
| 作者信息 | `bindMetaInput()`（内联输入即时同步）、`syncMetaInputs()`（回填输入框）、`authorLine()`/`workLine()`/`metaLines()`（输出两行） |
| 撤销 / 重做 | `snap()`、`historyReset()`、`pushHistory()`、`rememberSoon()`、`flushHistory()`、`applySnap()`、`undo()/redo()`、`syncHistoryUI()`（存 60 步快照，连续输入合并成一步） |
| 反向导入 | `TAG_RULES` 标签别名表、`typeOfTag()`、`splitLyrics()`、`importLyrics()`、`openImport()/closeImport()`（拆结构 → 按同类第几次出现落到 v1/v2/v3 → 重绘三栏） |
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
5. **文案风格**：说明文字精简、按「；」断句；不使用 emoji，图标一律用内联 SVG 或 CSS。
6. **居中铁律**：页面上所有文字内容一律居中——面板标题、卡片标题、统计、说明气泡（含标题与条目）、输入框内文字、弹窗标题/提示/输入区/提示语/按钮组、页脚；新增任何文字块默认居中，只有顶栏品牌区与面板头部的左右操作按钮属于结构位，保持左右分列。
6. **命名**：主文件 `index.html`，样式 `css/lyric-section-merger.css`，脚本 `js/lyric-section-merger.js`，三处引用保持一致。
7. **不让样式写在标签上**：HTML 里不写 `style="..."`，颜色/间距一律进 CSS 类（例如工具条里的 `[Pre-Verse]`、`[Bridge]` 用 `.st-tag-pv` / `.st-tag-br`）。

---

## 9. 已知限制

- 纯前端 + `localStorage`，清浏览器数据会丢草稿；没有导入/导出草稿 JSON 的入口（只有歌词的反向导入）。
- 反向导入受「每类最多 3 版」限制：同类第 4 段起的内容不会被导入，提示里会说明跳过了几段。
- 撤销历史只在本次打开期间有效，刷新后从当前草稿重新开始。
- 预览与导出共用同一套「跳过空段」规则，但预览默认全量显示（预览不隐藏空段，只在导出时跳过）。
- 结构上限 24 段；追加 Bridge 不支持自定义落点，只能选预设开放的那几个位置。
- 不支持多首歌词并行编辑，刷新即恢复单一草稿。
- 窄屏：520px 以下顶栏会自动换成两行（状态单独一行，01 面板头部的「清空全部」仍在右侧），500px 宽实测完整；再窄到 430px 左右时右侧元素会贴边被裁，建议窗口保持在 500px 以上使用。
