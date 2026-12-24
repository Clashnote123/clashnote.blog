// 将 raw-data/*.md（17 家机场原始资料）解析为 source/_data/airports.json
// 只做结构化抽取，不改写数字；缺失字段保持 null。
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const rawDir = path.join(root, 'raw-data');
const outFile = path.join(root, 'source', '_data', 'airports.json');
const auditFile = path.join(root, 'docs', 'parse-log.json');

const SLUGS = {
  '01': 'lingdongyun', '02': 'muguang-jiasu', '03': 'breezenet', '04': 'feimaoyun',
  '05': 'dalaoyun', '06': 'yinxingren', '07': 'tiziyun', '08': 'flyv', '09': 'wanglang',
  '10': 'wuyou', '11': 'firefly', '12': 'weituyun', '13': 'lingmao', '14': 'quanqiuyun',
  '15': 'kuajie', '16': 'shanyue', '17': 'sogoyun',
};

// Clash 兼容性（统一数据源；2026-12-11 按证据强度重构）
// compat：confirmed_supported 有当前有效支持证据 | support_after_contact 需联系客服申请 | conditional_support 有明确条件
//        | unsupported 有当前不支持依据 | unverified 缺少足够证据或证据互相冲突
// 证据层：brand_document 品牌资料（无日期）｜owner_statement 站长转述（2026-11-09，无书面记录）｜site_test 本站独立测试（目前没有）
// lastVerified 恒为 null：没有服务商公开文档、实际订阅或独立测试的核验记录。
const COMPAT_LABEL = {
  confirmed_supported: '已确认支持', support_after_contact: '需联系客服申请订阅', conditional_support: '有条件支持',
  unsupported: '暂不支持', unverified: '待核实（资料与站长说明不一致）',
};
const OWNER_DATE = '2026-11-09';
const OWNER_TEXT = '站长转述：该机场可通过订阅链接导入 Clash 等第三方客户端，订阅链接须通过客服渠道获取，没有公开入口';
// 按审计结论：品牌资料明确写"不支持 / 暂停 / 新订单不提供"的 8 家，与站长转述直接冲突 → unverified；
// 品牌资料仅写"不推荐"的 9 家，与站长转述不直接冲突 → support_after_contact。
const CONFLICT = new Set(['lingdongyun', 'breezenet', 'dalaoyun', 'flyv', 'wuyou', 'firefly', 'lingmao', 'sogoyun']);
const LINGDONG_STEPS = ['在官网用户中心通过 Crisp 在线客服或工单联系客服（资料：工单 24 小时内回复）', '说明需要「适用于 Clash 客户端的订阅配置」，先问清是否提供、哪些套餐和付款周期符合条件', '订阅含个人凭证，不要公开或转发；网上出售的订阅不是官方渠道', '客服确认提供、购买符合条件的套餐并按指引取得个人订阅后，按《Clash Verge Rev 正确导入订阅链接》导入'];
function supportSteps(service) {
  const ch = service && (service['客服渠道'] || service['客服时间']) ? '（资料所列：' + [service['客服渠道'], service['客服时间'] ? '客服时间 ' + service['客服时间'] : null].filter(Boolean).join('；') + '）' : '（资料未列具体渠道，以官网用户中心为准）';
  return ['通过官网用户中心的客服渠道联系客服' + ch, '询问：「是否提供适用于 Clash / Mihomo 客户端的订阅？哪些套餐和付款周期符合条件、怎么获取？」', '客服确认提供后，再购买符合条件的套餐，按客服指引领取订阅；订阅含个人凭证，不要公开、转发，也不要购买网上转售的订阅', '领取后按《Clash Verge Rev 正确导入订阅链接》导入并验证节点'];
}
function buildClashSupport(slug, dev, service, sourceFile) {
  const conflict = CONFLICT.has(slug);
  const compat = conflict ? 'unverified' : 'support_after_contact';
  const brandSub = dev['订阅链接'] || null, brandThird = dev['第三方客户端'] || null;
  const evidence = conflict
    ? `品牌资料写：订阅链接「${brandSub}」；第三方客户端「${brandThird}」。${OWNER_TEXT}（${OWNER_DATE}）。两者不一致，且都没有当前有效的核验记录，故标为待核实。`
    : `品牌资料只写「不推荐」导入第三方客户端，未写不支持。${OWNER_TEXT}（${OWNER_DATE}）。两者不直接冲突，但站长转述无书面记录，故标为需联系客服申请。`;
  return {
    compat, compatLabel: COMPAT_LABEL[compat], evidenceLevel: 'owner_statement', conflictWithBrandDoc: conflict, evidence,
    brandDocument: { file: sourceFile, date: null, subscription: brandSub, thirdParty: brandThird },
    ownerStatement: { date: OWNER_DATE, text: OWNER_TEXT, writtenRecord: false },
    siteTest: null, lastVerified: null, subscriptionAvailable: null, method: 'contact-support',
    howTo: slug === 'lingdongyun' ? LINGDONG_STEPS : supportSteps(service),
  };
}

