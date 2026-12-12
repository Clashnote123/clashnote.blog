// 由 docs/audit-2026-12-11-airports.json 生成 CLASHNOTE_AIRPORT_DATA_CONFLICTS.md（17 家逐家冲突清单）
import fs from 'node:fs';
const a = JSON.parse(fs.readFileSync('docs/audit-2026-12-11-airports.json', 'utf8'));
const data = JSON.parse(fs.readFileSync('source/_data/airports.json', 'utf8'));
const LABEL = { confirmed_supported: 'confirmed_supported（已确认支持）', support_after_contact: 'support_after_contact（需联系客服申请）', conditional_support: 'conditional_support（有条件支持）', unsupported: 'unsupported（暂不支持）', unverified: 'unverified（证据不足 / 互相冲突）' };
const cnt = k => data.filter(d => d.clashSupport.compat === k).length;
let md = `# CLASHNOTE_AIRPORT_DATA_CONFLICTS：17 家机场资料冲突与核查结果

审计日期：2026-12-11　数据：\`source/_data/airports.json\`、\`raw-data/*.md\`、\`editorial.yml\`、\`speedtests.yml\`（逐家对照，原始审计结果见 \`docs/audit-2026-12-11-airports.json\`）。

## 1. 结论

- **没有任何一家达到 confirmed_supported。** 全部兼容性说法的证据都是站长转述（2026-11-09），没有书面记录、截图、服务商公开文档或本站实际订阅测试。
- 本次落地的分级（\`airports.json → clashSupport.compat\`）：**support_after_contact ${cnt('support_after_contact')} 家**，**unverified ${cnt('unverified')} 家**。
- 8 家 unverified 的原因：品牌原资料**明确写不支持、暂停或新订单不提供订阅**，与站长转述直接冲突，且双方都不是当前有效的核验。9 家 support_after_contact 的原因：原资料只写"不推荐"（不等于不支持），与站长转述不直接冲突，但转述无书面记录。
- 之前页面一度把 17 家统一展示为"已确认可导入"，这一表述已移除；各详情页现在并列展示「品牌方资料 / 站长转述 / 本站独立测试」三层依据与核实范围。
- 取得服务商**书面答复（截图、工单记录或公开文档）**后，可在 \`tools/parse-airports.mjs\` 的 \`CONFLICT\` 集合中移除对应品牌，并升级为 \`confirmed_supported\` 或 \`conditional_support\`，同时填写 \`lastVerified\`。

## 2. 兼容性分级一览

| # | 品牌 | compat | 与品牌原资料是否冲突 |
|---|---|---|---|
`;
for (const d of data) md += `| ${String(d.rank).padStart(2, '0')} | ${d.name} | ${LABEL[d.clashSupport.compat]} | ${d.clashSupport.conflictWithBrandDoc ? '**是**（原资料写不支持 / 暂停 / 新订单不提供）' : '否（原资料仅写"不推荐"）'} |\n`;
md += `\n## 3. 逐家冲突与数据问题\n`;
for (const b of a.brands) {
  md += `\n### ${b.name}（${b.slug}）\n\n- **原资料：** ${b.rawFileClaims}\n- **审计时站点：** ${b.siteClaims}\n`;
  if ((b.conflicts || []).length) md += `- **冲突：**\n${b.conflicts.map(x => '  - ' + x).join('\n')}\n`;
  if ((b.dataIssues || []).length) md += `- **数据问题：**\n${b.dataIssues.map(x => '  - ' + x).join('\n')}\n`;
  md += `- **分级依据：** ${b.compatBasis}\n`;
}
md += `\n## 4. 跨品牌问题与处理结果\n\n| 问题 | 处理 |\n|---|---|\n`;
const status = [
  ['17 家 status 统一为 supported、lastVerified 全为 2026-11-09，易被误读为已核验', '**已修复**：改为 5 级 compat；lastVerified 恒为 null；证据层写明 owner_statement'],
  ['页面硬编码"站长已确认这些机场都可以导入"（airport.ejs、airports.ejs、README、FAQ、3 篇文章）', '**已修复**：改为按品牌分级的并列依据表；统计由数据动态生成'],
  ['编辑内容残留旧说法（大佬云 fit、灵猫 watch / evidence）', '**已修复**：`tools/align-editorial.mjs` 统一重写 watch / FAQ / fit'],
  ['对比页兼容列全部显示"待核实"（缺 compat 字段）', '**已修复**：compare.ejs 读取 compatLabel，17 家有值'],
  ['airports.json 残留旧 measured（10-28，Claude 无法连接）与 speedtests.yml 矛盾', '**已修复**：解析器不再写入 measured，测速只读 speedtests.yml'],
  ['Firefly FAQ 标题措辞混乱', '**已修复**：改为"Firefly 和飞V（FlyV）是同一家吗？"'],
  ['付款方式被泛化为"17 家统一支付宝"，品牌资料中全球云、跨界另列微信等', '**部分处理**：改为"据站长说明…，部分品牌资料另列其他付款方式，以结算页为准"；各家实际付款方式未核实'],
  ['DATA_AUDIT.md 第 1/3 节仍写"飞V 无推广链接"', '**已修复**：见 docs/DATA_AUDIT.md 第 11 节更正'],
  ['raw-data 与桌面原始资料不一致（01 适合人群、08 推广链接）且被 .gitignore 忽略，改动不可追溯', '**未处理**：属项目管理问题。建议把 raw-data 纳入版本控制，或保留桌面原始文件为权威来源'],
  ['17 家 sourceDate 为空，officialUrl 除飞V 外为空', '**未处理**：需要品牌补充资料日期与官网地址'],
  ['站长陈述时间线：11-07 称 6 家待核实，11-09 称 17 家可导入，无新增书面证据', '**未处理**：需要书面证据；已在依据表中注明转述日期'],
  ['节点口径矛盾：飞猫云 57≠63；Sogo 15 国 vs 五地区；唯兔云 / 隐形人 "50+" 与分地区合计不符', '**已并列展示，未选其一**；需品牌更正'],
  ['缺字段：倍率（微风、Firefly、闪跃）、分地区节点数（多家）、优惠码折扣或范围（隐形人、梯子云、大佬云、Sogo）', '**未处理**：页面显示"未提供"，不估算'],
  ['客服渠道：13 家资料没有具体渠道，页面只能写"以官网为准"', '**未处理**：需要品牌补充'],
  ['多家品牌自述（低延迟、晚高峰稳定、2.5Gbps、住宅 IP、最大带宽 1000Mbps）无凭证', '页面均标"资料自述"；**没有独立测试**'],
];
for (const [k, v] of status) md += `| ${k} | ${v} |\n`;
md += `\n## 5. 不得做的事（本次遵守）\n\n- 没有把 17 家一律设为 supported；没有编造订阅链接、速度或解锁情况；没有改动 17 家排序、已核实的套餐价格与推广链接。\n`;
fs.writeFileSync('CLASHNOTE_AIRPORT_DATA_CONFLICTS.md', md, 'utf8'); console.log('written', md.length);
