// D-079-v3 / F-056-v3. Check the standalone entry and its embedded dependencies.
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {brotliDecompressSync} from 'node:zlib';

const root=fileURLToPath(new URL('../',import.meta.url));
const entry=process.argv[2]||path.join(root,'index.html');
const html=fs.readFileSync(entry,'utf8');
assert.match(html,/name="robertdesk-background-type" content="threejs"/);
assert.match(html,/name="robertdesk-background-id" content="threejs.cloud-run"/);
assert.match(html,/<title>云海突围<\/title>/);
assert.match(html,/name="author" content="Robert"/);
assert.doesNotMatch(html,/<(script|img|link|iframe)\b[^>]*(src|href)\s*=/i);
const packed=JSON.parse(html.match(/const data=(\{[^\n]+\});/)[1]);
const source=path.join(root,'src');
const modules=['flight','textures','sea','squadron','air','effects','hud','main'];
for(const name of ['cape','atoll','port','ice','spire','landmarks']){
    const bytes=Buffer.from(packed[name],'base64');
    assert.equal(bytes.toString('ascii',1,4),'PNG');
    assert.deepEqual([bytes.readUInt32BE(16),bytes.readUInt32BE(20)],name==='landmarks'?[1536,1024]:[1024,1536]);
    assert(bytes.equals(fs.readFileSync(path.join(root,'assets','terrain',name+'.png'))),name+' texture');
}
assert.equal(Buffer.from(packed.tactics,'base64').toString('utf8').replaceAll('\r\n','\n'),
    fs.readFileSync(path.join(source,'tactics.mjs'),'utf8').replaceAll('\r\n','\n'));
const program=Buffer.from(packed.program,'base64').toString('utf8');
const normalize=text=>text.replaceAll('\r\n','\n');
const expected=modules.map(name=>fs.readFileSync(path.join(source,name+'.mjs'),'utf8')).join('\n');
assert(normalize(program)===normalize(expected),'rebuild the offline game after editing its sources');
const model=Buffer.from(packed.scene,'base64');
assert.equal(model.readUInt32LE(8),model.length);
const gltf=JSON.parse(model.toString('utf8',20,20+model.readUInt32LE(12)));
assert.equal(gltf.asset.extras.author,'Robert');
assert.deepEqual(gltf.nodes.map(n=>n.name),['Hero','Dart','Manta','Bulwark','Supply','Boss1','Boss2','Boss3']);
assert.equal(gltf.buffers[0].uri,undefined);

assert(model.equals(fs.readFileSync(path.join(root,'assets','scene.glb'))),'stale model');
for(const [key,file] of Object.entries({
    three:'three.module.min.js',loader:'GLTFLoader.js',utils:'BufferGeometryUtils.js'
})){
    const br=fs.readFileSync(path.join(root,'vendor',file+'.br'));
    assert(brotliDecompressSync(br).equals(Buffer.from(packed[key],'base64')), file);
}
for(const file of ['LICENSE','vendor/LICENSE']){
    const license=fs.readFileSync(path.join(root,file),'utf8');
    assert(normalize(html).includes(normalize(license).trim()), file);
}

// Link the embedded modules in memory and exercise the actual GLB loader without a browser.
function moduleURL(name, imports={}) {
    let text=Buffer.from(packed[name],'base64').toString('utf8');
    for(const [specifier,url] of Object.entries(imports)) {
        text=text.replaceAll(specifier,url);
    }
    return 'data:text/javascript;base64,'+Buffer.from(text).toString('base64');
}
const imports={'../three.module.min.js':moduleURL('three')};
imports['../utils/BufferGeometryUtils.js']=moduleURL('utils',imports);
const {GLTFLoader}=await import(moduleURL('loader',imports));
const {run}=await import(moduleURL('program',{'./tactics.mjs':moduleURL('tactics')}));
assert.equal(typeof run,'function');
const parsed=await new GLTFLoader().parseAsync(Uint8Array.from(model).buffer,'');
assert.deepEqual(parsed.scene.children.map(mesh=>mesh.name),gltf.nodes.map(node=>node.name));
console.log('Offline entry, module imports, eight model nodes, six textures and both licenses OK');
