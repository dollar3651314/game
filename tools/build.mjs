// 构建脚本：node tools/build.mjs <douyin|web>... [--serve]
//   douyin → dist/douyin/{game.js,game.json,project.config.json}
//   web    → dist/web/{game.js,index.html}
// 环境变量 DOUYIN_APPID 可在构建时覆盖 project.config.json 里的 appid（例如临时用其他 AppID 构建）。
import * as esbuild from 'esbuild';
import { copyFileSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const serve = args.includes('--serve');
const targets = args.filter((a) => !a.startsWith('--'));
if (targets.length === 0) targets.push('douyin');

const common = {
  bundle: true,
  format: 'iife',
  // 抖音小游戏运行时按 ES2017 处理，避免可选链等新语法在低版本基础库上出问题
  target: 'es2017',
  legalComments: 'none',
  logLevel: 'info',
};

async function buildDouyin() {
  const out = join(root, 'dist/douyin');
  rmSync(out, { recursive: true, force: true });
  mkdirSync(out, { recursive: true });
  await esbuild.build({
    ...common,
    entryPoints: [join(root, 'src/main.douyin.ts')],
    outfile: join(out, 'game.js'),
    minify: true,
    sourcemap: false,
  });
  copyFileSync(join(root, 'platform/douyin/game.json'), join(out, 'game.json'));
  const cfg = JSON.parse(readFileSync(join(root, 'platform/douyin/project.config.json'), 'utf8'));
  if (process.env.DOUYIN_APPID) cfg.appid = process.env.DOUYIN_APPID;
  writeFileSync(join(out, 'project.config.json'), JSON.stringify(cfg, null, 2) + '\n');
  // 防回归：抖音包里不应出现 DOM API
  const js = readFileSync(join(out, 'game.js'), 'utf8');
  for (const bad of ['document.', 'window.', 'localStorage']) {
    if (js.includes(bad))
      throw new Error(`dist/douyin/game.js 含有浏览器 API「${bad}」，请检查是否误引用了 web 平台代码`);
  }
}

async function buildWeb() {
  const out = join(root, 'dist/web');
  rmSync(out, { recursive: true, force: true });
  mkdirSync(out, { recursive: true });
  copyFileSync(join(root, 'web/index.html'), join(out, 'index.html'));
  const opts = {
    ...common,
    entryPoints: [join(root, 'src/main.web.ts')],
    outfile: join(out, 'game.js'),
    sourcemap: true,
  };
  if (!serve) {
    await esbuild.build(opts);
    return;
  }
  const ctx = await esbuild.context(opts);
  await ctx.watch();
  const port = Number(process.env.PORT) || 5173;
  const { hosts } = await ctx.serve({ servedir: out, port });
  console.log(`\n本地试玩：http://${hosts?.[0] ?? 'localhost'}:${port}/  （改代码后刷新页面即可）`);
  console.log('模拟广告异常：加 ?ad=cancel 或 ?ad=error；假广告时长：?adms=500\n');
}

for (const t of targets) {
  if (t === 'douyin') await buildDouyin();
  else if (t === 'web') await buildWeb();
  else throw new Error(`未知构建目标：${t}`);
}
