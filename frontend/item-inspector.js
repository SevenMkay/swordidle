(function (root) {
  'use strict';

  const state = {
    world: null,
    tipEl: null,
    modalEl: null,
    activeCard: null,
  };

  function esc(s) {
    return String(s ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function syncWorld(w) {
    if (w && typeof w === 'object') {
      state.world = w;
    }
  }

  function getWorld() {
    return state.world || {};
  }

  function getXx() {
    return state.world?.xx || {};
  }

  function findRecipeFromCard(el) {
    const xx = getXx();
    const recipes = Array.isArray(xx.craft_recipes) ? xx.craft_recipes : [];
    const directRid = el.dataset?.inspectRecipe || el.dataset?.xxRecipeId || el.dataset?.furnaceRec || '';
    if (directRid) {
      const r = recipes.find((x) => String(x.id) === String(directRid));
      if (r) return r;
    }
    const btn = el.querySelector('[data-xx-craft],[data-xx-soul-craft],[data-xx-recipe-id],[data-inspect-recipe]');
    const rid = btn?.dataset?.xxCraft || btn?.dataset?.xxSoulCraft || btn?.dataset?.xxRecipeId || btn?.dataset?.inspectRecipe || '';
    if (rid) {
      const r = recipes.find((x) => String(x.id) === String(rid));
      if (r) return r;
    }
    const titleTxt = el.querySelector('.df-item-title, .v2-craft-title, strong')?.textContent?.trim() || '';
    if (titleTxt) {
      return recipes.find((x) => String(x.name) === titleTxt) || null;
    }
    return null;
  }

  function findGatherFromCard(el) {
    const xx = getXx();
    const nodes = Array.isArray(xx.gather_nodes) ? xx.gather_nodes : [];
    const btn = el.querySelector('[data-xx-gather],[data-xx-soul-gather]');
    const nid = btn?.dataset?.xxGather || btn?.dataset?.xxSoulGather || '';
    if (nid) {
      const n = nodes.find((x) => String(x.id) === String(nid));
      if (n) return n;
    }
    const titleTxt = el.querySelector('.v2-craft-title, strong')?.textContent?.trim() || '';
    if (titleTxt) {
      return nodes.find((x) => String(x.name) === titleTxt || String(x.item_name) === titleTxt) || null;
    }
    return null;
  }

  function findStorageItemFromRow(el) {
    const xx = getXx();
    const allItems = [
      ...(Array.isArray(xx.inventory?.items) ? xx.inventory.items : []),
      ...(Array.isArray(xx.warehouse?.items) ? xx.warehouse.items : []),
    ];
    let iid = el.dataset?.inspectItem || '';
    let qual = el.dataset?.inspectQual || '';
    if (!iid) {
      const actBtn = el.querySelector('[data-xx-item],[data-xx-bag-use],[data-xx-bag-sell],[data-xx-deposit],[data-xx-withdraw],[data-xx-bag-withdraw]');
      iid = actBtn?.dataset?.xxItem || actBtn?.dataset?.xxWithdraw || '';
      qual = actBtn?.dataset?.xxQual || '';
      if (!iid && actBtn?.dataset?.xxBagSell && actBtn.dataset.xxBagSell.includes('|')) {
        const parts = actBtn.dataset.xxBagSell.split('|');
        iid = parts[1] || '';
        qual = parts[2] || '';
      }
      if (!iid && actBtn?.dataset?.xxBagUse && actBtn.dataset.xxBagUse.includes('|')) {
        const parts = actBtn.dataset.xxBagUse.split('|');
        iid = parts[0] || '';
        qual = parts[1] || '';
      }
      if (!iid && actBtn?.dataset?.xxBagWithdraw && actBtn.dataset.xxBagWithdraw.includes('|')) {
        const parts = actBtn.dataset.xxBagWithdraw.split('|');
        iid = parts[0] || '';
        qual = parts[1] || '';
      }
    }
    if (iid) {
      const exact = allItems.find((it) => String(it.item_id) === String(iid) && (!qual || String(it.quality) === String(qual)));
      if (exact) return exact;
      const byId = allItems.find((it) => String(it.item_id) === String(iid));
      if (byId) return byId;
    }
    const nameTxt = (el.querySelector('.xx-market-name, strong')?.textContent || '').replace(/^🔒\s*/, '').trim();
    if (nameTxt) {
      return allItems.find((it) => String(it.name) === nameTxt) || null;
    }
    return null;
  }

  function findMarketGoodFromRow(el) {
    const xx = getXx();
    const goods = Array.isArray(xx.market_goods) ? xx.market_goods : [];
    const btn = el.querySelector('[data-xx-market-buy]');
    const gid = btn?.dataset?.xxMarketBuy || '';
    if (gid) {
      return goods.find((g) => String(g.id) === String(gid)) || null;
    }
    return null;
  }

  function findMallItemFromCard(el) {
    const xx = getXx();
    const items = Array.isArray(xx.mall?.items) ? xx.mall.items : [];
    const btn = el.querySelector('[data-xx-mall-buy]');
    const mid = btn?.dataset?.xxMallBuy || '';
    if (mid) {
      return items.find((m) => String(m.id) === String(mid)) || null;
    }
    const rBtn = el.querySelector('[data-xx-recharge-sim]');
    const pid = rBtn?.dataset?.xxRechargeSim || '';
    if (pid) {
      const packs = Array.isArray(xx.mall?.recharge_packs) ? xx.mall.recharge_packs : [];
      const pk = packs.find((p) => String(p.id) === String(pid));
      if (pk) {
        return {
          _isPack: true,
          name: `${pk.xianyu} 仙玉`,
          tag: pk.first_double ? '首充双倍' : `¥${pk.rmb}`,
          desc: `直充到账 ${pk.xianyu} 仙玉${pk.first_double && pk.bonus_xianyu ? `（首充额外再赠 ${pk.bonus_xianyu} 仙玉）` : ''}，可在仙玉阁兑换月卡与各类稀缺珍宝。`,
          costText: `¥${pk.rmb}`,
        };
      }
    }
    return null;
  }

  function resolveMaterialSource(itemId, itemName) {
    const xx = getXx();
    const id = String(itemId || '');
    const sources = [];
    const skMap = { herb: '采药', wood: '伐木', mine: '采矿', fish: '垂钓', treasure: '寻宝' };
    const stMap = { smelt: '锻器·熔炼', forge: '洞府·锻器', alchemy: '洞府·炼丹', cook: '洞府·灵膳', talisman: '洞府·炼金' };

    const gNodes = Array.isArray(xx.gather_nodes) ? xx.gather_nodes : [];
    const mainNodes = gNodes.filter((n) => String(n.item_id) === id);
    mainNodes.forEach((gNode) => {
      const lvTag = Number(gNode.req_lv || 0) > 1 ? ` Lv.${gNode.req_lv}` : '';
      sources.push(`洞府·${skMap[gNode.skill] || '采集'}${lvTag}（${gNode.name || gNode.item_name}主产）`);
    });
    const bonusNodes = gNodes.filter((n) => String(n.bonus_item_id || '') === id);
    if (bonusNodes.length) {
      const sampleNames = bonusNodes.slice(0, 3).map((n) => n.name || n.item_name).filter(Boolean).join('/');
      const pct = Math.round(Number(bonusNodes[0].bonus_chance || 0) * 100);
      const pctStr = pct > 0 ? ` ${pct}%` : '';
      sources.push(`采矿/采集伴生（${sampleNames}${bonusNodes.length > 3 ? '等' : ''}${pctStr}）`);
    }

    const cRecs = (Array.isArray(xx.craft_recipes) ? xx.craft_recipes : []).filter((r) => String(r.output_id) === id);
    cRecs.slice(0, 2).forEach((cRec) => {
      const subMats = Array.isArray(cRec.ingredients) && cRec.ingredients.length
        ? `：${cRec.ingredients.map((m) => m.name).join('+')}`
        : '';
      sources.push(`${stMap[cRec.station] || '洞府炼制'}（${cRec.name}${subMats}）`);
    });

    const combatFallback = {
      beast_bone: '野外斩妖（墨溪渔村妖兽）/ 妖王掉落',
      beast_hide: '野外斩妖（墨溪渔村妖兽）/ 妖王掉落',
      beast_meat: '野外斩妖（墨溪渔村妖兽）',
      hard_bone: '野外斩妖（炼气/筑基区妖兽）/ 妖王掉落',
      hard_hide: '野外斩妖（炼气/筑基区妖兽）/ 妖王掉落',
      hard_meat: '野外斩妖（炼气/筑基区妖兽）',
      spirit_bone: '野外斩妖（筑基/金丹高阶区）/ 剑冢妖王',
      spirit_hide: '野外斩妖（筑基/金丹高阶区）/ 剑冢妖王',
      spirit_meat: '野外斩妖（筑基/金丹高阶区）',
      jade_shard: '野外斩妖 / 洞府·寻宝 / 剑冢妖王',
      cinnabar: '洞府·采矿 / 洞府·寻宝 / 野外斩妖',
      ess_metal: '野外斩妖 / 洞府·寻宝 / 五行灵脉',
      ess_wood: '野外斩妖 / 洞府·寻宝 / 五行灵脉',
      ess_water: '野外斩妖 / 洞府·寻宝 / 五行灵脉',
      ess_fire: '野外斩妖 / 洞府·寻宝 / 五行灵脉',
      ess_earth: '野外斩妖 / 洞府·寻宝 / 五行灵脉',
    };
    if (!sources.length && combatFallback[id]) {
      sources.push(combatFallback[id]);
    } else if ((id.endsWith('_ore') || id.endsWith('_ingot')) && sources.length) {
      sources.push('野外斩妖/妖王掉落');
    }

    const inMarket = (Array.isArray(xx.market_goods) ? xx.market_goods : []).some((g) => String(g.item_id) === id);
    if (inMarket) {
      sources.push('青云交易行购入');
    }

    return sources.length ? sources.join(' · ') : `洞府采集 / 野外斩妖 / 交易行获取「${itemName || id}」`;
  }

  function resolveMaterialUses(itemId) {
    const xx = getXx();
    const id = String(itemId || '');
    if (!id) return [];
    const stMap = { smelt: '熔炼', forge: '锻器', alchemy: '炼丹', cook: '灵膳', talisman: '炼金' };
    const recipes = Array.isArray(xx.craft_recipes) ? xx.craft_recipes : [];
    const matched = [];
    for (const r of recipes) {
      const ings = Array.isArray(r.ingredients) ? r.ingredients : [];
      if (ings.some((m) => String(m.item_id || '') === id)) {
        const stLbl = stMap[r.station] || '炼制';
        matched.push(`${stLbl}·${r.name}`);
      }
    }
    const workshops = xx.workshops && typeof xx.workshops === 'object' ? Object.values(xx.workshops) : [];
    for (const ws of workshops) {
      const nextMats = Array.isArray(ws?.next_mats) ? ws.next_mats : [];
      if (nextMats.some((m) => String(m.item_id || '') === id)) {
        matched.push(`升阶·${ws.base_name || ws.display_name || '洞府工坊'}`);
      }
    }
    return matched;
  }

  function resolveInspectData(cardEl) {
    if (!cardEl) return null;

    // 1. 洞府生产/打造/采集卡片 & 开炉配方属性查验
    if (cardEl.classList.contains('v2-craft-tile') || cardEl.classList.contains('df-item-card') || cardEl.hasAttribute('data-inspect-recipe')) {
      const rec = findRecipeFromCard(cardEl);
      if (rec) {
        const stationName = { smelt: '熔炼', alchemy: '炼丹', forge: '锻器', cook: '灵膳', talisman: '炼金' }[rec.station] || '炼制';
        const rawIngs = Array.isArray(rec.ingredients)
          ? rec.ingredients
          : (Array.isArray(rec.inputs) ? rec.inputs : (Array.isArray(rec.materials) ? rec.materials : []));
        const ingredientRows = rawIngs.map((m) => {
          const owned = Number(m.owned ?? m.have ?? 0);
          const need = Math.max(1, Number(m.need ?? m.qty ?? 1));
          return {
            item_id: m.item_id || '',
            name: m.name || m.item_id || '灵材',
            owned,
            need,
            ok: owned >= need,
            source: resolveMaterialSource(m.item_id, m.name),
          };
        });
        const meta = [];
        const cyc = Number(rec.eff_cycle_sec ?? rec.cycle_sec ?? 0);
        if (cyc > 0) meta.push(`耗时 ${cyc.toFixed(1)} 秒`);
        if (rec.xp) meta.push(`技艺经验 +${rec.xp}`);
        if (rec.req_lv) meta.push(`需技艺 Lv.${rec.req_lv}`);
        if (rec.success_rate_pct && Number(rec.success_rate_pct) < 100) meta.push(`成率 ${rec.success_rate_pct}%`);
        if (rec.output_qty && Number(rec.output_qty) > 1) meta.push(`单次产出 ×${rec.output_qty}`);
        const gp = rec.gear_preview && typeof rec.gear_preview === 'object' ? rec.gear_preview : null;
        const previewChips = [];
        if (gp && Array.isArray(gp.tiers) && gp.tiers.length) {
          const lo = gp.tiers[0];
          const hi = gp.tiers[gp.tiers.length - 1];
          previewChips.push(`部位：${gp.slot}`);
          if (gp.set_name) previewChips.push(`${gp.tier_code} · ${gp.set_name}`);
          previewChips.push(`攻 ${lo.atk}~${hi.atk} · 防 ${lo.def}~${hi.def} · 血 ${lo.hp}~${hi.hp}`);
        } else {
          previewChips.push(...ingredientRows.map((m) => `${m.name} ${m.owned}/${m.need}`));
        }
        return {
          itemId: rec.output_id || rec.output_item_id || rec.id || '',
          title: rec.name || '洞府配方',
          badge: gp ? `${gp.slot} · ${gp.tier_code}` : stationName,
          badgeTone: gp ? 'gold' : 'jade',
          desc: rec.desc || '洞府匠心炼制产物，可投入高品质底料或于【开炉】投入灵引提升成品品阶。',
          gearPreview: gp,
          ingredients: ingredientRows,
          chips: previewChips,
          extraMeta: meta,
          source: `洞府 · ${stationName}`,
        };
      }
      const node = findGatherFromCard(cardEl);
      if (node) {
        const skName = { herb: '采药', wood: '伐木', mine: '采矿', fish: '垂钓', treasure: '寻宝' }[node.skill] || '采集';
        const meta = [];
        if (node.item_name) meta.push(`产出：${node.item_name}`);
        if (node.cycle_sec) meta.push(`耗时 ${Number(node.cycle_sec).toFixed(1)} 秒`);
        if (node.xp) meta.push(`技艺经验 +${node.xp}`);
        return {
          itemId: node.item_id || node.id || '',
          title: node.name || node.item_name || '灵脉节点',
          badge: skName,
          badgeTone: 'jade',
          desc: node.desc || `于此处${skName}可稳定获取「${node.item_name || '灵材'}」，产出自动存入洞府灵仓。`,
          chips: meta,
          extraMeta: [],
          source: `洞府 · ${skName}`,
        };
      }
    }

    // 2. 交易行买单 / 卖单 & 行囊 / 灵仓行
    if (cardEl.classList.contains('xx-market-row') || cardEl.classList.contains('xx-item-row') || cardEl.classList.contains('xx-storage-row')) {
      const mg = findMarketGoodFromRow(cardEl);
      if (mg) {
        const mgSources = mg.item_id ? resolveMaterialSource(mg.item_id, mg.name) : '青云交易行 · 买单';
        const mgUses = mg.item_id ? resolveMaterialUses(mg.item_id) : [];
        const mgUsesLine = mgUses.length
          ? `可合成：${mgUses.slice(0, 6).join('、')}${mgUses.length > 6 ? ` 等 ${mgUses.length} 项` : ''}`
          : '';
        return {
          itemId: mg.item_id || mg.id || '',
          title: mg.name || '商行货品',
          badge: mg.cat || '交易行',
          badgeTone: 'gold',
          desc: mg.desc || '青云交易行常备物资，急缺时可直接以灵金购入。',
          chips: [`单价 ${mg.price || 0} 灵金`, `当前持有 ${mg.owned || 0}`],
          extraMeta: mgUsesLine ? [mgUsesLine] : [],
          source: mgSources,
          uses: mgUses,
        };
      }
      const it = findStorageItemFromRow(cardEl);
      if (it) {
        const catMap = {
          pill_cult: '修为丹药', pill_hp: '回血丹药', pill_mp: '回灵丹药',
          food: '洞府灵膳', talisman: '炼金灵符', tool: '五艺工具',
          mat: '锻炼灵材', ore: '矿石灵材', ingot: '熔炼灵锭',
          wood: '灵木木材', herb: '灵草药材', fish: '灵鱼水产',
          treasure: '堪舆奇珍', exotic: '天材地宝', gift: '试炼灵珍',
          manual: '古籍残卷', chest: '封蜡密匣', junk: '杂物',
        };
        const isCultPill = it.cat === 'pill_cult';
        const decayPct = Number(it.realm_decay_pct ?? 100);
        const wNow = getWorld();
        const ovRatePct = Number(wNow?.xx?.cult?.overflow_rate_pct ?? 100);
        const extraChips = [];
        if (isCultPill) {
          if (it.fit_realm) extraChips.push(`适配境界：${it.fit_realm}`);
          if (decayPct < 100) extraChips.push(`⚠ 跨境药力衰减至 ${decayPct}%`);
          if (ovRatePct < 100) extraChips.push(`⚠ 修为溢出吸收 ${ovRatePct}%`);
        }
        const itUses = it.item_id ? resolveMaterialUses(it.item_id) : [];
        const itSources = it.item_id ? resolveMaterialSource(it.item_id, it.name) : '';
        const isCraftMatOnly = !it.usable && itUses.length > 0;
        const descTail = '';
        const collapseNote = isCultPill
          ? {
            title: '查看药力衰减规则',
            rows: [
              ['跨境界衰减', '超丹阶 1 / 2 / 3+ 境 → 药力 50% / 25% / 10%'],
              ['修为溢出衰减', '超本层上限 150% / 300% / 1000% → 吸收 50% / 20% / 10%'],
            ],
          }
          : null;
        const usesMeta = itUses.length
          ? [`合成用途：${itUses.slice(0, 6).join('、')}${itUses.length > 6 ? ` 等 ${itUses.length} 项` : ''}`]
          : [];
        return {
          itemId: it.item_id || '',
          title: it.name || '灵物',
          badge: (it.cat === 'tool' || isCultPill) && it.tier_label
            ? `${it.tier_label} · ${it.quality_name || '凡品'}`
            : (isCraftMatOnly ? `${it.quality_name || '凡品'} · 合成原料` : (it.quality_name || catMap[it.cat] || '凡品')),
          badgeTone: (isCultPill && (decayPct < 100 || ovRatePct < 100)) ? 'red' : (it.quality === 'legendary' || it.quality === 'epic' ? 'gold' : 'jade'),
          desc: (it.desc || '山海修行所得灵物，可用于洞府炼制、温养引仙剑或交易行出售。') + descTail,
          chips: [
            `类别：${catMap[it.cat] || it.cat || '灵物'}`,
            `持有 ×${it.qty || 1}`,
            `商行回收 ${it.sell_price || 0} 金/个`,
            ...extraChips,
            ...(it.usable ? ['可直接点击「使用」'] : (isCraftMatOnly ? ['合成原料 · 不可直接使用'] : [])),
          ],
          extraMeta: usesMeta,
          source: itSources || (it.locked ? '已锁定保护' : '随身行囊 / 洞府灵仓'),
          uses: itUses,
          collapseNote,
        };
      }
    }

    // 3. 仙玉阁卡片
    if (cardEl.classList.contains('v2-mall-card') || cardEl.classList.contains('v2-recharge-card')) {
      const m = findMallItemFromCard(cardEl);
      if (m) {
        if (m._isPack) {
          return {
            title: m.name,
            badge: m.tag,
            badgeTone: 'gold',
            desc: m.desc,
            chips: [`价格 ${m.costText}`],
            extraMeta: [],
            source: '青云仙玉阁 · 仙玉充值',
          };
        }
        const cost = Number(m.cost_xianyu ?? m.cost ?? 0);
        const lim = Number(m.limit || 0);
        return {
          title: m.name || '珍稀奇物',
          badge: m.tag || '仙玉阁',
          badgeTone: 'gold',
          desc: m.desc || '仙玉阁稀缺珍宝。',
          chips: [
            `定价 ${cost} 仙玉`,
            lim > 0 ? `限购 ${m.bought || 0}/${lim}` : '不限购',
          ],
          extraMeta: [],
          source: '青云仙玉阁',
        };
      }
    }

    // 4. 五艺采集工具槽
    if (cardEl.classList.contains('v2-tool-tile')) {
      const name = cardEl.querySelector('strong')?.textContent?.trim() || '采集工具';
      const sub = cardEl.querySelector('small')?.textContent?.trim() || '';
      const skKey = String(cardEl.getAttribute('data-tool-skill') || '');
      const skLabelMap = { mine: '采矿', wood: '伐木', herb: '采药', fish: '垂钓', treasure: '寻宝' };
      const skLabel = skLabelMap[skKey] || '五艺';
      const w = getWorld();
      const sk = (skKey && w?.xx?.life_skills) ? w.xx.life_skills[skKey] : null;
      const hasTool = Boolean(sk && (sk.tool || sk.tool_name));
      const tierNum = Number(sk?.tool_tier || 0);
      const qualCode = String(sk?.tool_qual || sk?.tool_quality || '');
      const isHeavenly = qualCode === 'heavenly' || String(sk?.tool_qual_name || '').includes('天地');
      const badge = hasTool
        ? `${sk.tool_tier_label || '一阶'} · ${sk.tool_qual_name || '凡品'}`
        : `${skLabel}工具 · 未装备`;
      const srcText = !hasTool
        ? `洞府·锻器打造（1~3阶） / 高难妖王与协作秘境（4~5阶）`
        : (tierNum >= 4
          ? `${skLabel}专用 · 高难妖王 / 协作秘境 / 开炉稀世获取`
          : `${skLabel}专用 · 洞府锻器打造`);
      const toolStats = hasTool
        ? [
          { label: '工具提速', value: `+${Number(sk.tool_speed_pct || 0)}%`, tone: 'jade' },
          { label: '高品产出', value: `+${Number(sk.tool_qual_bonus_pct || 0)}%`, tone: 'gold' },
          { label: `${skLabel}总提速`, value: `+${Number(sk.speed_bonus_pct || 0)}%`, tone: 'ink' },
        ]
        : [];
      const tierRows = [
        ['一阶 · 锻造', '+8% 速 / +1% 高品', tierNum === 1],
        ['二阶 · 锻造', '+16% 速 / +3% 高品', tierNum === 2],
        ['三阶 · 锻造', '+26% 速 / +6% 高品', tierNum === 3],
        ['四阶 · 稀世', '+38% 速 / +10% 高品', tierNum === 4],
        ['五阶 · 神造', '+52% 速 / +15% 高品', tierNum === 5],
        ['品质倍率', '凡→仙 最高 1.9 倍 · 天地级可再突破', false],
      ];
      return {
        itemId: (hasTool && sk.tool) ? String(sk.tool) : '',
        title: (hasTool && sk.tool_name) ? sk.tool_name : name,
        badge,
        badgeTone: isHeavenly ? 'red' : (tierNum >= 4 ? 'gold' : 'jade'),
        desc: hasTool
          ? `已装备于【${skLabel}】工具位，实时提升采集效率与高品灵材产出率。`
          : `当前未装备【${skLabel}】采集工具，装备后可显著缩短耗时并提升高品产出。`,
        toolStats,
        chips: hasTool ? [] : (sub ? [`当前状态：${sub}`] : ['当前未装备工具']),
        extraMeta: [],
        source: srcText,
        collapseNote: {
          title: '查看五艺工具阶位与品质梯度',
          rows: tierRows,
        },
      };
    }

    return null;
  }

  function ensureTipEl() {
    if (!state.tipEl) {
      const el = document.createElement('div');
      el.id = 'v2-global-item-tip';
      el.className = 'v2-global-item-tip';
      el.hidden = true;
      document.body.appendChild(el);
      state.tipEl = el;
    }
    return state.tipEl;
  }

  function positionTip(x, y) {
    const tip = state.tipEl;
    if (!tip || tip.hidden) return;
    const pad = 14;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const rect = tip.getBoundingClientRect();
    let left = x + 16;
    let top = y + 16;
    if (left + rect.width + pad > vw) left = Math.max(pad, x - rect.width - 14);
    if (top + rect.height + pad > vh) top = Math.max(pad, y - rect.height - 14);
    tip.style.left = `${left}px`;
    tip.style.top = `${top}px`;
  }

  function showTip(info, x, y) {
    const tip = ensureTipEl();
    const icoHtml = root.SongUiV2?.itemArtHtml ? root.SongUiV2.itemArtHtml(info.itemId || '', info.title, { size: 'sm' }) : '';
    tip.innerHTML = `
      <div class="v2-git-head">
        <span class="v2-git-head-l">${icoHtml}<strong>${esc(info.title)}</strong></span>
        ${info.badge ? `<span class="v2-git-badge is-${esc(info.badgeTone || 'jade')}">${esc(info.badge)}</span>` : ''}
      </div>
      <div class="v2-git-desc">${esc(info.desc)}</div>
      ${info.source ? `<div class="v2-git-foot" style="border-top:none;padding-top:2px;color:#3d5a4c;">获取：${esc(info.source)}</div>` : ''}
      ${info.uses?.length ? `<div class="v2-git-foot" style="border-top:none;padding-top:2px;color:#7a5628;">用途：${esc(info.uses.slice(0, 4).join('、'))}${info.uses.length > 4 ? ` 等${info.uses.length}项` : ''}</div>` : ''}
      ${info.toolStats?.length ? `<div class="v2-git-chips">${info.toolStats.map((s) => `<span>${esc(s.label)} ${esc(s.value)}</span>`).join('')}</div>` : ''}
      ${info.chips?.length ? `<div class="v2-git-chips">${info.chips.slice(0, 4).map((c) => `<span>${esc(c)}</span>`).join('')}</div>` : ''}
      <div class="v2-git-foot">点击卡片可查看完整详情</div>
    `;
    tip.hidden = false;
    positionTip(x, y);
  }

  function hideTip() {
    if (state.tipEl) state.tipEl.hidden = true;
    state.activeCard = null;
  }

  function ensureModalEl() {
    if (!state.modalEl) {
      const el = document.createElement('div');
      el.id = 'v2-item-detail-modal';
      el.className = 'v2-item-detail-backdrop';
      el.hidden = true;
      el.innerHTML = '<div class="v2-item-detail-card" role="dialog" aria-modal="true"></div>';
      el.addEventListener('click', (e) => {
        if (e.target === el || e.target.closest('[data-close-item-detail]')) {
          el.hidden = true;
        }
      });
      document.body.appendChild(el);
      state.modalEl = el;
    }
    return state.modalEl;
  }

  function showDetailModal(info) {
    hideTip();
    const wrap = ensureModalEl();
    const card = wrap.querySelector('.v2-item-detail-card');
    const ingHtml = Array.isArray(info.ingredients) && info.ingredients.length
      ? `
        <div class="v2-idm-sec-title">所需材料与获取来源</div>
        <div class="v2-idm-ing-list">
          ${info.ingredients.map((m) => `
            <div class="v2-idm-ing-row ${m.ok ? 'is-ok' : 'is-lack'}">
              <div class="v2-idm-ing-top">
                <strong class="v2-idm-ing-name">${root.SongUiV2?.itemArtHtml ? root.SongUiV2.itemArtHtml(m.item_id, m.name, { size: 'xs' }) : ''}<span>${esc(m.name)}</span></strong>
                <span class="v-pill ${m.ok ? 'is-jade' : 'is-red'}">${m.ok ? `已齐 ${m.owned}/${m.need}` : `缺 ${m.need - m.owned}（${m.owned}/${m.need}）`}</span>
              </div>
              <div class="v2-idm-ing-src">来源：${esc(m.source)}</div>
            </div>
          `).join('')}
        </div>
      `
      : '';
    const gp = info.gearPreview && typeof info.gearPreview === 'object' ? info.gearPreview : null;
    const gearHtml = gp && Array.isArray(gp.tiers) && gp.tiers.length
      ? `
        <div class="v2-idm-sec-title">成器属性预览（${esc(gp.slot)}${gp.set_name ? ` · ${esc(gp.tier_code)} ${esc(gp.set_name)}` : ''}）</div>
        <div class="v2-idm-gear-box">
          ${gp.set_bonus ? `<div class="v2-idm-gear-set">套装效果：${esc(gp.set_bonus)}</div>` : ''}
          <div class="v2-idm-gear-table">
            <div class="v2-idm-gear-row is-head"><span>成器品阶</span><span>攻击</span><span>防御</span><span>气血</span></div>
            ${gp.tiers.map((t) => `
              <div class="v2-idm-gear-row is-q-${esc(t.quality)}">
                <strong>${esc(t.label)}</strong>
                <span>+${t.atk}</span>
                <span>+${t.def}</span>
                <span>+${t.hp}</span>
              </div>
            `).join('')}
          </div>
          <div class="v2-idm-gear-note">四司常规锻造最高【仙品】；【开炉】投入宝/仙品灵引可突破【天地级】并铭刻法号。</div>
        </div>
      `
      : '';
    const toolStatsHtml = Array.isArray(info.toolStats) && info.toolStats.length
      ? `
        <div class="v2-idm-stat-grid">
          ${info.toolStats.map((s) => `
            <div class="v2-idm-stat-box is-${esc(s.tone || 'ink')}">
              <span class="v2-idm-stat-lbl">${esc(s.label)}</span>
              <strong class="v2-idm-stat-val">${esc(s.value)}</strong>
            </div>
          `).join('')}
        </div>
      `
      : '';
    const collapseHtml = info.collapseNote && Array.isArray(info.collapseNote.rows) && info.collapseNote.rows.length
      ? `
        <details class="v2-idm-fold">
          <summary>${esc(info.collapseNote.title || '查看说明')}</summary>
          <div class="v2-idm-fold-body">
            ${info.collapseNote.rows.map((r) => `
              <div class="v2-idm-fold-row ${r[2] ? 'is-cur' : ''}">
                <span>${esc(r[0])}${r[2] ? ' · 当前' : ''}</span>
                <strong>${esc(r[1])}</strong>
              </div>
            `).join('')}
          </div>
        </details>
      `
      : '';
    const headIco = root.SongUiV2?.itemArtHtml ? root.SongUiV2.itemArtHtml(info.itemId || '', info.title, { size: 'md' }) : '';
    card.innerHTML = `
      <div class="v2-idm-head">
        <div class="v2-idm-title">
          ${headIco}
          <strong>${esc(info.title)}</strong>
          ${info.badge ? `<span class="v-pill is-${esc(info.badgeTone || 'jade')}">${esc(info.badge)}</span>` : ''}
        </div>
        <button type="button" class="v2-idm-close" data-close-item-detail="1" aria-label="关闭">×</button>
      </div>
      ${info.source ? `<div class="v2-idm-source">${esc(info.source)}</div>` : ''}
      ${toolStatsHtml}
      <div class="v2-idm-desc">${esc(info.desc)}</div>
      ${collapseHtml}
      ${gearHtml}
      ${ingHtml}
      ${!ingHtml && Array.isArray(info.uses) && info.uses.length ? `
        <div class="v2-idm-sec-title">合成与升阶用途（共 ${info.uses.length} 项）</div>
        <div class="v2-idm-chips">
          ${info.uses.map((u) => `<span class="v2-idm-chip">${esc(u)}</span>`).join('')}
        </div>
      ` : ''}
      ${!ingHtml && info.chips?.length ? `
        <div class="v2-idm-chips">
          ${info.chips.map((c) => `<span class="v2-idm-chip">${esc(c)}</span>`).join('')}
        </div>
      ` : ''}
      ${info.extraMeta?.length && !(Array.isArray(info.uses) && info.uses.length) ? `
        <div class="v2-idm-meta">${info.extraMeta.map((m) => `<span>${esc(m)}</span>`).join(' · ')}</div>
      ` : ''}
      <button type="button" class="btn-ink is-primary" style="width:100%;margin-top:10px;" data-close-item-detail="1">知道了</button>
    `;
    wrap.hidden = false;
  }

  const INSPECT_SELECTOR = '.v2-craft-tile, .df-item-card, [data-inspect-recipe], .xx-market-row, .xx-item-row, .xx-storage-row, .xx-slot-cell, .v2-mall-card, .v2-tool-tile';

  function bindGlobalInspector() {
    const isFinePointer = window.matchMedia && (window.matchMedia('(pointer: fine)').matches || window.matchMedia('(any-pointer: fine)').matches);

    document.addEventListener('pointerover', (e) => {
      if (e.pointerType && e.pointerType !== 'mouse' && !isFinePointer) return;
      if (e.pointerType === 'touch') return;
      const card = e.target?.closest?.(INSPECT_SELECTOR);
      if (!card) {
        hideTip();
        return;
      }
      if (card === state.activeCard) return;
      const info = resolveInspectData(card);
      if (!info) {
        hideTip();
        return;
      }
      state.activeCard = card;
      showTip(info, e.clientX, e.clientY);
    }, { passive: true });

    document.addEventListener('pointermove', (e) => {
      if (e.pointerType === 'touch') return;
      if (!state.activeCard || !state.tipEl || state.tipEl.hidden) return;
      if (!e.target?.closest?.(INSPECT_SELECTOR)) {
        hideTip();
        return;
      }
      positionTip(e.clientX, e.clientY);
    }, { passive: true });

    document.addEventListener('scroll', hideTip, { capture: true, passive: true });

    document.addEventListener('click', (e) => {
      // 允许显式标有 data-inspect-recipe 或 data-inspect-open 的按钮直接弹出属性详情，其余操作按钮不拦截
      const explicitInspect = e.target?.closest?.('[data-inspect-recipe], [data-inspect-open]');
      if (explicitInspect) {
        const info = resolveInspectData(explicitInspect);
        if (info) {
          e.preventDefault();
          e.stopPropagation();
          showDetailModal(info);
        }
        return;
      }
      if (e.target?.closest?.('.xx-slot-cell')) return;
      if (e.target?.closest?.('button, select, input, textarea, a, label')) return;
      const spellRow = e.target?.closest?.('.xx-spell-row[title]');
      if (spellRow) {
        const spTitle = spellRow.querySelector('strong')?.textContent?.trim() || '飞剑法术';
        const spDesc = (spellRow.getAttribute('title') || '').trim();
        const spTag = spellRow.querySelector('.xx-layer-tag')?.textContent?.trim() || '';
        if (spDesc) {
          showDetailModal({ name: spTitle, badge: spTag || '剑诀', badgeTone: 'jade', desc: spDesc, source: '修行 · 本命飞剑法术' });
          return;
        }
      }
      const card = e.target?.closest?.(INSPECT_SELECTOR);
      if (!card) return;
      const info = resolveInspectData(card);
      if (!info) return;
      showDetailModal(info);
    });

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && state.modalEl && !state.modalEl.hidden) {
        state.modalEl.hidden = true;
      }
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', bindGlobalInspector);
  } else {
    bindGlobalInspector();
  }

  root.ItemInspector = {
    syncWorld,
    showDetailModal,
    hideTip,
  };

  // sw205/sw210: 自动挂载《山海百科》与《全屏电影序幕》独立模块（双端通用，零重复加载）
  if (!root.InkWiki && typeof document !== 'undefined' && !document.querySelector('script[src*="ink-wiki.js"]')) {
    const s = document.createElement('script');
    s.defer = true;
    s.src = './ink-wiki.js?v=sw210';
    document.head.appendChild(s);
  }
  if (!root.InkIntroCinema && typeof document !== 'undefined' && !document.querySelector('script[src*="ink-intro-cinema.js"]')) {
    const s2 = document.createElement('script');
    s2.defer = true;
    s2.src = './ink-intro-cinema.js?v=sw210';
    document.head.appendChild(s2);
  }
})(window);
