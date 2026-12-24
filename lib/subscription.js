'use strict';
/**
 * 订阅资格数据层（单一来源）。
 *
 * 输入：
 *   a   —— source/_data/airports.json 里的一家机场（含 clashSupport、service）
 *   ov  —— source/_data/subscription.yml 里同一 slug 的人工维护条目（可为空）
 *
 * 原则：
 *   1. 「政策状态」(availability) 与「证据可信度」(evidenceStatus) 分开。
 *   2. 没有证据的字段一律为 null，页面显示「待确认」；绝不由价格、记忆或别家政策推断。
 *   3. 只有 lastVerifiedAt 有日期、且证据等级属于「官方书面 / 客服书面 / 授权导入验证」时，才算「已核实」。
 *   4. 「可向客服询问」不等于「已支持」。
 *   5. 把状态覆盖为「公开提供订阅 / 符合条件可申请」必须同时满足第 3 条，否则覆盖不生效。
 *   6. YAML 里没加引号的日期会被解析成 Date 对象：这里统一成 YYYY-MM-DD 字符串再输出。
 */

const AVAILABILITY = {
  'public': '公开提供订阅',
  'conditional': '符合条件可申请',
  'customer-service': '需向客服确认',
  'unsupported': '资料写明不提供',
  'unknown': '待核实',
};

const EVIDENCE = {
  'official-written': '官方书面说明',
  'support-written': '客服书面答复',
  'import-tested': '授权导入验证',
  'brand-doc': '仅品牌资料',
  'owner-statement': '站长转述，无书面记录',
  'conflict': '品牌资料写不提供或暂停，与站长转述不一致',
  'unknown': '暂无依据',
};

const VERIFIED_LEVELS = ['official-written', 'support-written', 'import-tested'];
// 表示「可以取得订阅」的两种状态：只有已核实才允许由人工覆盖成这两种
const POSITIVE = ['public', 'conditional'];
const TODO = '待确认';

// 日期统一成 YYYY-MM-DD 字符串；空值、无效日期返回 null
function ymd(d) {
  if (d === null || d === undefined || d === '') return null;
  if (d instanceof Date) return Number.isNaN(d.getTime()) ? null : d.toISOString().slice(0, 10);
  return String(d).trim() || null;
}

function fromCompat(cs) {
  // 把现有 clashSupport.compat 映射成两条轴；映射不到的一律落到 unknown
  switch ((cs || {}).compat) {
    case 'support_after_contact': return { availability: 'customer-service', evidenceStatus: 'owner-statement' };
    case 'unverified': return { availability: 'unknown', evidenceStatus: (cs || {}).conflictWithBrandDoc ? 'conflict' : 'unknown' };
    case 'unsupported': return { availability: 'unsupported', evidenceStatus: 'brand-doc' };
    // confirmed_supported / conditional_support 必须在 subscription.yml 里补齐证据后才生效
    default: return { availability: 'unknown', evidenceStatus: 'unknown' };
  }
}

function yuan(n) {
  if (n === null || n === undefined || n === '') return null;
  const v = Number(n);
  // 0 或负数只可能是占位值，不当作真实门槛显示
  if (!Number.isFinite(v) || v <= 0) return null;
  return '¥' + (Number.isInteger(v) ? v : v.toFixed(2).replace(/0$/, ''));
}

