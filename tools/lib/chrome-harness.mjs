// 導入済みChromiumのCDPを利用する。追加パッケージ不要・ローカル検証専用。
import {spawn} from 'node:child_process';
import {createServer} from 'node:http';
import {readFile,mkdtemp,rm,mkdir} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {resolve,extname,sep} from 'node:path';
const root=fileURLToPath(new URL('../../',import.meta.url));
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.json':'application/json; charset=utf-8','.svg':'image/svg+xml','.png':'image/png','.md':'text/plain; charset=utf-8','.webmanifest':'application/manifest+json','.webp':'image/webp','.webm':'video/webm','.mp4':'video/mp4'};
export async function openHarness(executable, options={}){
 const checkedRoot=path=>{const target=resolve(root,path);if(target!==root&&!target.startsWith(root.endsWith(sep)?root:root+sep))throw Error('検証用サイトはリポジトリ内に限定');return target;};
 const primaryRoot=options.siteRoot?checkedRoot(options.siteRoot):root;
 let servedRoot=primaryRoot;
 const alternateRoot=options.alternateSiteRoot?checkedRoot(options.alternateSiteRoot):null;
 // 同じオリジン・サブパスで配信切替を再現する。設定済みの候補以外に切り替えない。
 const activateAlternateSite=()=>{if(!alternateRoot)throw Error('切替先の指定なし');servedRoot=alternateRoot;};
 const activatePrimarySite=()=>{servedRoot=primaryRoot;};
 const mount=options.mount||'/';
 if(!/^\/(?:[A-Za-z0-9_-]+\/)*$/.test(mount))throw Error('検証用パスが不正');
 const server=createServer(async(req,res)=>{
  try{
   const path=decodeURIComponent(new URL(req.url,'http://127.0.0.1').pathname);
   if(!path.startsWith(mount))throw Error('outside mount');
   const relative=path.slice(mount.length);
   const file=resolve(servedRoot,relative.endsWith('/')||!relative?relative+'index.html':relative);
   if(!file.startsWith(servedRoot.endsWith(sep)?servedRoot:servedRoot+sep))throw Error('outside');
   const bytes=await readFile(file);
   res.writeHead(200,{'Content-Type':mime[extname(file)]||'application/octet-stream','Cache-Control':'no-store'});res.end(bytes);
  }catch{res.writeHead(404);res.end('not found');}
 });
 await new Promise((r,j)=>{server.once('error',j);server.listen(0,'127.0.0.1',r);});
 const base='http://127.0.0.1:'+server.address().port+mount;
 const dir=resolve(root,'tools/.cache');await mkdir(dir,{recursive:true});
 const profile=await mkdtemp(resolve(dir,'chrome-qa-'));
 const child=spawn(executable,['--headless=new','--no-sandbox','--disable-dev-shm-usage','--disable-background-networking','--disable-component-update','--no-first-run','--no-default-browser-check','--remote-debugging-port=0','--user-data-dir='+profile,'--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1, EXCLUDE localhost','about:blank'],{stdio:['ignore','ignore','pipe']});
 let stderr='',spawnError=null;child.stderr.on('data',b=>{stderr=(stderr+b).slice(-16000)});child.on('error',e=>{spawnError=e;});
 const close=async()=>{if(child.exitCode===null){child.kill();await Promise.race([new Promise(r=>child.once('exit',r)),sleep(2000)]);}await new Promise(r=>server.close(r));await rm(profile,{recursive:true,force:true}).catch(()=>{});};
 try{
  let port;
  const startupDeadline=Date.now()+45000;
  while(Date.now()<startupDeadline){if(spawnError)throw spawnError;if(child.exitCode!==null||child.signalCode!==null)throw Error('Chrome終了: '+stderr);const data=await readFile(resolve(profile,'DevToolsActivePort'),'utf8').catch(()=>null);const candidate=Number(data?.split('\n')[0]);if(Number.isInteger(candidate)&&candidate>0&&candidate<=65535){port=candidate;break;}await sleep(150);}
  if(!port)throw Error('Chromeの接続先が見つかりません: '+stderr);
  const target=await fetch('http://127.0.0.1:'+port+'/json/new?about:blank',{method:'PUT'}).then(r=>r.json());
  const ws=new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((r,j)=>{ws.addEventListener('open',r,{once:true});ws.addEventListener('error',j,{once:true});});
  let seq=0;const pending=new Map(),errors=[];
  ws.addEventListener('message',event=>{const m=JSON.parse(event.data);if(m.id){const p=pending.get(m.id);if(!p)return;pending.delete(m.id);clearTimeout(p.timer);m.error?p.reject(Error(m.error.message)):p.resolve(m.result);}else if(m.method==='Runtime.exceptionThrown'){const x=m.params.exceptionDetails;errors.push(x.exception?.description||x.text);}});
  function send(method,params={}){
   return new Promise((resolve,reject)=>{const id=++seq,timer=setTimeout(()=>{pending.delete(id);reject(Error('CDP timeout '+method));},20000);pending.set(id,{resolve,reject,timer});ws.send(JSON.stringify({id,method,params}));});
  }
  await send('Page.enable');await send('Runtime.enable');await send('Network.enable');
  async function evaluate(expression){
   const r=await send('Runtime.evaluate',{expression,awaitPromise:true,returnByValue:true});
   if(r.exceptionDetails)throw Error(r.exceptionDetails.exception?.description||r.exceptionDetails.text);
   return r.result.value;
  }
  async function wait(expression,ms=18000){
   const until=Date.now()+ms;let last='';
   while(Date.now()<until){try{const x=await evaluate(expression);if(x)return x;}catch(e){last=e.message;}await sleep(80);}
   throw Error('wait timeout '+expression.slice(0,200)+' '+last);
  }
  return {base,send,evaluate,wait,errors,activateAlternateSite,activatePrimarySite,close:async()=>{ws.close();await close();}};
 }catch(e){await close();throw e;}
}
