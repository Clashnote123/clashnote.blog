/* 订阅资格一致性与敏感信息自检。
 * 用法：先 npm run build，再 node tools/check-subscription.cjs [public 目录，默认 ./public]
 * 退出码非 0 表示有错误。只读，不修改任何文件。 */
'use strict';
const fs = require('fs');
const path = require('path');
const yaml = require('js-yaml');
const root = path.join(__dirname, '..');
const pub = path.resolve(process.argv[2] || path.join(root, 'public'));
const { subInfo, summarize, VERIFIED_LEVELS, POSITIVE } = require(path.join(root, 'lib', 'subscription.js'));

const airports = JSON.parse(fs.readFileSync(path.join(root, 'source/_data/airports.json'), 'utf8'));
const ov = yaml.load(fs.readFileSync(path.join(root, 'source/_data/subscription.yml'), 'utf8')) || {};
const errors = [];
const warns = [];
const read = p => fs.readFileSync(path.join(pub, p), 'utf8');
const dec = s => String(s).replace(/&nbsp;/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"')
  .replace(/&#x([0-9a-f]+);/gi, (m, n) => String.fromCodePoint(parseInt(n, 16))).replace(/&#(\d+);/g, (m, n) => String.fromCodePoint(Number(n))).replace(/&amp;/g, '&');
const norm = s => String(s === null || s === undefined ? '' : s).replace(/\s+/g, ' ').trim();
// 可见文字：去掉脚本、样式和标签，还原实体，压缩空白
const text = h => norm(dec(String(h).replace(/<script[\s\S]*?<\/script>/g, ' ').replace(/<style[\s\S]*?<\/style>/g, ' ').replace(/<[^>]+>/g, ' ')));
const attr = (tag, name) => { const m = String(tag).match(new RegExp('\\s' + name + '="([^"]*)"')); return m ? dec(m[1]) : null; };
const isYmd = v => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v);

// 1. 数据层：每家都有条目；覆盖必须带证据；「公开 / 符合条件」必须已核实；日期必须是 YYYY-MM-DD
const subs = airports.map(a => subInfo(a, ov[a.slug] || {}));
airports.forEach((a, i) => {
  const o = ov[a.slug], s = subs[i];
  if (!o) errors.push(`subscription.yml 缺少 ${a.slug}`);
  if (o && o.availability && !(o.evidenceStatus && o.source && o.sourceDate)) errors.push(`${a.slug}: 填了 availability 但缺 evidenceStatus/source/sourceDate，覆盖不会生效`);
  if (o && POSITIVE.includes(o.availability) && !(VERIFIED_LEVELS.includes(o.evidenceStatus) && o.lastVerifiedAt)) errors.push(`${a.slug}: availability 填了 ${o.availability}，但证据等级不属于已核实的三种或缺 lastVerifiedAt，覆盖不会生效`);
  if (o && (o.minimumActualPaymentCNY || o.minimumEligiblePlan || o.supportedClients) && !s.verified) warns.push(`${a.slug}: 填了资格门槛但未达到「已核实」条件，页面仍显示待确认`);
  if (o && o.evidenceRef && /token|subscribe\?|https?:\/\//i.test(String(o.evidenceRef))) errors.push(`${a.slug}: evidenceRef 不得包含链接或 token`);
  if (o) [['sourceDate', o.sourceDate], ['lastVerifiedAt', o.lastVerifiedAt]].concat((Array.isArray(o.history) ? o.history : []).map((h, k) => [`history[${k}].date`, (h || {}).date])).forEach(([k, v]) => {
    if (v instanceof Date) warns.push(`${a.slug}: ${k} 没有加引号（被 YAML 解析成日期对象），请写成 'YYYY-MM-DD'`);
    else if (v !== null && v !== undefined && v !== '' && !isYmd(String(v))) errors.push(`${a.slug}: ${k} 不是 YYYY-MM-DD 格式`);
  });
  [['sourceDate', s.sourceDate], ['lastVerifiedAt', s.lastVerifiedAt]].concat(s.history.map((h, k) => [`history[${k}].date`, h.date])).forEach(([k, v]) => {
    if (v !== null && !isYmd(v)) errors.push(`${a.slug}: 数据层输出的 ${k} 不是 YYYY-MM-DD 字符串`);
  });
});
Object.keys(ov).forEach(k => { if (!airports.find(a => a.slug === k)) errors.push(`subscription.yml 有多余条目 ${k}`); });
const sm = summarize(subs);
const N = airports.length;

// 构建是否早于源文件（只提示，不计错误）
try {
  const built = fs.statSync(path.join(pub, 'index.html')).mtimeMs;
  const walkSrc = d => fs.readdirSync(d, { withFileTypes: true }).flatMap(e => e.isDirectory() ? walkSrc(path.join(d, e.name)) : [path.join(d, e.name)]);
  const srcs = ['lib', 'scripts', 'source/_data', 'themes/clashnote/layout', 'themes/clashnote/source/js'].flatMap(d => walkSrc(path.join(root, d)));
  const newer = srcs.filter(f => fs.statSync(f).mtimeMs > built).map(f => path.relative(root, f).replace(/\\/g, '/'));
  if (newer.length) warns.push(`构建产物早于源文件（${newer.slice(0, 3).join('、')}${newer.length > 3 ? ' 等 ' + newer.length + ' 个' : ''}），请先重新 build 再检查`);
} catch (e) { /* 目录缺失时下面的读取会报错 */ }

// 2. 页面与数据一致：逐家比对，不只是数个数
// 状态组件的输出：<span class="badge badge-X sub-badge">状态</span> <span class="sub-evi">证据等级</span>
const STATUS_RE = /<span class="badge badge-(\w+) sub-badge"(?: title="[^"]*")?>([^<]*)<\/span>(?:\s*<span class="sub-evi">([^<]*)<\/span>)?/;
const statusOf = html => { const m = String(html).match(STATUS_RE); return m ? { badge: m[1], label: norm(dec(m[2])), evi: m[3] === undefined ? null : norm(dec(m[3])) } : null; };
const statusDiff = (html, s, needEvi) => {
  const g = statusOf(html);
  if (!g) return '缺少状态组件';
  if (g.badge !== s.badge || g.label !== s.availabilityLabel || (needEvi && g.evi !== s.evidenceLabel)) return `页面「${g.label}${g.evi ? ' / ' + g.evi : ''}」≠ 数据层「${s.availabilityLabel} / ${s.evidenceLabel}」`;
  return '';
};
const cellsOf = row => [...String(row).matchAll(/<(td|th)\b[^>]*>([\s\S]*?)<\/\1>/g)].map(m => m[2]);

const home = read('index.html');
const list = read('airports/index.html');
const cmp = read('compare/index.html');

// 2a. 首页与目录页卡片：首页每张卡四行订阅资格，目录页每张卡只有状态一行（其余三项在同页速查表里）
[['首页', home, 4], ['目录页', list, 1]].forEach(([n, h, perCard]) => {
  const cards = [...h.matchAll(/<article class="a-card"[\s\S]*?<\/article>/g)].map(m => m[0]);
  if (cards.length !== N) errors.push(`${n}卡片数 ${cards.length} ≠ ${N}`);
  const v = cards.filter(c => attr(c.slice(0, c.indexOf('>') + 1), 'data-verified') === '1').length;
  if (v !== sm.verified) errors.push(`${n} data-verified="1" 数量 ${v} ≠ 数据层已核实 ${sm.verified}`);
  const rowsAll = (h.match(/class="sub-facts-row"/g) || []).length;
  if (rowsAll !== N * perCard) errors.push(`${n}订阅资格行数 ${rowsAll} ≠ ${N * perCard}`);
  airports.forEach((a, i) => {
    const s = subs[i];
    const mine = cards.filter(c => attr(c.slice(0, c.indexOf('>') + 1), 'data-rank') === String(a.rank));
    if (mine.length !== 1) { errors.push(`${n} ${a.slug}: 卡片数量 ${mine.length} ≠ 1`); return; }
    const c = mine[0], tag = c.slice(0, c.indexOf('>') + 1);
    if (!c.includes(`href="/airports/${a.slug}/"`)) errors.push(`${n} ${a.slug}: data-rank 与卡片链接对不上`);
    if (attr(tag, 'data-sub') !== s.availability || attr(tag, 'data-evi') !== s.evidenceStatus || attr(tag, 'data-verified') !== (s.verified ? '1' : '0')) errors.push(`${n} ${a.slug}: 卡片 data-sub/data-evi/data-verified 与数据层不一致`);
    const rows = [...c.matchAll(/<div class="sub-facts-row"><dt>([^<]*)<\/dt><dd>([\s\S]*?)<\/dd><\/div>/g)];
    if (rows.length !== perCard) { errors.push(`${n} ${a.slug}: 卡片订阅资格行数 ${rows.length} ≠ ${perCard}`); return; }
    const d = statusDiff(rows[0][2], s, true);
    if (d) errors.push(`${n} ${a.slug}: 卡片状态与数据层不一致（${d}）`);
    if (perCard === 4) {
      const want = [s.channelLabel, s.minPayLabel, s.sourceLabel + '；' + s.verifiedLabel];
      want.forEach((w, k) => { if (text(rows[k + 1][2]) !== norm(w)) errors.push(`${n} ${a.slug}: 卡片「${text(rows[k + 1][1])}」与数据层不一致`); });
    }
    if (!s.verified && /class="btn btn-primary[^"]*"[^>]*rel="[^"]*sponsored/.test(c)) errors.push(`${n} ${a.slug}: 未核实品牌的推广按钮不应是主按钮`);
  });
});

// 2b. 目录页速查表：逐行比对状态、门槛、获取方式
if (!/id="sub-table"/.test(list)) errors.push('目录页缺少 #sub-table');
const tableHtml = (list.split('id="sub-table"')[1] || '').split('</table>')[0];
const tRows = [...tableHtml.matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr>/g)].map(m => m[1]).slice(1);
if (tRows.length !== N) errors.push(`速查表行数 ${tRows.length} ≠ ${N}`);
airports.forEach((a, i) => {
  const s = subs[i], row = tRows[i] || '';
  if (!row.includes(`href="/airports/${a.slug}/"`)) { errors.push(`速查表第 ${i + 1} 行不是 ${a.slug}`); return; }
  const cells = cellsOf(row);
  const d = statusDiff(cells[2] || '', s, true);
  if (d) errors.push(`速查表 ${a.slug}: 状态与数据层不一致（${d}）`);
  if (text(cells[3] || '') !== norm(s.minPayLabel)) errors.push(`速查表 ${a.slug}: 订阅资格门槛与数据层不一致`);
  if (text(cells[4] || '') !== norm(s.channelLabel)) errors.push(`速查表 ${a.slug}: 获取方式与数据层不一致`);
  if (text(cells[5] || '') !== norm(s.sourceLabel + '；' + s.verifiedLabel)) errors.push(`速查表 ${a.slug}: 依据 / 核实与数据层不一致`);
});
if (sm.verified === 0) {
  [['首页', home], ['目录页', list]].forEach(([n, h]) => { if (!text(h).includes('目前没有已核实的品牌')) errors.push(`${n} 未写明「目前没有已核实的品牌」`); });
}

// 2c. 详情页：只认该品牌自己的「当前订阅状态」和 #clash 小节的属性，不认页面里别处出现的状态文字
airports.forEach((a, i) => {
  const s = subs[i];
  const h = read(`airports/${a.slug}/index.html`);
  if ((h.match(/id="clash"/g) || []).length !== 1) errors.push(`${a.slug}: 详情页 id="clash" 数量不是 1`);
  const sec = (h.match(/<section\b[^>]*\sid="clash"[^>]*>/) || [''])[0];
  if (attr(sec, 'data-sub') !== s.availability || attr(sec, 'data-evi') !== s.evidenceStatus || attr(sec, 'data-verified') !== (s.verified ? '1' : '0')) errors.push(`${a.slug}: 详情页 #clash 的 data-sub/data-evi/data-verified 与数据层不一致`);
  const cur = (h.match(/当前订阅状态：<\/strong>([\s\S]*?)<\/p>/) || [])[1];
  if (cur === undefined) errors.push(`${a.slug}: 详情页缺少「当前订阅状态」`);
  else {
    const d = statusDiff(cur, s, true);
    if (d) errors.push(`${a.slug}: 详情页「当前订阅状态」与数据层不一致（${d}）`);
    const t = text(cur);
    if (!t.includes('订阅资格门槛：' + norm(s.minPayLabel))) errors.push(`${a.slug}: 详情页「当前订阅状态」的资格门槛与数据层不一致`);
    if (!t.includes(norm(s.verifiedLabel))) errors.push(`${a.slug}: 详情页「当前订阅状态」的核实情况与数据层不一致`);
  }
  [['证据等级', s.evidenceLabel], ['获取方式', s.channelLabel], ['核实情况', s.verifiedLabel]].forEach(([k, w]) => {
    const m = h.match(new RegExp('<tr><td>' + k + '</td><td>([\\s\\S]*?)</td></tr>'));
    if (!m || text(m[1]) !== norm(w)) errors.push(`${a.slug}: 详情页订阅资格表「${k}」与数据层不一致`);
  });
  if (!s.verified && /已核实 \d{4}-\d{2}-\d{2}/.test(text(h))) errors.push(`${a.slug}: 未核实却显示了核实日期`);
  if (!s.verified) {
    if (/class="btn btn-primary[^"]*"\s+href="https?:/.test(h)) errors.push(`${a.slug}: 未核实品牌的注册 / 官网按钮不应是主按钮`);
    if (!/class="btn btn-primary[^"]*"\s+href="#clash"/.test(h)) errors.push(`${a.slug}: 未核实品牌的侧栏主按钮应为「查看订阅条件」`);
  }
});

// 2d. 对比页三张静态表：每家三行，逐行比对状态与门槛
const cmpRows = [...cmp.matchAll(/<tr data-slug="([^"]+)">([\s\S]*?)<\/tr>/g)];
airports.forEach((a, i) => {
  const s = subs[i];
  if (!cmp.includes(`/airports/${a.slug}/`)) errors.push(`对比页缺少 ${a.slug}`);
  const mine = cmpRows.filter(m => m[1] === a.slug);
  if (mine.length !== 3) { errors.push(`对比页 ${a.slug}: 静态表行数 ${mine.length} ≠ 3`); return; }
  mine.forEach((m, k) => {
    const cells = cellsOf(m[2]);
    const d = statusDiff(cells[cells.length - 2] || '', s, true);
    if (d) errors.push(`对比页 ${a.slug} 第 ${k + 1} 张表: 状态与数据层不一致（${d}）`);
    if (text(cells[cells.length - 1] || '') !== norm(s.minPayLabel)) errors.push(`对比页 ${a.slug} 第 ${k + 1} 张表: 订阅资格门槛与数据层不一致`);
  });
});

// 2e. 对比工具用的 /data/airports.json：sub 字段逐项比对
try {
  const lite = JSON.parse(read('data/airports.json'));
  airports.forEach((a, i) => {
    const s = subs[i], g = ((lite.find(x => x.slug === a.slug) || {}).sub) || null;
    if (!g) { errors.push(`data/airports.json 缺少 ${a.slug} 的 sub 字段`); return; }
    ['availability', 'evidenceStatus', 'verified', 'statusLine', 'minPayLabel', 'sourceLabel', 'verifiedLabel', 'channelLabel'].forEach(k => {
      if (g[k] !== s[k]) errors.push(`data/airports.json ${a.slug}: sub.${k} 与数据层不一致`);
    });
  });
} catch (e) { errors.push('data/airports.json 读取或解析失败：' + e.message); }

// 3. 全站扫描：不实承诺、未确认政策、敏感信息
const walk = d => fs.readdirSync(d, { withFileTypes: true }).flatMap(e => e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]);
const pages = walk(pub).filter(f => /\.(html|json|xml|txt)$/.test(f));
const SENT = '[^。；！？!?\\n]'; // 不跨句
const AMT = '(?:[¥￥]\\s*\\d+(?:\\.\\d+)?|\\d+(?:\\.\\d+)?\\s*元)';
// 文字类：HTML 页面在去标签、还原实体后的可见文字（外加 JSON-LD 文本）上匹配，标签和实体不会把句子拆开
const TEXT_BAD = [
  [new RegExp(`(?:年付|年费|年缴|按年|包年)${SENT}{0,16}?(?:≥|>=|＞|>|满|达到|不低于|不少于|超过|至少)\\s*${AMT}${SENT}{0,30}?订阅`), '未确认的价格门槛与订阅资格绑定'],
  [new RegExp(`(?:年付|年费|年缴|按年|包年)${SENT}{0,16}?${AMT}\\s*(?:及以上|以上)${SENT}{0,30}?订阅`), '未确认的价格门槛与订阅资格绑定'],
  [new RegExp(`${AMT}\\s*(?:及以上|以上|起)?${SENT}{0,16}?(?:年付|年费|年缴|包年)${SENT}{0,30}?(?:才|方可|方能|即可|就可以|就能)(?:提供|获取|领取|申请|开通|使用|拿到)${SENT}{0,8}?订阅`), '未确认的价格门槛与订阅资格绑定'],
  [new RegExp(`${AMT}${SENT}{0,16}?(?<![不未否法])(?:可用|可以用|能用|可导入|可以导入|能导入|即可使用|可以使用|就能用|就可以用)\\s*Clash`), '未确认的价格与可用性绑定'],
  [/(已验证|已核实|已确认)(可|能)?(导入|支持)\s*Clash/, '「已验证可导入」类表述'],
];
// 结构类：在原始文件上匹配
const RAW_BAD = [
  [/[?&](token|key|sub)=[A-Za-z0-9_-]{16,}/, '疑似订阅 token'],
  [/\/api\/v\d\/client\/subscribe\?/, '疑似订阅地址'],
  [/"(aggregateRating|review)"\s*:/i, '评分 / 评价结构化数据'],
  [/"@type"\s*:\s*"(Review|AggregateRating|Rating|Offer|AggregateOffer|Product)"/, '评分 / 评价 / 报价类结构化数据'],
];
const SAFE_IP = /^(127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|198\.1[89]\.|0\.0\.0\.0|1\.1\.1\.1|1\.0\.0\.1|8\.8\.[48]\.[48]|223\.[56]\.[56]\.[56]|119\.29\.29\.29|114\.114\.|9\.9\.9\.9|255\.|28\.0\.0\.|240\.)/;
pages.forEach(f => {
  const rel = path.relative(pub, f).replace(/\\/g, '/');
  const raw = fs.readFileSync(f, 'utf8');
  const isHtml = /\.html$/.test(f);
  const t = isHtml ? text(raw) : '';
  const ld = isHtml ? [...raw.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map(m => m[1]).join(' ') : '';
  const body = isHtml ? t + ' ' + norm(dec(ld)) : norm(dec(raw));
  TEXT_BAD.forEach(([re, why]) => { const m = body.match(re); if (m) errors.push(`${rel}: ${why} →「${m[0].slice(0, 60)}」`); });
  RAW_BAD.forEach(([re, why]) => { const m = raw.match(re); if (m) errors.push(`${rel}: ${why} →「${m[0].slice(0, 60)}」`); });
  if (isHtml) {
    (t.match(/\b\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3}\b/g) || []).forEach(ip => {
      if (ip.split('.').some(n => Number(n) > 255)) return;
      if (!SAFE_IP.test(ip)) warns.push(`${rel}: 出现完整 IP ${ip}（请确认是示例或公共 DNS）`);
    });
  }
});

console.log(`订阅资格：共 ${sm.total} 家 | 已核实 ${sm.verified} | ` + Object.entries(sm.byAvailability).map(([k, v]) => `${k} ${v}`).join(' | '));
console.log(`扫描文件 ${pages.length} 个 | 错误 ${errors.length} | 提示 ${[...new Set(warns)].length}`);
errors.forEach(e => console.log('  [错误] ' + e));
[...new Set(warns)].forEach(w => console.log('  [提示] ' + w));
process.exit(errors.length ? 1 : 0);