function subInfo(a, ov) {
  a = a || {};
  ov = ov || {};
  const cs = a.clashSupport || {};
  const base = fromCompat(cs);
  const owner = cs.ownerStatement || {};
  const doc = cs.brandDocument || {};
  const svc = a.service || {};

  const lastVerifiedAt = ymd(ov.lastVerifiedAt);
  const sourceDate = ymd(ov.sourceDate);
  const ownerDate = ymd(owner.date);
  const docDate = ymd(doc.date);

  let availability = base.availability;
  let evidenceStatus = base.evidenceStatus;
  // 人工覆盖只有在同时给出证据等级、来源和日期时才生效，防止只改状态不留依据；
  // 覆盖成「公开提供 / 符合条件可申请」还必须是已核实的证据等级并记有核实日期
  const ovComplete = ov.availability && AVAILABILITY[ov.availability] && ov.evidenceStatus && EVIDENCE[ov.evidenceStatus] && ov.source && sourceDate;
  const ovAllowed = !POSITIVE.includes(ov.availability) || (VERIFIED_LEVELS.includes(ov.evidenceStatus) && !!lastVerifiedAt);
  if (ovComplete && ovAllowed) {
    availability = ov.availability;
    evidenceStatus = ov.evidenceStatus;
  }

  const verified = !!lastVerifiedAt && VERIFIED_LEVELS.includes(evidenceStatus);

  const minPay = yuan(ov.minimumActualPaymentCNY);
  const minPayLabel = verified && minPay
    ? [minPay, ov.paymentCycle, ov.minimumEligiblePlan ? '（' + ov.minimumEligiblePlan + '）' : ''].filter(Boolean).join(' ')
    : TODO;

  // 获取方式：未核实时不写成「有办法拿到」，只写「要先问」和资料列出的客服渠道
  const channel = svc['客服渠道'];
  const channelLabel = verified
    ? (channel ? '官网客服：' + channel : '官网客服（资料未列具体渠道）')
    : '需先向官网客服询问，是否提供待确认（' + (channel ? '资料所列渠道：' + channel : '资料未列具体渠道') + '）';

  // 依据说明：两层来源分开写，不合并成一句结论
  const parts = [];
  if (owner.text) parts.push('站长转述' + (ownerDate ? ' ' + ownerDate : '') + (owner.writtenRecord ? '' : '（无书面记录）'));
  if (doc.thirdParty || doc.subscription) parts.push('品牌资料' + (docDate ? ' ' + docDate : '（未标注日期）'));
  if (ov.source && sourceDate) parts.push(ov.source + ' ' + sourceDate);
  const sourceLabel = parts.length ? parts.join('；') : '暂无依据';

  const badge = verified ? 'ok' : availability === 'unsupported' ? 'no' : availability === 'unknown' ? 'mid' : 'warn';

  return {
    brandId: a.slug,
    availability,
    availabilityLabel: AVAILABILITY[availability],
    evidenceStatus,
    evidenceLabel: EVIDENCE[evidenceStatus],
    verified,
    verifiedLabel: verified ? '已核实 ' + lastVerifiedAt : '尚无核实记录',
    lastVerifiedAt,
    badge,
    // 一行状态文字：状态 + 证据等级，任何位置都不单独显示「支持」
    statusLine: AVAILABILITY[availability] + '（' + EVIDENCE[evidenceStatus] + '）',
    brandDocText: [doc.subscription ? '订阅链接：' + doc.subscription : '', doc.thirdParty ? '第三方客户端：' + doc.thirdParty : ''].filter(Boolean).join('；') || '资料未写',
    ownerText: owner.text || '',
    ownerDate,
    source: ov.source || null,
    sourceDate,
    sourceLabel,
    supportedClients: verified && ov.supportedClients ? ov.supportedClients : null,
    supportedClientsLabel: verified && ov.supportedClients ? [].concat(ov.supportedClients).join('、') : TODO,
    minimumEligiblePlan: verified ? (ov.minimumEligiblePlan || null) : null,
    paymentCycle: verified ? (ov.paymentCycle || null) : null,
    minimumActualPaymentCNY: verified && minPay ? Number(ov.minimumActualPaymentCNY) : null,
    minPayLabel,
    credentialsResetLabel: verified && ov.credentialsReset ? ov.credentialsReset : TODO,
    deviceRestrictionsLabel: a.devices ? '套餐设备限制（品牌资料）：' + a.devices : '资料未写',
    acquisitionChannel: 'customer-service',
    channelLabel,
    notes: ov.notes || '',
    evidenceRef: ov.evidenceRef || null,
    history: Array.isArray(ov.history) ? ov.history.map(h => Object.assign({}, h, { date: ymd((h || {}).date) })) : [],
  };
}

function summarize(list) {
  const out = { total: list.length, verified: 0, byAvailability: {}, byEvidence: {} };
  list.forEach(s => {
    if (s.verified) out.verified++;
    out.byAvailability[s.availability] = (out.byAvailability[s.availability] || 0) + 1;
    out.byEvidence[s.evidenceStatus] = (out.byEvidence[s.evidenceStatus] || 0) + 1;
  });
  return out;
}

module.exports = { subInfo, summarize, AVAILABILITY, EVIDENCE, VERIFIED_LEVELS, POSITIVE, TODO };
