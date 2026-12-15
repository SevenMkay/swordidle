/* ==========================================================================
   SwordIdle · 山海百科 / 仙途典籍 (ink-wiki.js)
   - PC 大世界：自动挂载在右侧竖排导航栏「排行」之后（快捷键 8）
   - 手机轻量版：自动挂载在「设置」页面内，支持一键直达各专题
   - 全文检索 + 9 大权威专题，与服务端真实机制 100% 对齐
   ========================================================================== */
(function (root) {
  'use strict';

  if (root.InkWiki && root.InkWiki.__ver === 'sw205') return;

  const WIKI_DATA = [
    {
      id: 'start',
      title: '新手与操作',
      short: '入门',
      icon: 'M12 3l8 4.5v9L12 21l-8-4.5v-9L12 3zm0 9l8-4.5M12 12v9M12 12L4 7.5',
      summary: '初入山海必看：成长路线、三种显示模式、快捷键与高频疑问速解',
      sections: [
        {
          title: '一、修仙核心成长主线',
          tags: ['新手', '路线', '目标', '升级'],
          html: `
            <div class="wk-flow">
              <span><b>1. 凡胎炼体</b><small>墨溪渔村猎妖 + 采掘</small></span>
              <i>→</i>
              <span><b>2. 引气炼气</b><small>选六大道统 + 炼丹破境</small></span>
              <i>→</i>
              <span><b>3. 筑基出山</b><small>进青云大世界 + 爬塔/人剑合一</small></span>
              <i>→</i>
              <span><b>4. 金丹至飞升</b><small>妖王王丹 + 天地神兵 + 渡劫</small></span>
            </div>
            <ul class="wk-list">
              <li><b>不强制打卡：</b>离线游历与洞府日程稳步累计（最长 12 小时），无日常体力逼氪压迫感。</li>
              <li><b>双线并行：</b>主身斩妖或闭关时，可将洞府采掘/炼制交由<b>剑魂</b>并行代劳，或通过「洞府 → 日程」一键智能排期。</li>
              <li><b>生活技能归城：</b>开启采集/炼丹/锻器等生活日程时，主身会自动御剑返回主城安全区执行，不再在怪堆里虚空操作。</li>
            </ul>
          `,
        },
        {
          title: '二、三种视图自由切换 & 老板键摸鱼',
          tags: ['极简卡牌', '3D画卷', '山海大世界', '老板键', '手机', '电脑'],
          html: `
            <div class="wk-grid-2">
              <div class="wk-mini-card">
                <strong>极简卡牌模式（手机默认）</strong>
                <p>超省电零卡顿，战斗以水墨卡牌撞击+像素刀光呈现，生活动作显示专属进度数据卡（周期/时产/高品率/技艺经验一目了然）。</p>
              </div>
              <div class="wk-mini-card">
                <strong>3D 水墨画卷 & 山海大世界</strong>
                <p>手机端右上角可一键在「极简卡牌 / 3D画卷 / 山海大世界」三模式间切换；电脑端右上角提供「轻量版」与「老板键 (Esc)」，老板键下可直接监控并调整日程。</p>
              </div>
            </div>
          `,
        },
        {
          title: '三、大世界常用键位与智能巡航 (R)',
          tags: ['键位', '快捷键', '巡航', '御敌', '自动刷怪'],
          html: `
            <table class="wk-table">
              <thead><tr><th>按键 / 操作</th><th>功能说明</th></tr></thead>
              <tbody>
                <tr><td><code>WASD</code> / 左键点空地</td><td>御剑移步；<code>Shift</code> 御风瞬步闪避妖王技能</td></tr>
                <tr><td>左键点怪 / <code>Tab</code></td><td>锁定妖物持续施法 / 切换附近目标</td></tr>
                <tr><td><code>Space</code> / <code>Q</code> / <code>E</code></td><td>淬锋剑斩（三段连击）/ 流派绝技 / 万剑归宗奥义</td></tr>
                <tr><td><code>R</code>（智能巡航御敌）</td><td>主城开启自动选境界适宜猎区直线出城；粘性锁敌打完再切怪；赶路绝不对空气空挥；清场自动多点巡检</td></tr>
                <tr><td><code>1 ~ 8</code> / <code>H</code> / <code>Esc</code></td><td>依次呼出修行/洞府/行囊/历练/设置/宗门/排行/百科；<code>H</code> 隐 UI；<code>Esc</code> 解锁或老板键</td></tr>
              </tbody>
            </table>
          `,
        },
        {
          title: '四、高频萌新问答 (FAQ)',
          tags: ['朱砂', '符纸', '温润的符纸', '仓库', '掉落', '货币'],
          html: `
            <ul class="wk-list">
              <li><b>Q：朱砂和「温润的符纸」怎么获得？</b><br>A：朱砂可在主城「交易市场」直接以灵金购得，也会由妖物/奇遇产出；「温润的符纸」属于炼金/制符系基础耗材，可在「洞府 → 四司 · 炼金」由灵木/灵草合成，或在交易市场直接采买。</li>
              <li><b>Q：货币系统有几种？</b><br>A：全服已统一为<b>灵金</b>（日常交易、锻造、强化、坊市通用）与<b>仙玉</b>（坊市稀缺宝物、防爆符、外观等），其余旧铜钱杂币已整合清理。</li>
              <li><b>Q：普通野怪还掉装备吗？</b><br>A：普通野怪主产修为、灵金、内丹与基础妖材；高阶装备主要由<b>洞府锻器</b>、<b>多轮妖王</b>、<b>无尽爬塔</b>与<b>协作秘境</b>产出。</li>
            </ul>
          `,
        },
      ],
    },
    {
      id: 'realms',
      title: '境界与渡劫',
      short: '境界',
      icon: 'M12 2l3 7h7l-5.5 4.5L18.5 21 12 16.5 5.5 21l2-7.5L2 9h7l3-7z',
      summary: '十重修仙境界、小破境与大渡劫规则、邀请护道机制及功法体系',
      sections: [
        {
          title: '一、十重仙途境界与解锁里程碑',
          tags: ['炼体', '炼气', '筑基', '金丹', '元婴', '化神', '炼虚', '合体', '大乘', '渡劫'],
          html: `
            <table class="wk-table">
              <thead><tr><th>境界</th><th>层数</th><th>大渡劫 / 天雷</th><th>核心解锁内容</th></tr></thead>
              <tbody>
                <tr><td><b>一 · 炼体境</b></td><td>9 层</td><td>古冢得胚（无雷劫）</td><td>墨溪渔村启程、五艺采掘、引仙剑胚初锻</td></tr>
                <tr><td><b>二 · 炼气境</b></td><td>9 层</td><td>引气入剑劫 · 3 道</td><td>六大飞剑道统功法、五人协作秘境、山海灵境</td></tr>
                <tr><td><b>三 · 筑基境</b></td><td>9 层</td><td>筑基化剑劫 · 5 道</td><td>青云山海大世界、人剑合一、剑灵化形、无尽试炼爬塔</td></tr>
                <tr><td><b>四 · 金丹境</b></td><td>12 层</td><td>九转剑丹劫 · 6 道</td><td>剑冢妖王多轮攻坚、三阶古冢 / 四阶太虚装、高阶剑诀</td></tr>
                <tr><td><b>五 · 元婴境</b></td><td>15 层</td><td>剑婴出窍劫 · 7 道</td><td>落霞赤谷 / 玄霜高阶灵境、神通突破、五阶红装</td></tr>
                <tr><td><b>六 · 化神境</b></td><td>18 层</td><td>太虚化神劫 · 8 道</td><td>青莲秘境、五重妖王绝巅挑战、六阶玄霜装</td></tr>
                <tr><td><b>七 · 炼虚境</b></td><td>18 层</td><td>太虚破界劫 · 9 道</td><td>太虚星海、虚空剑道领悟</td></tr>
                <tr><td><b>八 · 合体境</b></td><td>18 层</td><td>剑体合一劫 · 9 道</td><td>先天八卦阴阳合璧、九霄雷池淬剑、七阶青莲装</td></tr>
                <tr><td><b>九 · 大乘境</b></td><td>18 层</td><td>大乘问鼎劫 · 9 道</td><td>鸿蒙剑墟登峰、万剑朝宗圆满</td></tr>
                <tr><td><b>十 · 渡劫境</b></td><td>9 层</td><td>万劫成仙劫 · 9 道</td><td>一剑开天门、位列仙班</td></tr>
              </tbody>
            </table>
          `,
        },
        {
          title: '二、大破境渡劫 & 邀请道友护道',
          tags: ['渡劫', '护道', '丹药', '成功率', '升仙台'],
          html: `
            <ul class="wk-list">
              <li><b>小层自破，大境渡劫：</b>同境界内每层小破境集满修为与对应破境丹即可自行突破；跨大境界（炼体→炼气、炼气→筑基等）须登临<b>升仙台</b>渡劫。</li>
              <li><b>丹药准备透明化：</b>渡劫界面会清晰标注「最低保底丹药数」与「最高成功率上限」，可自主选择嗑药硬抗或请人护道。</li>
              <li><b>道友护道互动：</b>可邀请同意护道的在线/离线道友共同抵御天劫，显著提升渡劫通过率。护道成功可获专属<b>护道者称号与灵金/宗门嘉奖</b>；若因准备不足护道失败，页面会明示失败成因并通知护道者。</li>
            </ul>
          `,
        },
        {
          title: '三、功法、青云吐纳诀与宗门心法',
          tags: ['功法', '吐纳', '宗门心法', '修为速率'],
          html: `
            <ul class="wk-list">
              <li><b>独立功法页：</b>「修行 → 功法」集中展示<b>青云吐纳诀</b>、流派晋升技能及全部<b>宗门心法</b>，左侧图标、右侧详述与一键升级。</li>
              <li><b>青云吐纳诀：</b>已取消枯燥打坐操作，改为<b>全玩法被动修为加成</b>——无论是猎妖、采集、炼丹还是离线游历均实时生效。</li>
            </ul>
          `,
        },
      ],
    },
    {
      id: 'world',
      title: '山海疆域',
      short: '地图',
      icon: 'M3 6l6-3 6 3 6-3v15l-6 3-6-3-6 3V6zm6-3v15m6-12v15',
      summary: '两大世界、十一处标志地标、生态刷怪与野外精英/大妖王机制',
      sections: [
        {
          title: '一、两大世界与十处野外猎区一览',
          tags: ['墨溪渔村', '青云仙镇', '幽篁竹海', '碧溪浅滩', '百草灵坡', '青石古道', '墨溪寒潭', '古剑冢', '太虚石阵', '落霞赤谷', '玄霜雪峰', '青莲秘境'],
          html: `
            <table class="wk-table">
              <thead><tr><th>所属世界</th><th>猎区地标</th><th>推荐境界</th><th>生态特色与代表妖物</th></tr></thead>
              <tbody>
                <tr><td>墨溪渔村</td><td><b>幽篁竹海</b></td><td>一阶 · 炼体</td><td>苔角灵鹿、翠刃螳、百年枯槐、茶山獾</td></tr>
                <tr><td>墨溪渔村</td><td><b>碧溪浅滩</b></td><td>一阶 · 炼体</td><td>洄波锦鲤、寒芦鹭、吞雾巨蟾、珠贝精</td></tr>
                <tr><td>墨溪渔村</td><td><b>百草灵坡</b></td><td>一阶 · 炼体</td><td>茶山獾、苔角灵鹿、九尾赤狐</td></tr>
                <tr><td>墨溪渔村</td><td><b>青石古道</b></td><td>一阶 · 炼体</td><td>翠刃螳、黑风妖彘、蚀骨玄蛛</td></tr>
                <tr><td>墨溪渔村</td><td><b>墨溪寒潭</b></td><td>二阶 · 炼气</td><td>青岩河将、寒渊玄蛟、望月肋影、铃水母</td></tr>
                <tr><td>青云大世界</td><td><b>古剑冢</b></td><td>三阶 · 筑基</td><td>幽伞魅、衔骨鸦、引魂灯、裂魂墨影</td></tr>
                <tr><td>青云大世界</td><td><b>太虚石阵</b></td><td>四阶 · 金丹</td><td>盘角岩羊、磁灵石、铜甲兜虫、符文螺</td></tr>
                <tr><td>青云大世界</td><td><b>落霞赤谷</b></td><td>五阶 · 元婴</td><td>日轮蟒、灰烬蝎、熔岩犀、赤羽火蜂</td></tr>
                <tr><td>青云大世界</td><td><b>玄霜雪峰</b></td><td>六阶 · 化神</td><td>踏雪狼、望月枭、霜耳玉兔、雪原牦</td></tr>
                <tr><td>青云大世界</td><td><b>青莲秘境</b></td><td>七阶 · 仙道</td><td>碧翅莲蝶、莲蓬童子、聚宝金蝉、翠羽孔雀</td></tr>
              </tbody>
            </table>
          `,
        },
        {
          title: '二、野外生态刷怪 & 特殊目标',
          tags: ['刷怪', '异色精英', '聚宝金蝉', '安全区', '野外妖王'],
          html: `
            <ul class="wk-list">
              <li><b>主城安全结界：</b>墨溪渔村 / 青云仙镇中心及升仙台周遭均为绝对安全区，外设 9 丈生态隔离带，野怪绝不入侵城郭。</li>
              <li><b>分区生态保底：</b>当前所在猎区实时维持 <b>8 只</b>原生妖兽，其余合法猎区保底 5 只；新手圈每区最多 1 只精英，其余区最多 2 只。</li>
              <li><b>异色精英（丹砂/暮紫/青冥等）：</b>体型加大并携异色外观，血防更高、掉落更丰厚；<b>聚宝金蝉</b>靠近会奔逃并洒落大量灵金与珍材，巡航会优先截杀。</li>
              <li><b>野外大妖王：</b>各大秘境深处镇守野外大妖王，击杀后 45 秒于本境重生，掉落地表漆金宝箱。</li>
            </ul>
          `,
        },
      ],
    },
    {
      id: 'gear',
      title: '装备与工具',
      short: '装备',
      icon: 'M14.5 3.5l6 6-9.5 9.5H5v-6L14.5 3.5zM3 21h18',
      summary: '品阶与品质双维体系、强化共鸣、安全传承及五艺采集工具梯度',
      sections: [
        {
          title: '一、品阶（T1~T7）vs 品质（六阶梯度）',
          tags: ['品阶', '品质', '凡品', '灵品', '珍品', '宝品', '仙品', '天地级', '套装'],
          html: `
            <div class="wk-callout">
              <b>核心口诀：品阶定基础三维与套装，品质定词条数量与数值区间！</b>
            </div>
            <table class="wk-table">
              <thead><tr><th>维度</th><th>分级梯度</th><th>影响内容</th></tr></thead>
              <tbody>
                <tr><td><b>品阶（T1~T7）</b></td><td>一阶凡铁 → 二阶寒潭 → 三阶古冢 → 四阶太虚 → 五阶赤炎 → 六阶玄霜 → 七阶青莲</td><td>基础攻击/防御/气血上限及套装共鸣效果</td></tr>
                <tr><td><b>品质（六档）</b></td><td><span class="wk-q q0">凡品</span> → <span class="wk-q q1">灵品</span> → <span class="wk-q q2">珍品</span> → <span class="wk-q q3">宝品</span> → <span class="wk-q q4">仙品</span> → <span class="wk-q q5">天地级</span></td><td>附加词条条数、词条取值上下限、强化成长倍率</td></tr>
              </tbody>
            </table>
          `,
        },
        {
          title: '二、装备强化、全身共鸣与安全传承',
          tags: ['强化', '共鸣', '传承'],
          html: `
            <ul class="wk-list">
              <li><b>全身强化共鸣：</b>需<b>全部穿戴槽位</b>均达到指定强化等级（如全身 +5 / +7 / +10 / +12）才会跃升对应共鸣档位；若某一件仍为 +5，则共鸣按最低槽位计为 +5。</li>
              <li><b>独立窗口安全传承：</b>更换高阶新装时，可使用「强化传承」将旧装强化等级无损转移至新装；传承采用<b>独立二次确认弹窗</b>，清晰核对源装备与目标装备，防止误点导致原装备归零。</li>
            </ul>
          `,
        },
        {
          title: '三、五艺采集工具（矿镐 / 灵斧 / 药镰 / 灵竿 / 罗盘）',
          tags: ['工具', 'T4', 'T5', '提速', '高品产出'],
          html: `
            <table class="wk-table">
              <thead><tr><th>工具阶位</th><th>基础提速 / 高品产出</th><th>获取途径</th></tr></thead>
              <tbody>
                <tr><td>一阶 ~ 三阶</td><td>+8%/+1% → +16%/+3% → +26%/+6%</td><td>洞府 · 锻剑炼器常规打造</td></tr>
                <tr><td><b>四阶稀世 (T4)</b></td><td><b>+38% 提速 / +10% 高品产出</b></td><td>高难多轮妖王 / 协作秘境稀世掉落（可进天地开炉！）</td></tr>
                <tr><td><b>五阶神造 (T5)</b></td><td><b>+52% 提速 / +15% 高品产出</b></td><td>高阶妖王 / 绝巅秘境极稀掉落（随品质最高倍增至 <b>1.9×</b>）</td></tr>
              </tbody>
            </table>
          `,
        },
      ],
    },
    {
      id: 'furnace',
      title: '天地开炉与防爆',
      short: '开炉',
      icon: 'M12 2c1.8 3.2 4 5.2 4 8.5a4 4 0 1 1-8 0C8 7.2 10.2 5.2 12 2zm-6 17h12v2H6v-2z',
      summary: '天材地宝开炉升品、天地级唯一神兵、天命已定规则与护炉防爆符全攻略',
      sections: [
        {
          title: '一、天地开炉规则与精准概率表',
          tags: ['开炉', '天材地宝', '灵引', '天地级', '神兵榜', '法号'],
          html: `
            <p class="wk-p">入口位于<b>「洞府 → 开炉」</b>，专用于投入【灵引 / 天材地宝】对已穿戴/背包中的成品装备或 T4/T5 工具进行品质突破（全程<b>保留原强化等级</b>）。</p>
            <table class="wk-table">
              <thead><tr><th>底材品质</th><th>投入灵引</th><th>突破结果与概率</th></tr></thead>
              <tbody>
                <tr><td>凡品 / 灵品 / 珍品</td><td>珍品 / 宝品灵引</td><td>稳步提品 1 档（最高升至<span class="wk-q q4">仙品</span>）</td></tr>
                <tr><td><span class="wk-q q3">宝品</span></td><td><span class="wk-q q3">宝品灵引</span></td><td>必升<span class="wk-q q4">仙品</span>，未烙印器物额外有 <b>12%~15%</b> 概率触发天地共鸣直晋<span class="wk-q q5">天地级</span></td></tr>
                <tr><td><span class="wk-q q4">仙品</span></td><td><span class="wk-q q3">宝品灵引</span></td><td><b>25%~30%</b> 概率冲击<span class="wk-q q5">天地级</span>（支持勾选<b>护炉防爆符</b>抵消失败反噬与锁定）</td></tr>
                <tr><td><span class="wk-q q3">宝品</span></td><td><span class="wk-q q4">仙品灵引</span></td><td><b>35%</b> 概率直冲<span class="wk-q q5">天地级</span>，未出天地级亦保底稳升<span class="wk-q q4">仙品</span></td></tr>
                <tr><td><span class="wk-q q4">仙品</span></td><td><span class="wk-q q4">仙品灵引</span></td><td><b>100% 必定突破为【天地级】</b>（无需也不消耗防爆符）！获唯一雅号、铭刻法号并登顶神兵榜</td></tr>
              </tbody>
            </table>
          `,
        },
        {
          title: '二、「天命已定」锁定与未护炉反噬规则',
          tags: ['天命已定', '反噬', '降级', '耐久', '风险'],
          html: `
            <ul class="wk-list">
              <li><b>未护炉失败触发「天命已定」：</b>使用宝品灵引以仙品原器概率冲击天地级（25%~30%）时，若<b>未勾选护炉防爆符</b>且冲击失败，器物将永久铭刻「天命已定」印记——终生无法再冲击天地级（即使后续重升回仙品，烙印仍在；原强化可无损传承给新胚子），以此杜绝无限白嫖赌概率。</li>
              <li><b>未护炉失败反噬：</b>未勾选防爆符失败时，除铭刻「天命已定」外，装备耐久会归零（可修复，绝不碎装），且有 <b>30% 概率品质跌落 1 档回宝品</b>（强化等级始终保留）。</li>
              <li><b>安全二次确认：</b>每次涉及天地级概率冲击均会弹出独立风险确认框，明示成功率、反噬规则及是否启用护炉防爆符。</li>
            </ul>
          `,
        },
        {
          title: '三、护炉防爆符作用与全获取途径',
          tags: ['防爆符', '护炉防爆符', '仙玉', '掉落'],
          html: `
            <p class="wk-p">仅在<b>「仙品原器 + 宝品灵引」</b>概率冲击天地级时可勾选启用<b>「护炉防爆符」</b>（勾选即消耗 1 张；使用仙品灵引 100% 必成时无需也不消耗）：</p>
            <ul class="wk-list">
              <li><b>冲击失败：</b>护炉防爆符完全抵消反噬——<b>不铭刻「天命已定」（完整保留再次冲击天地级资格）、不掉品、不损耐久</b>。</li>
              <li><b>冲击成功：</b>器物直接晋升绝世【天地级】，护炉防爆符护阵功成并消耗 1 张。</li>
              <li><b>仙玉坊市：</b>260 仙玉 / 张，每周限购 3 张。</li>
              <li><b>多轮妖王：</b>3 阶及以上剑冢妖王击杀稀有掉落。</li>
              <li><b>无尽试炼爬塔：</b>20 / 40 / 60 / 80 / 100 层里程碑首通必得或高概率产出；30 层及以上扫荡亦有 <b>18%</b> 概率掉落。</li>
              <li><b>日常灵蜡宝箱：</b>三档灵蜡宝箱 <b>6%</b> 稀世开出。</li>
            </ul>
          `,
        },
      ],
    },
    {
      id: 'sword',
      title: '引仙剑、内丹与八卦',
      short: '剑道',
      icon: 'M12 2l2.5 5v9.5h-5V7L12 2zm-5 14.5h10M12 16.5V22',
      summary: '万材归炉养剑、剑格内丹与五大王丹特效、五行克制及 55 点先天八卦阵图',
      sections: [
        {
          title: '一、引仙剑锻铸（万材归炉）',
          tags: ['引仙剑', '万材归炉', '回收', '材料'],
          html: `
            <ul class="wk-list">
              <li><b>全基础材通用熔炼：</b>锻剑浇筑与万材归炉已合二为一，可投入冗余的<b>矿锭、原矿、灵木、灵草、灵鱼、普通妖材与丹渣</b>直接化作剑灵修为提升剑阶。</li>
              <li><b>珍材防误吞保护：</b>T4/T5 妖王材料、朱砂、符纸、玉髓、太初核心等稀世材料受系统自动保护，绝不会被一键熔炼误吞。</li>
            </ul>
          `,
        },
        {
          title: '二、剑格内丹 & 五大妖王本源王丹全图鉴',
          tags: ['内丹', '剑格', '王丹', '枯槐', '剑骨', '玄猿', '赤炎', '蛟龙'],
          html: `
            <p class="wk-p">引仙剑「剑格」槽位可镶嵌怪物掉落的内丹（最高可升至 5 星），其中五大剑冢妖王掉落自带专属玩法特效的<b>本源王丹</b>：</p>
            <table class="wk-table">
              <thead><tr><th>本源王丹</th><th>出处妖王</th><th>专属特效</th></tr></thead>
              <tbody>
                <tr><td><b>枯槐万木王丹</b></td><td>千年枯槐妖王</td><td><b>生生不息：</b>每击回 2.8% 最大气血，回血丹药疗效 +30%</td></tr>
                <tr><td><b>幽冥剑骨王丹</b></td><td>幽冥剑骨王</td><td><b>剑骨噬甲：</b>暴击 +12%、暴伤 +25%，对妖王与精英增伤 +24%</td></tr>
                <tr><td><b>霜甲玄猿王丹</b></td><td>霜甲玄猿王</td><td><b>玄冰护罡：</b>防御 +22%、全局减伤 +12%，受击回 6% 剑意并反震寒霜</td></tr>
                <tr><td><b>赤炎焚天王丹</b></td><td>赤炎古魔尊</td><td><b>业火焚霄：</b>绝技与万剑归宗伤 +35%，挥剑 25% 概率引爆 +55% 业火剑伤</td></tr>
                <tr><td><b>太虚蛟龙王丹</b></td><td>太虚玄墨蛟龙</td><td><b>龙威破界：</b>攻血防全属性 +16%，剑意充能 +35%，稀世材料与内丹掉率 +25%</td></tr>
              </tbody>
            </table>
          `,
        },
        {
          title: '三、五行克制 & 先天八卦阵图 (55 卦点)',
          tags: ['五行', '克制', '八卦', '阵图', '飞剑法术', '合体'],
          html: `
            <div class="wk-callout">
              <b>五行相克链：</b>金 → 克 → 木 → 克 → 土 → 克 → 水 → 克 → 火 → 克 → 金（克制增伤显著，高层爬塔【五行轮转】核心破解机制）
            </div>
            <ul class="wk-list">
              <li><b>六槽本命剑诀：</b>全服共 75 门五行飞剑法术，装备至 6 枚玉简剑槽后将自动显示于底部技能画卷右侧快捷栏。</li>
              <li><b>55 点先天八卦：</b>重构为「外围基础属性卦点 + 核心流派机制卦点」长线星图，金丹期不再提前点满；踏入<b>合体境</b>后开启阴阳合璧高阶盘面。</li>
            </ul>
          `,
        },
      ],
    },
    {
      id: 'boss_tower',
      title: '妖王、爬塔与协作',
      short: '历练',
      icon: 'M12 2L4 6v6c0 5.5 3.4 10.4 8 12 4.6-1.6 8-6.5 8-12V6l-8-4z',
      summary: '多轮妖王攻坚与三榜贡献、100 层无尽试炼全 12 词缀破解与扫荡、五人协作秘境',
      sections: [
        {
          title: '一、多轮妖王攻坚战 & 职业贡献三榜',
          tags: ['妖王', '轮次', '三榜', 'T4', 'T5', '回血丹'],
          html: `
            <ul class="wk-list">
              <li><b>多轮递进攻坚：</b>每尊妖王拆分为多轮（妖兵先驱 → 精英妖将 → 领主护法 → 妖王本体），每轮独立结算战利品并补充时限；长线拉锯中合理使用<b>回血丹药</b>与护盾至关重要。</li>
              <li><b>单人独立战线：</b>妖王与无尽爬塔为独立战线不可同时双开；组队状态不会带入单人妖王本。</li>
              <li><b>稀世产出：</b>掉落 T4 妖材（玄煞妖骨/赤炎妖血/玄蛟妖鳞）、T5 妖材（赤魔妖心/太虚龙角/涅槃妖羽）、太初/混沌/劫雷核心及本源王丹。</li>
              <li><b>可折叠三榜：</b>妖王横幅内置「输出榜 / 承伤榜 / 治疗榜」，默认折叠不挡视野，点击「展开榜」查看各职业贡献定位。</li>
            </ul>
          `,
        },
        {
          title: '二、无尽试炼 · 百层爬塔与扫荡令',
          tags: ['爬塔', '无尽试炼', '扫荡', '50层', '太虚混元晶', '词缀'],
          html: `
            <ul class="wk-list">
              <li><b>百层攀登与首通奖励：</b>1F ~ 100F 逐层开放，每层均有首通嘉奖；<b>50 层首通必得「太虚混元晶 × 1」</b>，20/40/60/80/100 层额外产出护炉防爆符与稀世核心。</li>
              <li><b>扫荡令机制：</b>上限 6 枚，每 <b>12 小时</b>自动恢复 1 枚，可一键扫荡 <b>1F 至历史最高层</b>全部层数收益。</li>
            </ul>
            <table class="wk-table">
              <thead><tr><th>高层机制词缀</th><th>效果与实战破解建议</th></tr></thead>
              <tbody>
                <tr><td><b>金钟护罡</b></td><td>入场带 25% 护盾且盾在减伤 55%；打满【破势虚弱】瞬间碎盾</td></tr>
                <tr><td><b>嗜血狂噬</b></td><td>每 12 秒回血 6%；压制爆发或用破势虚弱打断回血</td></tr>
                <tr><td><b>荆棘反震</b></td><td>反弹 14% 所受伤害；叠护盾/防御/回血王丹防反死</td></tr>
                <tr><td><b>蚀骨瘴毒</b></td><td>反击附毒且回血疗效 -30%；优先护盾减伤</td></tr>
                <tr><td><b>五行轮转</b></td><td>每 15 秒切五行抗性（同系 -45%，克制 +35%）；切克制剑诀输出</td></tr>
                <tr><td><b>双生共命</b></td><td>双守卫每 14 秒互愈 8%；打满【破势】斩断连携</td></tr>
                <tr><td><b>灵傀护阵</b></td><td>70% 血唤 3 尊灵傀，未清前减伤 75%；留群体大招秒清</td></tr>
                <tr><td><b>天雷蓄力</b></td><td>每 18 秒蓄力 6 秒天雷灭杀；倒计时内打满破势打断或满盾硬吃</td></tr>
                <tr><td><b>浊灵封意</b></td><td>剑意与灵力获取 -40%；留大招在破势虚弱窗口精准爆发</td></tr>
                <tr><td><b>残血狂暴</b></td><td>35% 血以下攻势 +50%；留爆发斩杀或开盾稳血</td></tr>
                <tr><td><b>断药禁制</b></td><td>单层限服 3 颗回血丹；强检防御面板与玄岳护盾</td></tr>
                <tr><td><b>天道压制</b></td><td>每 10 秒叠天威（敌攻+10%/己伤-5%），60 秒后天劫镇杀，须速战速决</td></tr>
              </tbody>
            </table>
          `,
        },
        {
          title: '三、山海猎妖组队 & 五人协作秘境',
          tags: ['组队', '五人剑阵', '协作秘境', '助战'],
          html: `
            <ul class="wk-list">
              <li><b>山海猎妖（单刷 / 玩家组队）：</b>顶部可切换单刷与组队，野外猎妖仅支持玩家间自由组队，不含系统 AI 助战。</li>
              <li><b>协作秘境：</b>专设高阶协作副本，允许启用系统 AI 道友（群剑/爆发/治疗/护盾）自动释放技能协同攻坚，产出稀有阵图与 T4/T5 工具。</li>
            </ul>
          `,
        },
      ],
    },
    {
      id: 'dongfu',
      title: '洞府九艺与日程',
      short: '洞府',
      icon: 'M3 10.5L12 4l9 6.5M5 10.5V19h14v-8.5M9.5 19v-5h5v5',
      summary: '日程排期、五艺采集、四司制造与洞府产出规则全览',
      sections: [
        {
          title: '一、洞府四大分页结构',
          tags: ['日程', '五艺', '四司', '开炉', '智能排期'],
          html: `
            <div class="wk-grid-2">
              <div class="wk-mini-card">
                <strong>1. 日程（智能作息排期）</strong>
                <p>支持一键智能自动排期，根据境界与库存自动规划采集/炼丹/猎妖顺序，摸鱼老板键内亦可随时微调。</p>
              </div>
              <div class="wk-mini-card">
                <strong>2. 五艺（采矿/伐木/采药/垂钓/寻宝）</strong>
                <p>采集基础灵材与天材地宝，产物直接归入行囊/仓库；满配对应高阶工具可大幅提速并拉升宝品/仙品产出率。</p>
              </div>
              <div class="wk-mini-card">
                <strong>3. 四司（炼丹/锻器/炼金/灵膳）</strong>
                <p>炼制破境丹、回血丹、各阶套装与采集工具、符纸及战前灵膳；成品品质受技艺等级、工坊等级与投入材料品级共同影响。</p>
              </div>
              <div class="wk-mini-card">
                <strong>4. 开炉（天地神兵专属）</strong>
                <p>独立于常规四司，专攻灵引升品与冲击全服唯一天地级神兵。</p>
              </div>
            </div>
          `,
        },
      ],
    },
    {
      id: 'sect',
      title: '宗门与全服榜单',
      short: '宗门',
      icon: 'M4 19h16M6 19V10M12 19V10M18 19V10M3 10l9-6 9 6H3z',
      summary: '四大宗门大殿、退宗保留的四大心法、动态收购捐献与全服排行榜',
      sections: [
        {
          title: '一、四大宗门大殿（全宗共享 · 最高 10 级）',
          tags: ['聚灵大殿', '藏剑阁', '百艺堂', '宗门宝库', '俸禄'],
          html: `
            <table class="wk-table">
              <thead><tr><th>宗门大殿</th><th>每级加成（满级 10 级）</th></tr></thead>
              <tbody>
                <tr><td><b>聚灵大殿</b></td><td>全宗修炼速率 +3%/级（满级 +30%）</td></tr>
                <tr><td><b>藏剑阁</b></td><td>全宗攻击与气血 +2.5%/级（满级 +25%）</td></tr>
                <tr><td><b>百艺堂</b></td><td>全宗采掘/炼丹/锻器提速 +3%/级（满级 +30%）</td></tr>
                <tr><td><b>宗门宝库</b></td><td>每日宗门俸禄额外 +12%/级（满级 +120%）</td></tr>
              </tbody>
            </table>
          `,
        },
        {
          title: '二、镇宗主修功法 & 四大基础心法',
          tags: ['镇宗主修', '宗门心法', '青云御剑诀', '丹霞九转真经', '天工玄火铸典'],
          html: `
            <p class="wk-p">宗门功法统一在<b>「修行 → 功法」</b>页消耗本宗贡献研习（最高 10 级）：</p>
            <ul class="wk-list">
              <li><b>独门镇宗主修（6 大流派 · 换宗切换）：</b>六大古宗各有专属镇宗功法，自创宗门亦可任选其一作为主修（宗主可耗 500 宗门底蕴改定）。仅当前所属宗门的镇宗主修生效，转宗后自动切换为新宗主修。</li>
              <li><b>四大基础心法（退宗永久保留）：</b>青云引气诀（修为 +2%/级）、斩妖剑心诀（攻击 +2%/级）、玄罡护体诀（气血防御 +2.5%/级）、天工巧手诀（百艺 +2.5%/级）。</li>
            </ul>
          `,
        },
        {
          title: '三、宗门治理、贡献独立与全服榜单',
          tags: ['治理', '门槛', '审批', '禅让', '退宗', '排行榜'],
          html: `
            <ul class="wk-list">
              <li><b>拜入前预览：</b>在「诸宗名录」点击任意宗门名称，可先查看其镇宗主修功法、灵殿等级、现任宗主及入宗门槛后再择宗拜入。</li>
              <li><b>宗主治理权限：</b>宗主可设最低境界/战力门槛与「自由加入 / 需审批」模式，审批拜山帖，任免副宗主（至多 2 位）与护法长老（至多 4 位），逐出弟子或<b>二次确认禅让宗主</b>。</li>
              <li><b>分宗独立贡献：</b>退宗或改投他宗时本宗贡献与职务清零（宗主门下有同门时须先禅让方可退宗，仅剩一人可二次确认解散归隐）。</li>
              <li><b>全服排行：</b>电脑端位于右侧导航「排行」，手机端位于「设置」页内，收录境界、战力、神兵、百艺与宗门盛况。</li>
            </ul>
          `,
        },
      ],
    },
  ];

  const WIKI_CSS = `
/* sw205 · 山海百科 / 仙途典籍 (Song-Ink Wiki) */
#ink-wiki-overlay {
  position: fixed;
  inset: 0;
  z-index: 1200;
  background: rgba(20, 17, 13, 0.56);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 18px;
  box-sizing: border-box;
  font-family: "PingFang SC", "Microsoft YaHei", "Noto Sans SC", system-ui, -apple-system, sans-serif;
}
#ink-wiki-overlay[hidden] { display: none !important; }

.wk-shell {
  width: min(940px, 100%);
  height: min(82vh, 720px);
  max-height: 92vh;
  background: linear-gradient(180deg, #fcf9f1 0%, #f3ecdc 100%);
  border: 1.5px solid #2b251d;
  border-radius: 10px;
  box-shadow: 0 22px 60px rgba(14, 12, 9, 0.42), inset 0 1px 0 rgba(255, 254, 249, 0.94);
  display: flex;
  flex-direction: column;
  overflow: hidden;
  color: #1f1b16;
}

.wk-head {
  flex: 0 0 auto;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 12px 16px;
  background: linear-gradient(180deg, #f8f2e4 0%, #ede3ce 100%);
  border-bottom: 1px solid rgba(43, 37, 29, 0.18);
}

.wk-brand {
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
}

.wk-seal {
  width: 34px;
  height: 34px;
  border-radius: 6px;
  background: linear-gradient(180deg, #b53526 0%, #8f2318 100%);
  color: #fffaf0;
  font-size: 16px;
  font-weight: 800;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  box-shadow: 0 2px 6px rgba(143, 35, 24, 0.3);
}

.wk-title-wrap {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.wk-title-wrap h2 {
  margin: 0;
  font-size: 16px;
  font-weight: 800;
  color: #1c1813;
  letter-spacing: 0.4px;
  white-space: nowrap;
}

.wk-title-wrap span {
  font-size: 11px;
  color: #655b4b;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.wk-head-right {
  display: flex;
  align-items: center;
  gap: 8px;
  flex: 1 1 auto;
  justify-content: flex-end;
  min-width: 0;
}

.wk-search-wrap {
  position: relative;
  flex: 0 1 260px;
  min-width: 120px;
}

.wk-search-wrap input {
  width: 100%;
  height: 32px;
  padding: 0 28px 0 11px;
  border-radius: 99px;
  border: 1px solid rgba(43, 37, 29, 0.28);
  background: #fffdf8;
  color: #1f1b16;
  font-size: 12px;
  box-sizing: border-box;
  outline: none;
}

.wk-search-wrap input:focus {
  border-color: #255d4f;
  box-shadow: 0 0 0 2px rgba(37, 93, 79, 0.14);
}

.wk-search-clear {
  position: absolute;
  right: 7px;
  top: 50%;
  transform: translateY(-50%);
  border: none;
  background: transparent;
  color: #7c7262;
  font-size: 14px;
  cursor: pointer;
  padding: 2px 4px;
  line-height: 1;
}

.wk-close-btn {
  width: 32px;
  height: 32px;
  border-radius: 6px;
  border: 1px solid rgba(43, 37, 29, 0.24);
  background: #fffdf8;
  color: #2b251d;
  font-size: 18px;
  font-weight: 700;
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.wk-close-btn:hover {
  background: #231f1a;
  color: #faf3e4;
}

.wk-body {
  flex: 1 1 auto;
  min-height: 0;
  display: flex;
  overflow: hidden;
}

.wk-nav {
  width: 176px;
  flex: 0 0 176px;
  background: rgba(236, 228, 210, 0.62);
  border-right: 1px solid rgba(43, 37, 29, 0.14);
  padding: 10px 8px;
  display: flex;
  flex-direction: column;
  gap: 4px;
  overflow-y: auto;
}

.wk-nav-btn {
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;
  padding: 8px 10px;
  border-radius: 6px;
  border: 1px solid transparent;
  background: transparent;
  color: #3a3329;
  font-size: 12.5px;
  font-weight: 700;
  text-align: left;
  cursor: pointer;
  transition: background-color 0.12s ease, border-color 0.12s ease, color 0.12s ease;
}

.wk-nav-btn svg {
  width: 16px;
  height: 16px;
  flex-shrink: 0;
  opacity: 0.78;
}

.wk-nav-btn:hover {
  background: rgba(255, 253, 247, 0.85);
  border-color: rgba(43, 37, 29, 0.16);
  color: #1c1813;
}

.wk-nav-btn.is-active {
  background: linear-gradient(180deg, #27221c 0%, #191612 100%);
  color: #faf3e4;
  border-color: #191612;
  box-shadow: 0 2px 8px rgba(20, 17, 13, 0.22);
}

.wk-nav-btn.is-active svg {
  opacity: 1;
  color: #e6ba58;
}

.wk-main {
  flex: 1 1 auto;
  min-width: 0;
  overflow-y: auto;
  padding: 16px 20px 26px;
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.wk-hero-banner {
  padding: 12px 14px;
  border-radius: 8px;
  background: linear-gradient(135deg, rgba(37, 93, 79, 0.10) 0%, rgba(255, 253, 247, 0.92) 70%);
  border: 1px solid rgba(37, 93, 79, 0.26);
  border-left: 3.5px solid #255d4f;
}

.wk-hero-banner h3 {
  margin: 0 0 4px;
  font-size: 15.5px;
  font-weight: 800;
  color: #163f35;
}

.wk-hero-banner p {
  margin: 0;
  font-size: 12px;
  color: #4c4539;
  line-height: 1.5;
}

.wk-sec {
  background: rgba(255, 253, 248, 0.92);
  border: 1px solid rgba(140, 120, 86, 0.34);
  border-radius: 8px;
  padding: 13px 15px;
  box-shadow: 0 2px 6px rgba(20, 17, 13, 0.05);
}

.wk-sec-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin-bottom: 9px;
  padding-bottom: 6px;
  border-bottom: 1px dashed rgba(140, 120, 86, 0.32);
}

.wk-sec-head h4 {
  margin: 0;
  font-size: 13.5px;
  font-weight: 800;
  color: #1f1b16;
}

.wk-sec-cat {
  font-size: 10.5px;
  font-weight: 700;
  color: #255d4f;
  background: rgba(37, 93, 79, 0.10);
  padding: 2px 7px;
  border-radius: 99px;
  flex-shrink: 0;
}

.wk-p {
  margin: 0 0 8px;
  font-size: 12.5px;
  line-height: 1.6;
  color: #363028;
}

.wk-list {
  margin: 0;
  padding-left: 18px;
  display: flex;
  flex-direction: column;
  gap: 6px;
  font-size: 12.5px;
  line-height: 1.58;
  color: #302a22;
}

.wk-list li b { color: #191612; }

.wk-callout {
  padding: 8px 11px;
  margin-bottom: 10px;
  border-radius: 6px;
  background: rgba(181, 53, 38, 0.08);
  border: 1px solid rgba(181, 53, 38, 0.25);
  color: #7d1f15;
  font-size: 12px;
  line-height: 1.5;
}

.wk-flow {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px;
  margin-bottom: 10px;
}

.wk-flow span {
  flex: 1 1 120px;
  padding: 7px 9px;
  border-radius: 6px;
  background: #f5efe0;
  border: 1px solid rgba(140, 120, 86, 0.36);
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.wk-flow span b { font-size: 12px; color: #1c1813; }
.wk-flow span small { font-size: 10.5px; color: #5b5245; }
.wk-flow i { font-style: normal; font-weight: 800; color: #8c754d; }

.wk-grid-2 {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px;
}

.wk-mini-card {
  padding: 9px 11px;
  border-radius: 6px;
  background: #f8f3e7;
  border: 1px solid rgba(140, 120, 86, 0.30);
}

.wk-mini-card strong {
  display: block;
  font-size: 12.5px;
  color: #1d4e41;
  margin-bottom: 4px;
}

.wk-mini-card p {
  margin: 0;
  font-size: 11.5px;
  line-height: 1.55;
  color: #463f35;
}

.wk-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 12px;
  line-height: 1.48;
}

.wk-table th,
.wk-table td {
  padding: 6px 8px;
  border-bottom: 1px solid rgba(140, 120, 86, 0.22);
  text-align: left;
  vertical-align: top;
}

.wk-table th {
  font-weight: 800;
  color: #4b4336;
  background: rgba(235, 226, 208, 0.55);
  white-space: nowrap;
}

.wk-table code {
  padding: 1px 5px;
  border-radius: 3px;
  background: rgba(35, 31, 26, 0.09);
  font-family: ui-monospace, SFMono-Regular, Consolas, monospace;
  font-size: 11px;
  color: #1f1b16;
}

.wk-q {
  display: inline-block;
  padding: 1px 5px;
  border-radius: 3px;
  font-weight: 800;
  font-size: 11px;
}
.wk-q.q0 { background: #ece8df; color: #5b554a; }
.wk-q.q1 { background: #e1f1e9; color: #206349; }
.wk-q.q2 { background: #e0edf7; color: #1f5c8a; }
.wk-q.q3 { background: #efe4f7; color: #6e3694; }
.wk-q.q4 { background: #f8ecd5; color: #9c5b14; }
.wk-q.q5 { background: #fbe3df; color: #ad2518; border: 1px solid rgba(173, 37, 24, 0.35); }

.wk-empty {
  text-align: center;
  padding: 36px 16px;
  color: #6b6152;
  font-size: 13px;
}

/* Mobile Settings Entry Card */
.wk-settings-card {
  margin-top: 10px;
}
.wk-set-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin: 8px 0 10px;
}
.wk-set-chip {
  border: 1px solid rgba(140, 120, 86, 0.44);
  background: linear-gradient(180deg, #fffdf8 0%, #f1e9d7 100%);
  color: #2b251d;
  border-radius: 99px;
  padding: 4px 10px;
  font-size: 11.5px;
  font-weight: 700;
  cursor: pointer;
}
.wk-set-chip:active {
  background: #231f1a;
  color: #faf3e4;
}

/* PC Right-Rail Wiki Tab Accent */
body.web-world-body #web-right-nav-dock .web-drawer-tab[data-wiki-btn="1"] .web-tab-ico {
  color: #7c4d1e;
}
body.web-world-body #web-right-nav-dock .web-drawer-tab[data-wiki-btn="1"].is-active .web-tab-ico {
  color: #f6d58e;
}

/* Responsive Mobile & Small Tablet Layout */
@media (max-width: 720px) {
  #ink-wiki-overlay {
    padding: 0;
  }
  .wk-shell {
    width: 100%;
    height: 100%;
    max-height: 100%;
    border-radius: 0;
    border: none;
  }
  .wk-head {
    flex-wrap: wrap;
    padding: 10px 12px;
    gap: 8px;
  }
  .wk-title-wrap span { display: none; }
  .wk-head-right {
    flex: 1 0 100%;
    order: 3;
  }
  .wk-search-wrap {
    flex: 1 1 auto;
  }
  .wk-body {
    flex-direction: column;
  }
  .wk-nav {
    width: auto;
    flex: 0 0 auto;
    flex-direction: row;
    border-right: none;
    border-bottom: 1px solid rgba(43, 37, 29, 0.14);
    padding: 7px 10px;
    gap: 6px;
    overflow-x: auto;
    overflow-y: hidden;
  }
  .wk-nav-btn {
    width: auto;
    flex: 0 0 auto;
    padding: 6px 10px;
    font-size: 12px;
    white-space: nowrap;
  }
  .wk-nav-btn svg { display: none; }
  .wk-main {
    padding: 12px 12px 24px;
  }
  .wk-grid-2 {
    grid-template-columns: 1fr;
  }
  .wk-table {
    font-size: 11.5px;
  }
  .wk-table th, .wk-table td {
    padding: 5px 6px;
  }
}
`;

  let activeCatId = 'start';
  let searchQuery = '';
  let overlayEl = null;

  function injectStyles() {
    if (document.getElementById('ink-wiki-style')) return;
    const style = document.createElement('style');
    style.id = 'ink-wiki-style';
    style.textContent = WIKI_CSS;
    document.head.appendChild(style);
  }

  function escHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function ensureOverlay() {
    if (overlayEl && document.body.contains(overlayEl)) return overlayEl;
    injectStyles();
    const wrap = document.createElement('div');
    wrap.id = 'ink-wiki-overlay';
    wrap.hidden = true;
    wrap.setAttribute('role', 'dialog');
    wrap.setAttribute('aria-modal', 'true');
    wrap.setAttribute('aria-label', '墨鱼修仙·山海百科');
    wrap.innerHTML = `
      <div class="wk-shell">
        <div class="wk-head">
          <div class="wk-brand">
            <span class="wk-seal">典</span>
            <div class="wk-title-wrap">
              <h2>山海百科 · 仙途典籍</h2>
              <span>全系统机制速查 · 境界 / 装备 / 天地开炉 / 爬塔词缀 / 妖王王丹 / 九艺宗门</span>
            </div>
          </div>
          <div class="wk-head-right">
            <button type="button" class="btn-ink btn-xs" id="wk-replay-intro-btn" title="全屏重温《凡胎得剑·墨石八卦》开篇序幕" style="white-space:nowrap;flex-shrink:0;">重温序幕</button>
            <div class="wk-search-wrap">
              <input type="text" id="wk-search-input" placeholder="搜关键词：天地级 / 防爆符 / 朱砂 / 王丹 / 金钟..." autocomplete="off">
              <button type="button" class="wk-search-clear" id="wk-search-clear" hidden aria-label="清除搜索">×</button>
            </div>
            <button type="button" class="wk-close-btn" id="wk-close-btn" aria-label="关闭百科">×</button>
          </div>
        </div>
        <div class="wk-body">
          <nav class="wk-nav" id="wk-nav" aria-label="百科分类"></nav>
          <main class="wk-main" id="wk-main"></main>
        </div>
      </div>
    `;
    document.body.appendChild(wrap);
    overlayEl = wrap;

    wrap.addEventListener('click', (e) => {
      if (e.target === wrap) close();
    });
    wrap.querySelector('#wk-close-btn').addEventListener('click', close);
    wrap.querySelector('#wk-replay-intro-btn')?.addEventListener('click', () => {
      close();
      if (root.InkIntroCinema && typeof root.InkIntroCinema.play === 'function') {
        root.InkIntroCinema.play();
      }
    });
    const input = wrap.querySelector('#wk-search-input');
    const clearBtn = wrap.querySelector('#wk-search-clear');
    input.addEventListener('input', () => {
      searchQuery = input.value.trim();
      clearBtn.hidden = !searchQuery;
      renderContent();
    });
    clearBtn.addEventListener('click', () => {
      input.value = '';
      searchQuery = '';
      clearBtn.hidden = true;
      renderContent();
      input.focus();
    });
    return wrap;
  }

  function renderNav() {
    const nav = overlayEl && overlayEl.querySelector('#wk-nav');
    if (!nav) return;
    nav.innerHTML = WIKI_DATA.map((cat) => `
      <button type="button" class="wk-nav-btn ${!searchQuery && activeCatId === cat.id ? 'is-active' : ''}" data-wk-cat="${cat.id}">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${cat.icon}"/></svg>
        <span>${escHtml(cat.title)}</span>
      </button>
    `).join('');
    nav.querySelectorAll('[data-wk-cat]').forEach((btn) => {
      btn.addEventListener('click', () => {
        activeCatId = btn.getAttribute('data-wk-cat') || 'start';
        searchQuery = '';
        const inp = overlayEl.querySelector('#wk-search-input');
        const clr = overlayEl.querySelector('#wk-search-clear');
        if (inp) inp.value = '';
        if (clr) clr.hidden = true;
        renderNav();
        renderContent();
        const main = overlayEl.querySelector('#wk-main');
        if (main) main.scrollTop = 0;
      });
    });
  }

  function renderContent() {
    const main = overlayEl && overlayEl.querySelector('#wk-main');
    if (!main) return;
    const q = searchQuery.toLowerCase();
    if (q) {
      const matched = [];
      for (let i = 0; i < WIKI_DATA.length; i++) {
        const cat = WIKI_DATA[i];
        for (let j = 0; j < cat.sections.length; j++) {
          const sec = cat.sections[j];
          const plain = `${cat.title} ${cat.summary} ${sec.title} ${(sec.tags || []).join(' ')} ${sec.html.replace(/<[^>]+>/g, ' ')}`.toLowerCase();
          if (plain.indexOf(q) >= 0) {
            matched.push({ cat, sec });
          }
        }
      }
      if (!matched.length) {
        main.innerHTML = `<div class="wk-empty">未在山海典籍中检索到「<b>${escHtml(searchQuery)}</b>」，可尝试搜索：渡劫、防爆符、天地级、王丹、爬塔、朱砂、宗门。</div>`;
        return;
      }
      main.innerHTML = `
        <div class="wk-hero-banner">
          <h3>检索「${escHtml(searchQuery)}」· 共找到 ${matched.length} 条相关典籍</h3>
          <p>点击左侧任意目录或清除搜索框可返回完整章节浏览。</p>
        </div>
        ${matched.map(({ cat, sec }) => `
          <article class="wk-sec">
            <div class="wk-sec-head">
              <h4>${escHtml(sec.title)}</h4>
              <span class="wk-sec-cat">${escHtml(cat.title)}</span>
            </div>
            ${sec.html}
          </article>
        `).join('')}
      `;
      return;
    }

    const cat = WIKI_DATA.find((c) => c.id === activeCatId) || WIKI_DATA[0];
    main.innerHTML = `
      <div class="wk-hero-banner">
        <h3>${escHtml(cat.title)}</h3>
        <p>${escHtml(cat.summary)}</p>
      </div>
      ${cat.sections.map((sec) => `
        <article class="wk-sec">
          <div class="wk-sec-head">
            <h4>${escHtml(sec.title)}</h4>
          </div>
          ${sec.html}
        </article>
      `).join('')}
    `;
  }

  function syncPcButtonActive(isOpen) {
    const btn = document.querySelector('#web-right-nav-dock [data-wiki-btn="1"]');
    if (btn) btn.classList.toggle('is-active', Boolean(isOpen));
  }

  function open(catId, query) {
    const el = ensureOverlay();
    if (catId && WIKI_DATA.some((c) => c.id === catId)) {
      activeCatId = catId;
    }
    searchQuery = typeof query === 'string' ? query.trim() : '';
    const inp = el.querySelector('#wk-search-input');
    const clr = el.querySelector('#wk-search-clear');
    if (inp) inp.value = searchQuery;
    if (clr) clr.hidden = !searchQuery;
    el.hidden = false;
    renderNav();
    renderContent();
    syncPcButtonActive(true);
  }

  function close() {
    if (overlayEl) overlayEl.hidden = true;
    syncPcButtonActive(false);
  }

  function toggle(catId) {
    if (overlayEl && !overlayEl.hidden) close();
    else open(catId);
  }

  // 1. PC 大世界：在右侧导航栏「排行」后面自动挂载独立「百科」按钮（快捷键 8）
  function mountPcRightRail() {
    if (!document.body || !document.body.classList.contains('web-world-body')) return;
    const dock = document.getElementById('web-right-nav-dock');
    if (!dock || dock.querySelector('[data-wiki-btn="1"]')) return;
    injectStyles();

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'web-drawer-tab';
    btn.setAttribute('data-wiki-btn', '1');
    btn.title = '山海百科 Wiki (8)';
    btn.innerHTML = `
      <kbd class="web-tab-key">8</kbd>
      <span class="web-tab-ico" aria-hidden="true">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">
          <path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v16H6.5A2.5 2.5 0 0 0 4 21.5V5.5z"/>
          <path d="M6.5 19H20v2H6.5A2.5 2.5 0 0 1 4 18.5"/>
          <path d="M8.5 7.5h7M8.5 11h7M8.5 14.5h4.5"/>
        </svg>
      </span>
      <span class="web-tab-lbl">百科</span>
    `;
    btn.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      toggle();
    });

    const rankBtn = dock.querySelector('[data-drawer="rank"]');
    if (rankBtn && rankBtn.nextSibling) {
      dock.insertBefore(btn, rankBtn.nextSibling);
    } else {
      dock.appendChild(btn);
    }
  }

  // 2. 手机轻量版：在「设置」页面 (#pane-settings) 内挂载「山海百科 · 仙途典籍」入口卡片
  function ensureMobileSettingsCard() {
    if (!document.body || document.body.classList.contains('web-world-body')) return;
    const pane = document.getElementById('pane-settings');
    if (!pane || !pane.children.length) return;
    if (pane.querySelector('#wk-mobile-settings-card')) return;
    injectStyles();

    const card = document.createElement('div');
    card.id = 'wk-mobile-settings-card';
    card.className = 'ink-card settings-card wk-settings-card';
    card.innerHTML = `
      <div class="v-card-head">
        <span class="v-card-title"><span>📖 山海百科 · 仙途典籍 (Wiki)</span></span>
        <span class="v-pill">9 大专题</span>
      </div>
      <div style="font-size:12px;color:#5a5143;line-height:1.5;margin-bottom:6px;">
        收录境界渡劫、装备品阶与品质、天地开炉及防爆符、百层爬塔 12 词缀、五大妖王本源王丹、洞府九艺与宗门全图鉴，支持关键词全文检索。
      </div>
      <div class="wk-set-chips">
        <button type="button" class="wk-set-chip" data-wk-open="start">新手与FAQ</button>
        <button type="button" class="wk-set-chip" data-wk-open="realms">境界渡劫</button>
        <button type="button" class="wk-set-chip" data-wk-open="gear">品阶品质</button>
        <button type="button" class="wk-set-chip" data-wk-open="furnace">开炉防爆</button>
        <button type="button" class="wk-set-chip" data-wk-open="sword">王丹八卦</button>
        <button type="button" class="wk-set-chip" data-wk-open="boss_tower">妖王爬塔</button>
        <button type="button" class="wk-set-chip" data-wk-open="dongfu">洞府九艺</button>
        <button type="button" class="wk-set-chip" data-wk-open="sect">宗门心法</button>
      </div>
      <div style="display:flex;gap:6px;">
        <button type="button" class="btn-ink is-primary" data-wk-open="start" style="flex:1;">翻阅山海百科全书 →</button>
        <button type="button" class="btn-ink" data-wk-replay-intro="1" style="flex-shrink:0;">重温序幕</button>
      </div>
    `;
    card.addEventListener('click', (e) => {
      if (e.target.closest('[data-wk-replay-intro]')) {
        if (root.InkIntroCinema && typeof root.InkIntroCinema.play === 'function') {
          root.InkIntroCinema.play();
        }
        return;
      }
      const t = e.target.closest('[data-wk-open]');
      if (!t) return;
      open(t.getAttribute('data-wk-open') || 'start');
    });

    // 紧接第一张设置主卡下方插入，确保玩家进入设置页一眼可见
    if (pane.children.length >= 1) {
      pane.insertBefore(card, pane.children[1] || null);
    } else {
      pane.appendChild(card);
    }
  }

  function observeMobileSettings() {
    if (!document.body || document.body.classList.contains('web-world-body')) return;
    const pane = document.getElementById('pane-settings');
    if (!pane) return;
    ensureMobileSettingsCard();
    const obs = new MutationObserver(() => {
      ensureMobileSettingsCard();
    });
    obs.observe(pane, { childList: true });
  }

  function bindGlobalKeys() {
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && overlayEl && !overlayEl.hidden) {
        e.preventDefault();
        e.stopPropagation();
        close();
        return;
      }
      if (e.key === '8' && !e.ctrlKey && !e.metaKey && !e.altKey && document.body.classList.contains('web-world-body')) {
        const tag = (document.activeElement && document.activeElement.tagName || '').toLowerCase();
        if (tag === 'input' || tag === 'textarea' || tag === 'select' || (document.activeElement && document.activeElement.isContentEditable)) return;
        e.preventDefault();
        toggle();
      }
    }, true);
  }

  function boot() {
    mountPcRightRail();
    observeMobileSettings();
    bindGlobalKeys();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }

  root.InkWiki = {
    __ver: 'sw205',
    open,
    close,
    toggle,
    categories: WIKI_DATA.map((c) => ({ id: c.id, title: c.title })),
  };
})(window);
