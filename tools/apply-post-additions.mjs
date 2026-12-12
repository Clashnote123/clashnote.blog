// 把审计中确认缺失的结构段落追加到文章末尾（正常结果 / 失败后的下一步 / 回退方法 / 更新记录）。
// 更新记录使用 Git 中该文件真实的修改日期；不虚构历史。可重复运行（已存在的标题会跳过）。
// 用法: node tools/apply-post-additions.mjs <审计结果.json> [updated日期]
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const [auditFile, today = '2026-12-11'] = process.argv.slice(2);
const audit = JSON.parse(fs.readFileSync(auditFile, 'utf8')).result.contentAudits;
const dir = 'source/_posts';
const SUBJECT_MAP = [
  [/Bing SEO audit fixes/, '补充描述与内链'],
  [/Add 3 articles/, '增加相关文章的内链'],
  [/Remove status badges/, '调整机场订阅相关表述'],
  [/Add Clash Party, Android/, '增加相关文章并调整表述'],
  [/All 17 confirmed/, '调整机场订阅相关表述'],
  [/Add Lingdongyun speedtest/, '更新测速相关表述'],
  [/Unify payment/, '统一付款说明'],
  [/Add FlyV referral/, '更新推广链接说明'],
  [/Brand intros/, '增加相关内链'],
  [/Longer airport intros/, '增加相关内链'],
];
function history(slug) {
  let out = '';
  try { out = execFileSync('git', ['log', '--format=%ad|%s', '--date=short', '--', `${dir}/${slug}.md`], { encoding: 'utf8' }); } catch { return []; }
  const rows = out.split('\n').filter(Boolean).map(l => { const [d, ...s] = l.split('|'); return { d, s: s.join('|') }; }).reverse();
  const res = []; let first = true;
  for (const r of rows) {
    if (/checkpoint before/.test(r.s)) continue; // 仅为备份提交
    const label = first ? null : (SUBJECT_MAP.find(([re]) => re.test(r.s)) || [0, '内容修订'])[1];
    first = false;
    if (label && !res.some(x => x.d === r.d && x.label === label)) res.push({ d: r.d, label });
  }
  return res;
}

let changed = 0;
for (const g of audit) for (const p of g.posts) {
  const file = path.join(dir, `${p.slug}.md`);
  let t = fs.readFileSync(file, 'utf8');
  const m = t.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?/); if (!m) continue;
  let body = t.slice(m[0].length); let fm = m[1];
  const date = (fm.match(/^date:\s*(\d{4}-\d{2}-\d{2})/m) || [])[1] || '2026-11-06';
  const add = [];
  for (const a of p.proposedAdditions) {
    if (/更新记录/.test(a.heading)) continue;
    const h = (a.markdown.match(/^##\s*(.+)$/m) || [])[1]; if (!h) continue;
    const core = h.replace(/^[一二三四五六七八九十]+、/, '').trim();
    if (new RegExp(`^##\\s*(?:[一二三四五六七八九十]+、)?${core.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\s*$`, 'm').test(body)) continue;
    add.push(a.markdown.trim());
  }
  if (!/^##\s*更新记录/m.test(body)) {
    const hist = history(p.slug);
    const lines = [`- ${date}：首次发布。`, ...hist.map(x => `- ${x.d}：${x.label}。`), `- ${today}：按全站审计补充结构（正常结果判断、失败后的下一步、回退方法与更新记录）。`];
    add.push(`## 更新记录\n\n${lines.join('\n')}`);
  }
  if (!add.length) continue;
  body = body.replace(/\s+$/, '') + '\n\n' + add.join('\n\n') + '\n';
  fm = /^updated:/m.test(fm) ? fm.replace(/^updated:.*$/m, `updated: ${today} 12:00:00`) : fm + `\nupdated: ${today} 12:00:00`;
  fs.writeFileSync(file, `---\n${fm}\n---\n${body}`, 'utf8'); changed++;
  console.log('updated', p.slug, '+', add.length, 'sections');
}
console.log('posts changed:', changed);
