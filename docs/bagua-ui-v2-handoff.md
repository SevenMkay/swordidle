# SwordIdle（一剑问道）UI/UX V2 重构整合与项目交接文档

> **用途**：用于在正式的 `J:\swordidle` 项目（Antigravity 新对话）中无缝承接上一阶段的 **「修行 / 太极八卦剑盘 V2 纯代码重构」** 上下文、设计规范、已改代码清单与待办事项。
> **关联历史对话**：`conversation://516dedfb-9265-4c23-a5a3-406821c29473`（当前项目基础文档仍见根目录 `HANDOFF.md`）

---

## 1. 仓库与当前 Git 状态（重要）
- **项目根目录**：`J:\swordidle`（完全独立，不涉及其他游戏目录）
- **当前 `HEAD`**：`d25f3b6`（`fix(sw81): unify craft quality selector labels to 凡品/良品/珍品/宝品/仙品 matching item catalog`）
- **当前工作区状态**：
  - `frontend/web-world.js`、`frontend/sword-idle.js`、`frontend/sword-idle.css` 中的 V2 八卦重构代码已随近期 `sw77`–`sw81` 提交进入 `HEAD`。
  - **`frontend/web-world.css` 仍有未提交的工作区改动**（`+498 / -95` 行，包含 V2 八卦心流条、底栏抽屉、六剑碑槽位、单行剑诀表等样式），在正式 `swordidle` 项目中应先检查并提交。

---

## 2. 本轮确立的 UI/UX 核心设计原则（后续改界面请继续遵守）
1. **先 Flow 生图重构，再 100% 纯代码（SVG + CSS + HTML）落地**
   - 复杂面板改造先用本地 `flow-mcp`（运行于 `127.0.0.1:8787`）生成高概念重构图以确定空间结构、比例与秩序；
   - **严禁直接把生成的位图贴进游戏 UI**，必须参考视觉结构后手写纯矢量 SVG + CSS 实现。
2. **卦位与空间秩序重构**
   - 打破平铺直叙的同心圆，强化仪轨感与方位逻辑（如十二棱青铜角钉框、8 道 `45°` 八卦宫位辐射线、阴阳两分天地、三爻真卦纹）。
3. **大幅删减解释性文案（反冗杂）**
   - 去掉堆叠胶囊、重复前缀与常驻长段说明；改用单一精炼摘要行 + 双行紧凑操作底栏，把背景判词/长说明收纳进可按需展开的折叠抽屉（`详情 ▾ / 收起 ▴`）。
4. **人体工学与心流引导**
   - 给复杂系统提供清晰的步骤流（Step-by-step Flow）和单屏零滚动的舒适视距，并保持 **桌面端（`web.html`）与移动端（`index.html`）双端一致**。

---

## 3. 已完成的「修行 & 太极八卦剑盘 V2」改造清单

### 改动核心内容
- **纯 SVG 十二棱青铜太极八卦盘**（对应 `server/xx_catalog.py` 中 `BAGUA_NODES` 0~4 环共 27 节点）：
  - 中心太极双鱼；一环两仪改用包络月牙弧；二环四象改用八角玄牌；三环八卦与四环十二重卦使用 `GUA_YAO` + `renderYaoBars()` 绘制真三爻卦纹，精准落在 `45°` 八卦宫位扇区。
- **四步交互心流导航**：`① 定两仪 → ② 择四象 → ③ 悟八脉 → ④ 衍重卦`（`[data-bagua-step="1..4"]`），点击自动跳转到该环可点亮/已参悟节点并高亮。
- **极简底栏与可折叠详情抽屉**：新增状态 `state.baguaDetailOpen` 与 `[data-bagua-detail-toggle]` 交互；默认隐藏长判词与剑魂附注，保留核心状态、收益短签与点亮 CTA。
- **飞剑剑诀栏（解锁两仪后展示）**：写入 **6 枚竖向剑碑槽位（`.xx-spell-slots.is-six-tablets`）+ 单行高密度法诀行（`.xx-spell-row.is-one-line`）**。
- **境界破境 Tab 1**：精简缺丹提示与每日服丹限次条。

### 涉及文件
- 桌面端：`frontend/web-world.js`、`frontend/web-world.css`
- 移动端：`frontend/sword-idle.js`、`frontend/sword-idle.css`
- 后端数据目录参考：`server/xx_catalog.py`（`BAGUA_NODES`）

### 概念图与实机截图位置（供查阅参考）
- Flow V2 概念图：`C:\Users\Administrator\flow-mcp-out\SwordIdle-Bagua-Redesign-V2\scene-01.jpeg`、`scene-02.jpeg`
- 对话产物副本（含桌面/移动实机截图）：`C:\Users\Administrator\.gemini\antigravity\brain\516dedfb-9265-4c23-a5a3-406821c29473\swordidle_v2_preview\`
- 详细对比报告：`C:\Users\Administrator\.gemini\antigravity\brain\516dedfb-9265-4c23-a5a3-406821c29473\swordidle_bagua_v2_redesign.md`

---

## 4. 已验证状态 & 遗留待办

### 已通过的验证
- `node --check`：桌面端 `frontend/web-world.js` 与移动端 `frontend/sword-idle.js` 均语法无误。
- Headless Edge Playwright（临时服务 `PORT=8769 python server/app.py`）：
  - `desktopErrors: []`、`mobileErrors: []`；
  - 桌面端 `web.html`（`1440×960`）：`27` 个八卦节点完整渲染，抽屉首屏 `886×886px` 零滚动；点击 `[data-bagua-step="3"]` 选中 `gua_qian`，点击 `[data-bagua-detail-toggle]` 展开详情；本命锻剑分页渲染正常；
  - 移动端 `index.html`（`390×844`）：`scrollWidth === clientWidth === 390` 无横向溢出，点击 `[data-bagua-step="2"]` 选中 `太阳 · 破穹剑`。

### 建议在正式 `swordidle` 项目中紧接着做的事
1. **检查并提交 `frontend/web-world.css`**：当前该文件在工作区有未提交修改（V2 CSS），确认无冲突后与本次文档一并 `git commit`。
2. **实机验证「已定两仪」后的剑诀栏**：上一轮测试使用的本地存档尚处于 `未定两仪`（`se.chosen` 为空），建议在开启两仪流派的存档下实机核对 `.xx-spell-slots.is-six-tablets` 与 `.xx-spell-row.is-one-line` 样式。
3. **继续推广 V2 纯矢量极简范式**：按「先 Flow 生图重构 → 纯 SVG+CSS 实现 → Playwright 双端验收」流程继续优化其他高频界面（如剑匣、炼丹/铸造、洞府或历练）。
