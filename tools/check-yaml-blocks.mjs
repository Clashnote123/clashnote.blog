import fs from 'node:fs'; import { createRequire } from 'node:module';
const y = createRequire(import.meta.url)('js-yaml'); const fence = '`'.repeat(3);
let total = 0, bad = 0;
for (const f of fs.readdirSync('source/_posts')) {
  const t = fs.readFileSync('source/_posts/' + f, 'utf8'); const re = new RegExp(fence + 'yaml\\n([\\s\\S]*?)' + fence, 'g');
  for (const m of t.matchAll(re)) { total++; try { y.load(m[1]); } catch (e) { bad++; console.log('YAML ERR', f, e.message.split('\n')[0]); } if (/\t/.test(m[1])) { bad++; console.log('TAB', f); } }
}
console.log('yaml blocks', total, 'bad', bad);
