import {BatchTranslator,TranslatorBacking} from './translator.js'
const registry=await (await fetch('./packs5.json')).json()
const cache=await globalThis.caches?.open('local-translation-v2').catch(()=>null)
const temp=new Map()
const cached=async key=>temp.has(key)||await cache?.match(key).catch(()=>null)

const previousIT={"vocab": {"name": "https://bergamot.s3.amazonaws.com/models/enit/vocab.enit.spm", "size": 814128, "expectedSha256Hash": "de8cbeb79e0139304bfa47e8559f2447016bf9906225a97d3df1baed4de8f3a3"}, "lex": {"name": "https://bergamot.s3.amazonaws.com/models/enit/lex.50.50.enit.s2t.bin", "size": 4489920, "expectedSha256Hash": "bb1fad3b3f6a13ebce1698cf7f39ca736c4dea4525f3dab5e1a78436f07445e6"}, "model": {"name": "https://bergamot.s3.amazonaws.com/models/enit/model.enit.intgemm.alphas.bin", "size": 17140836, "expectedSha256Hash": "a5ce3723f62ead92a0e0373b6df0ad8e3e6d22963adb1333984206e33b8b6c61"}}
if((await Promise.all(Object.values(previousIT).map(f=>cached(new URL('./packs/'+f.expectedSha256Hash,location.href).href)))).every(Boolean))registry.enit=previousIT
const entries=Object.entries(registry).map(([k,files])=>({from:k.slice(0,2),to:k.slice(2),files}))
const files=p=>Object.values(registry[p.replace('-','')]).filter(f=>f.name)
const path=h=>new URL('./packs/'+h,location.href).href
let worker,pair,queue=Promise.resolve()
class Local extends TranslatorBacking{
 async loadModelRegistery(){return entries}
 async fetch(url,h){return temp.get(path(h))?.slice(0)??(await cache.match(path(h))).arrayBuffer()}
}
async function read(f,signal,report){
 const key=path(f.expectedSha256Hash)
 if(await cached(key))return
 const load=async url=>{
 const r=await fetch(url,{cache:'force-cache',credentials:'omit',referrerPolicy:'no-referrer',signal})
 if(!r.ok)throw Error('HTTP '+r.status)
 return await r.arrayBuffer()
 }
 let bytes
 if(f.parts){
  const buffer=new Uint8Array(f.size);let offset=0
  for(const [i,part] of f.parts.entries()){report(i+1,f.parts.length);const chunk=new Uint8Array(await load(part));buffer.set(chunk,offset);offset+=chunk.length}
  bytes=buffer.buffer
 }else bytes=await load(f.name)
 const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),v=>v.toString(16).padStart(2,'0')).join('')
 if(hash!==f.expectedSha256Hash)throw Error('文件不完整')
 try{await cache.put(key,new Response(bytes))}
 catch{temp.set(key,bytes);document.getElementById('memory').hidden=false}
}
function run(p,text){
 const task=queue.then(async()=>{
  if(pair!==p){
   await worker?.delete()
   worker=new BatchTranslator({workers:1},new Local({}));pair=p
  }
  const [from,to]=p.split('-')
  let timer
  try{
   return (await Promise.race([worker.translate({from,to,text,html:false}),new Promise((_,reject)=>timer=setTimeout(()=>reject(Error('试译超时')),60000))])).target.text
  }catch(e){await worker?.delete();pair=null;throw e}finally{clearTimeout(timer)}
 })
 queue=task.catch(()=>{})
 return task
}
export async function installed(p){return (await Promise.all(files(p).map(f=>cached(path(f.expectedSha256Hash))))).every(Boolean)}
export async function prepare(p,signal,progress){
 let n=0
 const list=files(p)
 for(const f of list){progress('准备文件 '+(++n)+'/'+list.length);try{await read(f,signal,(i,count)=>progress("文件 "+n+"/"+list.length+" · "+i+"/"+count))}catch(e){throw Error('文件 '+n+' · '+(e.name==='TypeError'?'连接失败':e.message))}}
 return {translate:async text=>{
 try{return await run(p,text)}catch(e){
  for(const f of list)await read(f,undefined,()=>{})
  return run(p,text)
 }
}}
}
