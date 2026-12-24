/* global hexo */
'use strict';

const SITE = 'https://clashnote.blog';
const subLib = require('../lib/subscription');
const KNOWN_REGIONS = ['香港', '台湾', '日本', '新加坡', '美国', '韩国', '马来西亚', '越南', '菲律宾', '泰国', '印度', '英国', '法国', '德国', '阿根廷', '土耳其', '巴西'];

function strip(html, max) {
  const t = String(html || '').replace(/<script[\s\S]*?<\/script>/gi, ' ').replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'")
    .replace(/\s+/g, ' ').trim();
  return max ? t.slice(0, max) : t;
}

// 站点时区下的「今天」（YYYY-MM-DD），用于过滤 sitemap 里的未来日期
function todayIn(tz) {
  try {
    const parts = new Intl.DateTimeFormat('en-US', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(new Date());
    const get = t => parts.find(p => p.type === t).value;
    return `${get('year')}-${get('month')}-${get('day')}`;
  } catch (e) {
    return new Date().toISOString().slice(0, 10);
  }
}

// 把 moment 对象、Date 或 'YYYY-MM-DD…' 字符串统一成 YYYY-MM-DD；无法识别时返回 undefined
function ymd(d) {
  if (!d) return undefined;
  let s = '';
  if (typeof d === 'string') s = d.trim().slice(0, 10);
  else if (typeof d.format === 'function') s = d.format('YYYY-MM-DD');
  else if (d instanceof Date && !Number.isNaN(d.getTime())) s = d.toISOString().slice(0, 10);
  return /^\d{4}-\d{2}-\d{2}$/.test(s) ? s : undefined;
}

function lite(a) {
  const text = [a.regions, a.regionCounts].join(' ');
  const regions = KNOWN_REGIONS.filter(r => text.includes(r));
  const lt = [a.lineTypeText, a.lineDetail].join(' ');
  const lines = ['IEPL', 'IPLC', 'BGP'].filter(k => lt.includes(k));
  const cyc = a.plans.cycle.filter(p => !p.limited);
  return {
    id: a.id, rank: a.rank, slug: a.slug, name: a.name, aliases: a.aliases,
    url: `/airports/${a.slug}/`,
    regions, lines,
    nodeText: a.regions,
    minMonthly: a.derived.minMonthly,
    maxMonthlyGB: a.derived.maxMonthlyGB,
    devices: a.devices,
    multiplier: a.multiplier,
    nativeIp: a.nativeIp, residentialIp: a.residentialIp,
    coupon: a.coupon,
    plans: cyc.map(p => ({ name: p.name, gb: p.trafficGB, prices: p.prices, perGbMonthly: p.perGbMonthly || null })),
    hasOneTime: a.plans.onetime.length > 0,
    sourceFile: a.sourceFile,
  };
}

hexo.extend.generator.register('clashnote-routes', function (locals) {
  const data = locals.data || {};
  const airports = data.airports || [];
  const subOv = data.subscription || {};
  // 对比工具用的订阅资格摘要：只输出可公开的状态文字，不输出凭证位置
  const subLite = a => {
    const s = subLib.subInfo(a, subOv[a.slug] || {});
    return { availability: s.availability, evidenceStatus: s.evidenceStatus, verified: s.verified, statusLine: s.statusLine, minPayLabel: s.minPayLabel, sourceLabel: s.sourceLabel, verifiedLabel: s.verifiedLabel, channelLabel: s.channelLabel };
  };
  const editorial = data.editorial || {};
  const nAir = airports.length; // 标题与描述里的「N 家」由数据计算，不写死
  const routes = [];

  routes.push({
    path: 'airports/index.html', layout: ['airports'],
    data: {
      title: '机场推荐：17 家机场资料库', path: 'airports/', type: 'airports',
      seoTitle: `${nAir} 家机场订阅资料库：套餐价格、节点与线路 | Clash Note`,
      description: `按固定编辑顺序整理 ${nAir} 家机场订阅的套餐价格、月流量、节点地区与线路类型，并附 Clash 订阅获取指引（是否提供以各家客服答复为准）；数据来自各品牌提供的资料，可按地区、预算和线路筛选。`,
    },
  });

  airports.forEach((a, i) => {
    const ed = editorial[a.slug] || {};
    routes.push({
      path: `airports/${a.slug}/index.html`, layout: ['airport'],
      data: {
        title: ed.h1 || `${a.name}：套餐、节点与 Clash 订阅获取指引`,
        seoTitle: ed.seoTitle || `${a.name}套餐、节点与 Clash 订阅获取指引 | Clash Note`,
        description: ed.seoDesc || `${a.name}的节点地区、线路、套餐价格整理，附 Clash 订阅获取指引。`,
        path: `airports/${a.slug}/`, type: 'airport',
        airport: a, ed,
        prevA: airports[i - 1] || null, nextA: airports[i + 1] || null,
      },
    });
  });

  routes.push({
    path: 'compare/index.html', layout: ['compare'],
    data: {
      title: '机场套餐对比', path: 'compare/', type: 'compare',
      seoTitle: `机场套餐价格对比：${nAir} 家月付、年付与流量包对照 | Clash Note`,
      description: `把 ${nAir} 家机场的月付、年付与不限时流量包价格分三张静态表对照列出，也可选 2–4 家并排比较；缺失数据明确标注，品牌资料未标注日期，实际价格以官网结算页为准。`,
    },
  });

  routes.push({
    path: 'data/airports.json',
    data: JSON.stringify(airports.map(a => Object.assign(lite(a), { sub: subLite(a) }))),
  });

  routes.push({
    path: '404.html', layout: ['404'],
    data: { title: '页面未找到', path: '404.html', noindex: true, type: '404', description: '你访问的页面不存在，可使用搜索或返回首页。' },
  });

  // ---------- 搜索索引 ----------
  const index = [];
  locals.posts.forEach(p => {
    index.push({
      t: p.title, u: '/' + p.path.replace(/index\.html$/, ''), c: '教程',
      s: p.description || strip(p.excerpt || p.content, 120),
      k: [].concat(p.tags.map(t => t.name), p.categories.map(c => c.name), p.keywords || []).join(' '),
      b: strip(p.content, 900),
    });
  });
  const pageMeta = {
    'tutorials/': 'Clash 教程目录 新手入门 学习路径', 'clients/': '客户端下载 Windows macOS Android iOS Clash Verge Rev FlClash',
    'troubleshooting/': '故障排查 报错 401 403 404 超时 没有节点', 'wiki/': 'Mihomo 知识库 YAML DNS TUN 规则',
    'about/': '关于 编辑原则 数据来源 商业链接披露', 'privacy/': '隐私 数据处理 本地存储', 'faq/': '常见问题 FAQ',
    'speedtests/': '节点测速 测速方法 延迟 下载 凭证',
  };
  locals.pages.forEach(p => {
    const key = p.path.replace(/index\.html$/, '');
    if (pageMeta[key]) index.push({ t: p.title, u: '/' + key, c: '栏目', s: p.description || '', k: pageMeta[key], b: strip(p.content, 600) });
  });
  index.push({ t: '机场推荐：17 家机场资料库', u: '/airports/', c: '机场', s: '17 家机场固定顺序目录，可按地区、预算、线路筛选。', k: '机场推荐 机场列表 筛选', b: '' });
  index.push({ t: '机场套餐对比', u: '/compare/', c: '机场', s: '2–4 家机场并排比较价格、流量与线路。', k: '套餐对比 比较 价格', b: '' });
  airports.forEach(a => {
    const l = lite(a);
    index.push({
      t: `${a.name}${a.englishName ? '（' + a.englishName + '）' : ''}`, u: `/airports/${a.slug}/`, c: '机场',
      s: ((editorial[a.slug] || {}).intro) || a.positioning || '', k: [a.name, ...(a.aliases || []), a.regions, l.lines.join(' '), a.coupon ? a.coupon.code : ''].join(' '),
      b: [a.advantage, a.audience, a.lineTypeText].filter(Boolean).join(' '),
    });
  });
  (data.faq || []).forEach(g => (g.items || []).forEach(it => {
    index.push({ t: it.q, u: `/faq/#${it.id}`, c: 'FAQ', s: strip(it.a, 110), k: g.title, b: strip(it.a, 400) });
  }));
  routes.push({ path: 'search.json', data: JSON.stringify(index) });

  // ---------- sitemap.xml ----------
  // lastmod 只用人工维护的日期：文章取 front matter 的 updated / date，栏目页取 front matter 的 updated，
  // 机场列表、套餐对比与各机场详情页取 _config.yml 的 airports_updated。
  // 不回退到文件系统时间（CI 上等于构建时间）；晚于构建当天（站点时区）的日期一律不输出。
  const urls = [];
  const today = todayIn(hexo.config.timezone || 'Asia/Shanghai');
  const lastmodOf = d => { const s = ymd(d); return s && s <= today ? s : undefined; };
  const add = (loc, lastmod) => urls.push({ loc, lastmod });
  const airportsDate = lastmodOf(hexo.config.airports_updated);
  const pageDate = {};
  locals.pages.forEach(p => { pageDate[p.path.replace(/index\.html$/, '')] = lastmodOf(p.updated); });
  add('/', locals.posts.toArray().map(p => lastmodOf(p.updated || p.date)).filter(Boolean).sort().pop());
  Object.keys(pageMeta).forEach(k => add('/' + k, pageDate[k]));
  add('/airports/', airportsDate); add('/compare/', airportsDate);
  airports.forEach(a => add(`/airports/${a.slug}/`, airportsDate));
  locals.posts.forEach(p => add('/' + p.path.replace(/index\.html$/, ''), lastmodOf(p.updated || p.date)));
  const xml = '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
    urls.map(u => `  <url><loc>${SITE}${u.loc}</loc>${u.lastmod ? `<lastmod>${u.lastmod}</lastmod>` : ''}</url>`).join('\n') + '\n</urlset>\n';
  routes.push({ path: 'sitemap.xml', data: xml });

  return routes;
});
