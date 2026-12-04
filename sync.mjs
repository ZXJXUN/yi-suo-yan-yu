// 一蓑烟雨 · 一键同步到 GitHub 仓库
// 用法：
//   node sync.mjs                  把桌面最新主成品同步为 index.html
//   node sync.mjs --all            连满级版一起同步
//   node sync.mjs <本地html路径>    同步指定文件
// GitHub 凭据从本机 Windows 凭据管理器读取，不写入仓库、不打印。
import fs from 'node:fs';
import crypto from 'node:crypto';
import { spawnSync } from 'node:child_process';

const OWNER = 'ZXJXUN', REPO = 'yi-suo-yan-yu';
const DESKTOP = 'C:/Users/18858/Desktop';
const DEF_MAIN = DESKTOP + '/一蓑烟雨-心智.html';
const DEF_FULL = DESKTOP + '/一蓑烟雨-心智-满级.html';
const CURL = fs.existsSync('C:/Windows/System32/curl.exe') ? 'C:/Windows/System32/curl.exe' : 'curl';

const r = spawnSync('git', ['credential', 'fill'], {
  input: 'protocol=https\nhost=github.com\n\n', encoding: 'utf8'
});
const m = /^password=(.*)$/m.exec(r.stdout || '');
if (!m || !m[1].trim()) throw new Error('本机没有 GitHub 凭据；请先登录 GitHub Desktop 或配置 git 凭据');
const TOKEN = m[1].trim();

function api(method, p, body) {
  const cfg = '.gh_cfg_' + process.pid + '.tmp';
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
  const o = spawnSync(CURL, args, opt);
  try { fs.unlinkSync(cfg); } catch (e) { /* noop */ }
  const s = o.stdout || '', i = s.lastIndexOf('__HTTP__');
  if (i < 0) return { code: 0, data: {}, err: (o.stderr || '').slice(0, 200) };
  let d = {};
  try { d = JSON.parse(s.slice(0, i)); } catch (e) { /* noop */ }
  return { code: parseInt(s.slice(i + 8).trim(), 10), data: d, err: (o.stderr || '').slice(0, 200) };
}
function blobSha(b) {
  const h = crypto.createHash('sha1');
  h.update('blob ' + b.length + '\0');
  h.update(b);
  return h.digest('hex');
}
function put(name, file) {
  if (!fs.existsSync(file)) { console.log('跳过 ' + name + '：本地文件不存在 ' + file); return; }
  const b = fs.readFileSync(file), sha = blobSha(b);
  const p = '/repos/' + OWNER + '/' + REPO + '/contents/' + encodeURIComponent(name);
  const cur = api('GET', p);
  if (cur.code === 200 && cur.data.sha === sha) { console.log(name + ' 未变，跳过'); return; }
  const body = { message: 'sync: ' + name, content: b.toString('base64'), branch: 'main' };
  if (cur.code === 200) body.sha = cur.data.sha;
  for (let k = 1; k <= 3; k++) {
    const up = api('PUT', p, body);
    if (up.code === 200 || up.code === 201) { console.log(name + ' 已同步 ' + b.length + ' B'); return; }
    console.log(name + ' 第 ' + k + ' 次失败 code=' + up.code + ' ' + up.err);
    if (k === 3) throw new Error(name + ' 同步失败');
  }
}
const arg = process.argv.slice(2).find(a => !a.startsWith('--'));
put('index.html', arg || (fs.existsSync(DEF_MAIN) ? DEF_MAIN : 'index.html'));
if (process.argv.includes('--all')) put('full-level.html', DEF_FULL);
console.log('仓库：https://github.com/' + OWNER + '/' + REPO);
