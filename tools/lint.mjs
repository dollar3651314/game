// 约定检查：只有平台实现与入口文件可以访问 tt / window / document / localStorage。
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';

const root = new URL('..', import.meta.url).pathname;
const allowed = new Set([
  'src/platform/web.ts',
  'src/platform/douyin.ts',
  'src/platform/tt.d.ts',
  'src/main.web.ts',
  'src/main.douyin.ts',
]);
const banned = [/\bwindow\./, /\bdocument\./, /\blocalStorage\b/, /\btt\./, /\bsetTimeout\(/, /\bsetInterval\(/];

const files = [];
const walk = (d) => {
  for (const f of readdirSync(d)) {
    const p = join(d, f);
    if (statSync(p).isDirectory()) walk(p);
    else if (p.endsWith('.ts')) files.push(p);
  }
};
walk(join(root, 'src'));

let bad = 0;
for (const f of files) {
  const rel = relative(root, f);
  if (allowed.has(rel)) continue;
  readFileSync(f, 'utf8')
    .split('\n')
    .forEach((line, i) => {
      if (line.trim().startsWith('//') || line.trim().startsWith('*')) return;
      for (const re of banned) {
        if (re.test(line)) {
          console.error(`${rel}:${i + 1}  不允许直接使用 ${re.source}（请走 platform 接口或 Level 的 timers）`);
          bad++;
        }
      }
    });
}
if (bad) process.exit(1);
console.log(`lint ok：${files.length} 个文件符合平台隔离约定`);