const CYCLES = [['月付', 'month'], ['季付', 'quarter'], ['半年付', 'halfyear'], ['年付', 'year'], ['两年付', 'twoyear'], ['三年付', 'threeyear']];
const parseLog = { removedClaims: [], unparsedPlanLines: [] };

function splitSections(text) {
  const lines = text.replace(/\r/g, '').split('\n');
  const secs = { head: [], };
  let cur = 'head';
  for (let i = 0; i < lines.length; i++) {
    const m = lines[i].match(/^([一二三四五六七八九十]+)、(.+)$/);
    if (m && /^-{5,}/.test(lines[i + 1] || '')) { cur = m[2].trim(); secs[cur] = []; i++; continue; }
    secs[cur].push(lines[i]);
  }
  return secs;
}

function kv(lines) {
  const o = {}; let last = null;
  for (const l of lines) {
    if (!l.trim()) continue;
    const m = l.match(/^([^\s：:][^：:]*)：\s*(.*)$/);
    if (m && !/^\s/.test(l)) { last = m[1].trim(); o[last] = m[2].trim(); continue; }
    const m2 = l.match(/^官网:\s*(\S+)/);
    if (m2) { o['官网'] = m2[1]; continue; }
    if (last && /^\s/.test(l)) o[last] = (o[last] ? o[last] + '\n' : '') + l.trim();
  }
  return o;
}

function stripCrossClaims(text, ctx) {
  if (!text) return text;
  const parts = text.split('，');
  const kept = parts.filter(p => !/34\s*家/.test(p));
  if (kept.length !== parts.length) parseLog.removedClaims.push({ where: ctx, original: text });
  return kept.join('，');
}

function parsePlanBody(name, body) {
  const p = { name, raw: `${name}：${body}`, trafficGB: null, trafficPeriod: null, prices: {}, once: null, note: null, limited: false };
  const t = body.match(/(\d+(?:\.\d+)?)\s*(GB|TB)/i);
  if (t) p.trafficGB = t[2].toUpperCase() === 'TB' ? parseFloat(t[1]) * 1000 : parseFloat(t[1]);
  if (t && /\/\s*月/.test(body.slice(t.index, t.index + t[0].length + 6))) p.trafficPeriod = 'month';
  let any = false;
  for (const [zh, key] of CYCLES.slice().sort((a, b) => b[0].length - a[0].length)) {
    const re = new RegExp(`(?<![两三半])${zh}\\s*¥([\\d.]+)`);
    const m = body.match(re);
    if (m) { p.prices[key] = parseFloat(m[1]); any = true; }
  }
  if (!any) {
    const per = body.match(/¥([\d.]+)\s*\/\s*(月|年)/);
    if (per) { p.prices[per[2] === '月' ? 'month' : 'year'] = parseFloat(per[1]); any = true; }
    else {
      const one = body.match(/¥([\d.]+)/);
      if (one) p.once = parseFloat(one[1]);
    }
  }
  const note = body.match(/[（(]([^）)]+)[）)]/);
  if (note) p.note = note[1];
  if (/限时/.test(name + body)) p.limited = true;
  return p;
}

function parsePricing(lines, slug) {
  const groups = { cycle: [], small: [], onetime: [], custom: [] };
  const notes = [];
  let group = null;
  for (const raw of lines) {
    if (!raw.trim()) continue;
    if (!/^\s/.test(raw) && /：\s*$/.test(raw)) {
      const h = raw.replace(/：\s*$/, '');
      if (/周期套餐/.test(h)) group = 'cycle';
      else if (/长周期/.test(h)) group = 'longcycle';
      else if (/年付小包|年付轻量/.test(h)) group = 'small';
      else if (/不限时/.test(h)) group = 'onetime';
      else if (/独享|定制/.test(h)) group = 'custom';
      else { group = null; parseLog.unparsedPlanLines.push({ slug, line: raw }); }
      continue;
    }
    const line = raw.trim();
    if (group === 'longcycle' || !line.includes('：')) { notes.push(line); continue; }
    const i = line.indexOf('：');
    const plan = parsePlanBody(line.slice(0, i).trim(), line.slice(i + 1).trim());
    if (groups[group]) groups[group].push(plan); else parseLog.unparsedPlanLines.push({ slug, line });
  }
  return { groups, longCycleNotes: notes };
}

function listFrom(v) { return v ? v.split(/[、,，]/).map(s => s.trim()).filter(Boolean) : []; }

