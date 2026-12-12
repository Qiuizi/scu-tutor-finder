// End-to-end test of the actual file: entry point. No browser extension,
// network test account, existing profile or additional npm dependency needed.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { setTimeout as wait } from 'node:timers/promises';

const root = fileURLToPath(new URL('../', import.meta.url));
const browserPath = [process.env.CHROME_PATH, 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', '/usr/bin/google-chrome',
  '/usr/bin/chromium','/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'].find(p => p && existsSync(p));
if (!browserPath) throw Error('Set CHROME_PATH to the path of Chrome or Edge.');
const tmp = path.join(root,'.tmp');
mkdirSync(tmp,{recursive:true});
const folder = mkdtempSync(path.join(tmp,'browser-'));
const artifact = process.argv.includes('--release')
  ? path.join(root,'release','Tutor-'+JSON.parse(readFileSync(path.join(root,'package.json'))).version+'-Offline.html')
  : path.join(root,'web/public/shortlist.html');
assert.ok(existsSync(artifact), 'Build the artifact before testing.');
const proc = spawn(browserPath, [
  '--headless=new', '--no-first-run', '--disable-background-networking', '--disable-extensions',
  '--user-data-dir='+path.join(folder,'profile'), '--remote-debugging-pipe', 'about:blank'
], { windowsHide:true, stdio:['ignore','ignore','ignore','pipe','pipe'] });
const requests = new Map(), errors = [], external = [];
let seq = 0, session, buffer = '';
proc.stdio[4].setEncoding('utf8');
proc.stdio[4].on('data', chunk => {
  buffer += chunk;
  for (let pos; (pos = buffer.indexOf('\0')) >= 0;) {
    const msg = JSON.parse(buffer.slice(0,pos));
    buffer = buffer.slice(pos+1);
    if (msg.method==='Runtime.exceptionThrown') errors.push(msg.params.exceptionDetails.exception?.description);
    if (msg.method==='Network.requestWillBeSent' && /^https?:/.test(msg.params.request.url)) external.push(msg.params.request.url);
    if (msg.method==='Log.entryAdded' && msg.params.entry.level==='error') errors.push(msg.params.entry.text);
    const p = requests.get(msg.id);
    if (p) {
      requests.delete(msg.id);
      clearTimeout(p.timer);
      if (msg.error) p.reject(Error(msg.error.message)); else p.resolve(msg.result);
    }
  }
});
function send(method, params = {}, sessionId = session) {
  return new Promise((resolve,reject) => {
    const id = ++seq;
    const timer = setTimeout(() => reject(Error('Timed out: '+method)),12000);
    requests.set(id,{resolve,reject,timer});
    proc.stdio[3].write(JSON.stringify({id,method,params,sessionId})+'\0');
  });
}
async function js(expression) {
  const r = await send('Runtime.evaluate', {expression, returnByValue:true,awaitPromise:true,userGesture:true});
  if (r.exceptionDetails) throw Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text);
  return r.result.value;
}
async function until(condition, message) {
  for (let i=0;i<100;i++) {
    if (await condition()) return;
    await wait(55);
  }
  throw Error(message + ' ' + errors.join(' '));
}
const click = sel => js('document.querySelector('+JSON.stringify(sel)+').click()');
const input = q => js('document.querySelector("#query").value='+JSON.stringify(q)+';document.querySelector("#query").dispatchEvent(new Event("input"))');
const size = (width,height) => send('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:false});
async function shot(name) {
  await wait(250);
  const r = await send('Page.captureScreenshot',{format:'png'});
  writeFileSync(path.join(tmp,name+'.png'),Buffer.from(r.data,'base64'));
}
const recordCount = () => js('document.querySelectorAll(".record").length');
const noOverflow = async () => assert.ok(await js('document.documentElement.scrollWidth <= innerWidth && (!document.querySelector("dialog").open || document.querySelector("dialog").scrollWidth <= document.querySelector("dialog").clientWidth)'));
async function upload(files) {
  const {root} = await send('DOM.getDocument');
  const {nodeId} = await send('DOM.querySelector',{nodeId:root.nodeId,selector:'#files'});
  await send('DOM.setFileInputFiles',{nodeId,files:files.map(f=>path.join(folder,f))});
}
try {
  const {targetInfos} = await send('Target.getTargets');
  const {targetId} = targetInfos.find(t=>t.type==='page');
  session = (await send('Target.attachToTarget',{targetId,flatten:true})).sessionId;
  for (const name of ['Page','Runtime','Network','Log','DOM']) await send(name+'.enable');
  await send('Browser.setDownloadBehavior',{behavior:'allow',downloadPath:folder});
  await size(1340,940);
  await send('Page.navigate',{url:pathToFileURL(artifact).href});
  await until(async()=>await recordCount()===6,'Initial render failed');
  await noOverflow();
  await shot('home');
  await input('机器学习');
  assert.equal(await recordCount(),3);
  await click('[data-row="0"]');
  await input('医学影像');
  assert.equal(await recordCount(),1);
  await click('[data-row="3"]');
  await input('机器学习');
  await click('[data-row="1"]');
  await until(()=>js('!document.querySelector("#toast").textContent'),'Notification did not settle');
  await shot('shortlist');
  await click('#compare');
  assert.equal(await js('document.querySelectorAll(".comparison article").length'),3);
  assert.match(await js('document.querySelector("#body").innerText'),/共同方向：机器学习/);
  assert.match(await js('document.querySelector("#body").innerText'),/身份关联待核实/);
  await shot('compare');
  await size(375,812);
  await noOverflow();
  await shot('compare-mobile');
  await click('#close');
  await click('#reset');
  assert.equal(await recordCount(),6);
  await noOverflow();
  assert.ok(await js('document.querySelector(".tray .title h2").clientHeight < 38'));
  await shot('mobile');
  await click('[data-row="2"]');
  await click('[data-row="4"]');
  assert.equal(await js('document.querySelector("#amount").innerText'),'4 / 4');
  await input('无相应数据');
  await click('.empty button');
  assert.equal(await recordCount(),6);
  await click('#clear');
  assert.ok(await js('document.querySelector("#compare").disabled'));
  const t = {name:'记录甲',research:['机器学习','<img src=x onerror=alert(1)>'],source:'homepage',email:'test@example.invalid',office:'hidden-office'};
  writeFileSync(path.join(folder,'legacy.json'),JSON.stringify([t]));
  writeFileSync(path.join(folder,'college.json'),JSON.stringify({collegeName:'样例分院',teachers:[{...t,source:'yz-catalog'}, ...Array.from({length:32},(_,i)=>({name:'合成'+i,research:['图像处理']}))]}));
  writeFileSync(path.join(folder,'bad.json'),'[invalid');
  await upload(['legacy.json','college.json']);
  await until(async()=>await recordCount()===30,'Mixed import failed');
  await click('#more');
  assert.equal(await recordCount(),34);
  await noOverflow();
  await input('机器学习');
  assert.equal(await recordCount(),2);
  assert.match(await js('document.querySelector("#results").innerText'),/同名或重复记录/);
  assert.equal(await js('document.querySelectorAll("#results img").length'),0);
  await click('[data-row="0"]');
  await click('[data-row="1"]');
  await upload(['legacy.json','bad.json']);
  await until(()=>js('!document.querySelector("#warning").hidden'),'Malformed file was not rejected');
  assert.equal(await recordCount(),2);
  assert.equal(await js('document.querySelector("#amount").innerText'),'2 / 4');
  await click('#compare');
  await click('#dialogActions button');
  await until(()=>existsSync(path.join(folder,'Tutor-Shortlist.md')),'Download failed: '+readdirSync(folder));
  const text = readFileSync(path.join(folder,'Tutor-Shortlist.md'),'utf8');
  assert.match(text,/共同方向（标签相同）：机器学习/);
  assert.doesNotMatch(text,/记录甲|example.invalid|hidden-office|onerror|<img/);
  await click('#close');
  await upload(['legacy.json']);
  await until(()=>js('document.querySelector("dialog").open'),'Missing replacement confirmation');
  await click('#dialogActions button:first-child');
  assert.equal(await recordCount(),2);
  await click('#sample');
  await click('#dialogActions button:last-child');
  assert.equal(await recordCount(),6);
  assert.equal(await js('document.querySelector("#amount").innerText'),'0 / 4');
  await size(320,660);
  await noOverflow();
  assert.ok(await js('document.querySelector(".tray .title h2").clientHeight < 38'));
  assert.deepEqual(errors,[]);
  assert.deepEqual(external,[]);
  console.log('PASS: offline entry, mixed imports, data replacement, shared tags, missing evidence, candidate limits, real Markdown download, 1340/375/320px, zero HTTP(S) requests.');
} finally {
  if (proc.exitCode===null) {
    try { await send('Browser.close'); } catch { proc.kill(); }
  }
  for(const p of requests.values()) clearTimeout(p.timer);
}
