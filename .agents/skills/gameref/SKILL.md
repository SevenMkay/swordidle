---
name: gameref
description: >-
  Game Design Reference (GameRef) framework for analyzing and optimizing RPG,
  Xianxia, and Idle/Incremental games across core loops, progression curves,
  economy sinks/faucets, combat feel, build diversity, social retention, and
  benchmarking against genre leaders. Activate when auditing game balance,
  retention, progression pacing, or gameplay depth.
---

# GameRef — Game Design Reference & Balance Analysis Skill

Use this skill to evaluate game mechanics systematically against proven genre benchmarks (Xianxia idle RPGs, ARPG loot loops, and long-term MMO retention design) and produce concrete, math-backed optimization recommendations.

## Analysis Dimensions

1. **Core Loop & Session Rhythm (核心循环与心流)**
   - Audit 30-second micro-loop (combat/gather feedback), 10-minute session loop (upgrade/craft/dungeon), and 7-day macro-loop (realm breakthroughs, sect/social goals, endgame chase).
   - Identify dead zones, chore fatigue ("打卡感"), and friction points where players stall without clear next goals.
2. **Progression & Pacing Curves (成长曲线与数值节奏)**
   - Inspect realm EXP requirements (`realm_stage`, `sub_layer`), pill EXP yields, monster HP/ATK scaling, and offline earnings vs active play.
   - Flag sudden cliffs (impossible bottlenecks) or runaway inflation (content trivialized in hours).
3. **Economy Faucets & Sinks (经济产出与消耗闭环)**
   - Map every currency (`灵金`, `仙玉`, `宗门贡献`) and material tier (`T1–T5`, rare boss cores, talismans).
   - Check for dead/hoarded currencies, infinite arbitrage loops, or unusable obsolete low-tier mats.
4. **Combat Feel & Build Diversity (战斗打击感与构筑深度)**
   - Audit class/elemental identity (先天八卦 55 点, 剑格内丹王丹特效, 镇宗主修功法, 装备品阶×品质词条).
   - Verify whether defensive/support/burst/craft builds all have meaningful scenarios (多轮妖王, 无尽爬塔机制层, 协作秘境).
5. **Social, Prestige & Long-Term Chase (社交、成就与长线追求)**
   - Review Sect governance/identity, leaderboards (`境界/战力/神兵/百艺/宗门`), unique Heavenly-grade named items (`天地级`), and co-op incentives.

## Output Standard
- Always cite **exact code paths and real numeric constants** from the repository (`server/xx_engine.py`, `server/xx_catalog.py`, `server/tower_engine.py`, `server/sect_rank.py`, `server/divine_craft.py`, `server/app.py`) — never give generic textbook advice without grounding it in actual game numbers.
- Reference [xianxia-idle-benchmarks.md](./references/xianxia-idle-benchmarks.md) when scoring and prioritizing P0/P1/P2 design optimizations.
