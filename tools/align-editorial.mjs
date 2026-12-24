// 2026-12-24：本脚本里的文案早于「订阅资格」数据层，重新运行会把 editorial.yml 里已修正的措辞改回旧说法。
// 需要重跑时，先把脚本内的相关句子改成与 lib/subscription.js 一致的口径，再删除下面这一行。
throw new Error('已停用：请先按 lib/subscription.js 的口径更新本脚本的文案（见文件头说明）');
// 将 editorial.yml 中与兼容性相关的措辞按证据层次统一（可重复运行）
import fs from 'node:fs'; import { createRequire } from 'node:module';
const yaml = createRequire(import.meta.url)('js-yaml'); const f = 'source/_data/editorial.yml';
const ed = yaml.load(fs.readFileSync(f, 'utf8'));
const air = JSON.parse(fs.readFileSync('source/_data/airports.json', 'utf8'));
let n = 0;
for (const a of air) {
  const e = ed[a.slug]; if (!e) continue; const cs = a.clashSupport; const bd = cs.brandDocument; const conflict = cs.conflictWithBrandDoc;
  const watch = conflict
    ? `品牌资料写：订阅链接「${bd.subscription}」；第三方客户端「${bd.thirdParty}」。站长转述可通过客服获取订阅（无书面记录），两者不一致，购买前请先向客服确认`
    : '品牌资料只写“不推荐”导入第三方客户端、未写不支持；站长转述需通过客服渠道获取订阅（无书面记录），购买前请先向客服确认';
  e.watch = (e.watch || []).filter(w => !/订阅链接需通过官网客服|品牌资料写：|品牌资料只写|新订单只能使用官方客户端|是否提供 Clash 订阅及获取方式/.test(w)); e.watch.push(watch);
  e.fit = (e.fit || []).filter(x => !/仅用官方客户端/.test(x));
  const ans = conflict
    ? `资料中没有公开的订阅入口。品牌资料写：订阅链接「${bd.subscription}」；第三方客户端「${bd.thirdParty}」。站长转述（2026-11-09）可通过官网客服渠道获取订阅，但没有书面记录，两者不一致，因此本站标为“待核实”。请先向客服确认是否提供、如何获取，以客服答复为准；不要购买网上转售的订阅，订阅含个人凭证，不要公开。拿到订阅后，导入方法见<a href="/posts/clash-verge-rev-import-subscription/">导入订阅教程</a>。`
    : `资料中没有公开的订阅入口。品牌资料只写“不推荐”导入第三方客户端，并未写不支持；站长转述（2026-11-09）需通过官网客服渠道获取订阅，但没有书面记录，因此本站标为“需联系客服申请订阅”。请先向客服确认是否提供、如何获取，以客服答复为准；不要购买网上转售的订阅，订阅含个人凭证，不要公开。拿到订阅后，导入方法见<a href="/posts/clash-verge-rev-import-subscription/">导入订阅教程</a>。`;
  (e.faq || []).forEach(q => { if (/怎么获取 Clash 订阅/.test(q.q)) { q.a = ans; n++; } if (/Firefly 和飞V 的 Firefly/.test(q.q)) q.q = 'Firefly 和飞V（FlyV）是同一家吗？'; });
}
fs.writeFileSync(f, yaml.dump(ed, { lineWidth: -1, noRefs: true }), 'utf8'); console.log('faq updated', n);
