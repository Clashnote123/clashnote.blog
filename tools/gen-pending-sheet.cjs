/* 生成 17 家订阅资格待核实表（docs/subscription-eligibility-pending.csv）。
 * 只读取现有数据，不写入任何结论；【待补】列留空，由站长拿到书面依据后填写，
 * 再把确认过的内容录入 source/_data/subscription.yml。用法：node tools/gen-pending-sheet.cjs */
'use strict';
const fs = require('fs');
const path = require('path');
const yaml = require('js-yaml');
const root = path.join(__dirname, '..');
const A = JSON.parse(fs.readFileSync(path.join(root, 'source/_data/airports.json'), 'utf8'));
const { subInfo } = require(path.join(root, 'lib/subscription.js'));
const ov = yaml.load(fs.readFileSync(path.join(root, 'source/_data/subscription.yml'), 'utf8')) || {};
const q = s => '"' + String(s == null ? '' : s).replace(/"/g, '""') + '"';
const head = ['编辑顺序', '品牌', 'slug', '当前站内状态', '证据等级', '品牌资料原话（订阅链接）', '品牌资料原话（第三方客户端）', '站长转述（日期）', '普通套餐月付起价（品牌资料，非资格门槛）',
  '【待补】是否提供 Clash/Mihomo 订阅（是/否/有条件）', '【待补】具体支持的客户端', '【待补】获取方式（公开入口/客服/工单）', '【待补】符合条件的最低套餐', '【待补】最低实际付款金额（元）', '【待补】付款周期', '【待补】套餐或节点限制',
  '【待补】续费后原订阅是否有效', '【待补】凭证能否重置', '【待补】设备限制是否与普通套餐相同', '【待补】政策生效日期', '【待补】依据（官方公告/客服书面答复/授权导入验证）', '【待补】依据日期', '【待补】脱敏凭证存放位置'];
const rows = A.map(a => {
  const s = subInfo(a, ov[a.slug] || {});
  const cs = a.clashSupport || {}, d = cs.brandDocument || {}, o = cs.ownerStatement || {}, m = (a.derived || {}).minMonthly;
  const base = [a.rank, a.name, a.slug, s.availabilityLabel, s.evidenceLabel, d.subscription || '未写', d.thirdParty || '未写',
    (o.text || '') + (o.date ? '（' + o.date + '，无书面记录）' : ''), m ? '¥' + m.price + ' / ' + m.plan + ' / ' + m.gb + ' GB' : '未提供'];
  return base.concat(new Array(head.length - base.length).fill('')).map(q).join(',');
});
const out = path.join(root, 'docs/subscription-eligibility-pending.csv');
fs.writeFileSync(out, '\uFEFF' + head.map(q).join(',') + '\r\n' + rows.join('\r\n') + '\r\n');
console.log('written', path.relative(root, out), 'rows', rows.length);
