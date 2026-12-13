// D-079-v3 / F-056-v3. Build the standalone game from local sources and assets.
import fs from 'node:fs';
import {brotliDecompressSync} from 'node:zlib';
import {fileURLToPath} from 'node:url';

const path = name => new URL(name, import.meta.url);
const read = name => fs.readFileSync(path(name), 'utf8').replaceAll('\r\n', '\n');
const asset = name => fs.readFileSync(path('assets/' + name)).toString('base64');
const vendor = name => brotliDecompressSync(fs.readFileSync(path('vendor/' + name + '.br'))).toString('base64');
const script = text => Buffer.from(text).toString('base64');

// These files intentionally share one module scope. Keep tactics separate for the simulator.
const modules = ['flight', 'textures', 'sea', 'squadron', 'air', 'effects', 'hud', 'main'];
const terrain = ['cape', 'atoll', 'port', 'ice', 'spire', 'landmarks'];
const data = {
    ...Object.fromEntries(terrain.map(key => [key, asset('terrain/' + key + '.png')])),
    three: vendor('three.module.min.js'),
    utils: vendor('BufferGeometryUtils.js'),
    loader: vendor('GLTFLoader.js'),
    scene: asset('scene.glb'),
    tactics: script(read('src/tactics.mjs')),
    program: script(modules.map(name => read('src/' + name + '.mjs')).join('\n'))
};

const html=`<!doctype html>
<html lang="zh-CN"><head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<!-- D-079-v3 / F-056-v3. Embedded Blender GLB + Three.js. Offline release.
${read('LICENSE')}
Three.js, GLTFLoader and BufferGeometryUtils
${read('vendor/LICENSE')}
-->
<meta name="robertdesk-background-type" content="threejs">
<meta name="robertdesk-background-id" content="threejs.cloud-run">
<meta name="author" content="Robert">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'nonce-cloudRunV1' blob:; style-src 'unsafe-inline'; connect-src blob:; img-src blob: data:; object-src 'none'; base-uri 'none'; form-action 'none'">
<title>云海突围</title>
<style>
html,body,canvas{position:absolute;inset:0;margin:0;width:100%;height:100%;overflow:hidden;pointer-events:none}
body{background:#05243b;color:#bdeeff;font:600 16px 'Microsoft YaHei UI',sans-serif;display:grid;place-items:center}
#note{position:relative;letter-spacing:2px}canvas{display:block}
</style></head>
<body><canvas id="world"></canvas><canvas id="deck"></canvas><span id="note">云海突围　·　正在进入航线</span>
<script nonce="cloudRunV1" type="module">
const data=${JSON.stringify(data)};
const urls=[];
function asBytes(name){
  const s=atob(data[name]), bytes=new Uint8Array(s.length);
  data[name]='';
  for(let i=0;i<s.length;i++)bytes[i]=s.charCodeAt(i);
  return bytes;
}
function moduleURL(name,deps={}){
  let s=new TextDecoder().decode(asBytes(name));
  for(const [key,value] of Object.entries(deps))s=s.replaceAll(key,value);
  const url=URL.createObjectURL(new Blob([s],{type:'text/javascript'}));
  urls.push(url);return url;
}
try{
  const three=moduleURL('three'),dependencies={'../three.module.min.js':three};
  dependencies['../utils/BufferGeometryUtils.js']=moduleURL('utils',dependencies);
  const appURL=moduleURL('program',{'./tactics.mjs':moduleURL('tactics')});
  const [T,L,app]=await Promise.all([import(three),import(moduleURL('loader',dependencies)),import(appURL)]);
  // Bitmap decoding is independent of a document's first visible paint.
  const terrain={};
  try{
    for(const key of ${JSON.stringify(terrain)}){
      const blob=new Blob([asBytes(key)],{type:'image/png'});
      terrain[key]=await createImageBitmap(blob,{imageOrientation:'flipY'});
    }
    await app.run(T,L.GLTFLoader,asBytes('scene').buffer,terrain);
  }catch(e){
    for(const image of Object.values(terrain))image.close();
    throw e;
  }
}catch(e){
  document.querySelector('#note').textContent='场景未加载，请使用支持 WebGL 2 的浏览器';
  window.chrome?.webview?.postMessage({type:'error',category:'scene-load'});
  if(!window.chrome?.webview)console.error(e);
}finally{urls.forEach(url=>URL.revokeObjectURL(url))}
</script></body></html>`;

const file = path('index.html');
fs.writeFileSync(file, html);
console.log(fileURLToPath(file), fs.statSync(file).size, 'bytes');