function parseFile(file) {
  const num = file.slice(0, 2);
  const slug = SLUGS[num];
  const text = fs.readFileSync(path.join(rawDir, file), 'utf8');
  const secs = splitSections(text);
  const head = secs.head.find(l => l.trim()) || '';
  const basic = kv(secs['基本信息'] || []);
  const route = kv(secs['线路与节点'] || []);
  const traffic = (secs['流量规则'] || []).map(s => s.trim()).filter(Boolean);
  const dev = kv(secs['设备与客户端'] || []);
  const media = kv(secs['流媒体与 AI'] || []);
  const coupon = kv(secs['优惠码'] || []);
  const service = kv(secs['客服与防骗'] || []);
  const { groups, longCycleNotes } = parsePricing(secs['套餐与价格'] || [], slug);
  const name = basic['中文名'];
  const aliases = [basic['别名'], basic['英文名']].filter(Boolean);
  const english = basic['英文名'] || null;
  const referral = (basic['推广链接'] || '').trim() || null;
  const official = basic['官网'] || null;

  const cycleReal = groups.cycle.filter(p => !p.limited && p.prices.month);
  let minMonthly = null;
  for (const p of cycleReal) if (!minMonthly || p.prices.month < minMonthly.price) minMonthly = { price: p.prices.month, plan: p.name, gb: p.trafficGB };
  for (const p of groups.cycle) if (p.prices.month && p.trafficGB) p.perGbMonthly = +(p.prices.month / p.trafficGB).toFixed(3);
  const maxGB = Math.max(0, ...groups.cycle.map(p => p.trafficGB || 0)) || null;

  const rec = {
    id: slug, rank: parseInt(num, 10), slug, name, englishName: english, aliases,
    sourceFile: file, sourceDate: null,
    officialUrl: official, referralUrl: referral,
    positioning: stripCrossClaims(basic['品牌定位'], `${slug}.品牌定位`),
    advantage: stripCrossClaims(basic['最大优势'], `${slug}.最大优势`) || null,
    audience: basic['适合人群'] || null,
    regions: route['节点地区'] || null,
    regionCounts: route['各地区节点数'] || null,
    lineTypeText: route['线路类型'] || null,
    lineDetail: route['各地区线路类型'] || null,
    multiplier: route['倍率'] || null,
    plans: groups,
    longCycleNotes,
    trafficRules: traffic,
    devices: dev['设备数'] || null,
    platforms: dev['支持系统'] || null,
    usage: dev['使用方式'] || null,
    subscription: dev['订阅链接'] || null,
    thirdParty: dev['第三方客户端'] || null,
    clientNote: dev['说明'] || null,
    download: dev['下载渠道'] || null,
    streaming: listFrom(media['流媒体']),
    ai: listFrom(media['AI 工具']),
    crossBorder: media['跨境 / 社交'] || null,
    nativeIp: /原生 IP/.test((secs['流媒体与 AI'] || []).join('\n')),
    residentialIp: /住宅 IP/.test((secs['流媒体与 AI'] || []).join('\n')),
    coupon: coupon['优惠码'] ? {
      code: coupon['优惠码'], discount: coupon['折扣'] || null, applies: coupon['适用套餐'] || null,
      excludes: coupon['不适用'] || null, limit: coupon['使用限制'] || null,
    } : null,
    service,
    clashSupport: buildClashSupport(slug, dev, service, file),
    derived: { minMonthly, maxMonthlyGB: maxGB, cyclePlanCount: groups.cycle.length },
    measured: null,
  };

  // 测速记录统一放在 source/_data/speedtests.yml，这里不再解析品牌资料里的旧文字记录
  return rec;
}

const files = fs.readdirSync(rawDir).filter(f => /^\d\d_.+\.md$/.test(f)).sort();
const airports = files.map(parseFile);
if (airports.length !== 17) throw new Error(`期望 17 家，实际 ${airports.length}`);
fs.mkdirSync(path.dirname(outFile), { recursive: true });
fs.writeFileSync(outFile, JSON.stringify(airports, null, 2), 'utf8');
fs.writeFileSync(auditFile, JSON.stringify(parseLog, null, 2), 'utf8');
console.log('airports:', airports.length);
for (const a of airports) {
  const c = a.plans;
  console.log(String(a.rank).padStart(2, '0'), a.name, '| cycle', c.cycle.length, 'small', c.small.length, 'once', c.onetime.length, 'custom', c.custom.length, '| min', a.derived.minMonthly?.price ?? '-', '| ref', a.referralUrl ? 'Y' : 'N');
}
console.log('log:', JSON.stringify(parseLog.unparsedPlanLines), parseLog.removedClaims.length, 'claims removed');