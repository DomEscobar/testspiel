// GLB-Optimierung: Texturen -> WebP, Attribute quantisieren (keine WASM-Decoder noetig)
import {NodeIO} from '@gltf-transform/core';import {ALL_EXTENSIONS} from '@gltf-transform/extensions';
import {dedup,prune,quantize,textureCompress,weld} from '@gltf-transform/functions';import sharp from 'sharp';import fs from 'fs';
const [,,S]=process.argv;const io=new NodeIO().registerExtensions(ALL_EXTENSIONS);
const L=[['monster_rig','monster',1536],['hazmat_rig','hazmat',1024],['mould_rig','mould',1024],['arm','arm',1024],['vending_p','vending',768],['cabinet_p','cabinet',512],['props','props',0]];
await Promise.all(L.map(async([i,o,t])=>{const d=await io.read(`${S}/${i}.glb`);
 await d.transform(dedup(),prune(),weld());
 if(t){await d.transform(textureCompress({encoder:sharp,targetFormat:'webp',resize:[t,t],quality:82,slots:/baseColor/}),textureCompress({encoder:sharp,targetFormat:'webp',resize:[Math.min(t,1024),Math.min(t,1024)],quality:86,slots:/normal/}),textureCompress({encoder:sharp,targetFormat:'webp',resize:[512,512],quality:75,slots:/metallic|occlusion/}));}
 await d.transform(quantize({quantizePosition:14,quantizeNormal:10,quantizeTexcoord:12,quantizeWeight:8}));
 await io.write(`public/a/mdl/${o}.glb`,d);console.log(o,(fs.statSync(`public/a/mdl/${o}.glb`).size/1024|0)+' KB',d.getRoot().listExtensionsUsed().map(e=>e.extensionName).join())}));
