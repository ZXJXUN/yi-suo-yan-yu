// 维护者用：把本地最新 index.html 同步到 GitHub 仓库（token 从本机凭据管理器读取，不入库）
// 用法：node sync.mjs            同步 index.html
//       node sync.mjs --all      连同 full-level.html 一起同步
import fs from 'node:fs';
import { spawnSync } from 'node:child_process';
const OWNER = 'ZXJXUN', REPO = 'yi-suo-yan-yu';
const CURL = fs.existsSync('C:/Windows/System32/curl.exe') ? 'C:/Windows/System32/curl.exe' : 'curl';
const r = spawnSync('git', ['credential', 'fill'], { input: 'protocol=https\nhost=github.com\n\n', encoding: 'utf8' });
const m = /^password=(.*)$/m.exec(r.stdout || '');
if (!m) throw new Error('本机没有 GitHub 凭据，请先登录 GitHub Desktop 或配置 git 凭据');
const TOKEN = m[1].trim();
function api(method, p, body) {
  const cfg = '.gh_cfg_tmp';
  fs.writeFileSync(cfg, [
    'header = "Authorization: Bearer ' + TOKEN + '"',
    'header = "Accept: application/vnd.github+json"',
    'header = "User-Agent: wb-game-sync"',
    ...(body ? ['header = "Content-Type: application/json"'] : [])
  ].join('\n') + '\n');
  const args = ['-sS', '-m', '60', '--config', cfg, '-X', method,
    'https://api.github.com' + p, '-w', '\n__HTTP__%{http_code}'];
  const opt = { encoding: 'utf8', maxBuffer: 32 * 1024 * 1024 };
  if (body) { args.push('--data-binary', '@-'); opt.input = JSON.stringify(body); }
  const out = spawnSync(CURL, args, opt);
  try { fs.unlinkSync(cfg); } catch (e) {}
  const s = out.stdout || '', i = s.lastIndexOf('__HTTP__');
  return { code: parseInt(s.slice(i + 8).trim(), 10), data: JSON.parse(s.slice(0, i) || '{}') };
}
function put(name, file) {
  const b64 = fs.readFileSync(file).toString('base64');
  const cur = api('GET', '/repos/' + OWNER + '/' + REPO + '/contents/' + encodeURIComponent(name));
  const body = { message: 'sync: ' + name, content: b64, branch: 'main' };
  if (cur.code === 200) body.sha = cur.data.sha;
  const up = api('PUT', '/repos/' + OWNER + '/' + REPO + '/contents/' + encodeURIComponent(name), body);
  console.log(name, up.code === 200 || up.code === 201 ? 'OK' : 'FAILED ' + up.code);
}
put('index.html', 'index.html');
if (process.argv.includes('--all')) put('full-level.html', 'full-level.html');
console.log('查看: https://github.com/' + OWNER + '/' + REPO);
