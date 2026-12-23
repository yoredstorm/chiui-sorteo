// Builds the original CHIHUI host mascot asset (GLB) from project-owned primitives.
// No third-party model or texture is used; the generated file is covered by the repository MIT license.
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import * as THREE from 'three';
import {GLTFExporter} from 'three/addons/exporters/GLTFExporter.js';

// GLTFExporter uses FileReader for binary blobs; provide the small subset it needs in Node.
if (typeof globalThis.FileReader === 'undefined') {
  globalThis.FileReader = class {
    readAsArrayBuffer(blob) {
      blob.arrayBuffer().then(buffer => { this.result = buffer; this.onloadend?.({target: this}); });
    }
  };
}

const fur = new THREE.MeshStandardMaterial({name: 'Fur', color: '#d99a62', roughness: .82, metalness: .02});
const cream = new THREE.MeshStandardMaterial({name: 'Cream', color: '#fff1dc', roughness: .86});
const dark = new THREE.MeshStandardMaterial({name: 'Dark', color: '#35211d', roughness: .55});
const pink = new THREE.MeshStandardMaterial({name: 'Pink', color: '#e9989e', roughness: .8});
const collarMat = new THREE.MeshStandardMaterial({name: 'Collar', color: '#7c4dff', roughness: .48, metalness: .15});
const gold = new THREE.MeshStandardMaterial({name: 'Gold', color: '#f6c96d', roughness: .3, metalness: .78});

const mesh = (geometry, material, name, position = [0,0,0], scale = [1,1,1], rotation = [0,0,0]) => {
  const m = new THREE.Mesh(geometry, material);
  m.name = name; m.position.set(...position); m.scale.set(...scale); m.rotation.set(...rotation);
  return m;
};
const sphere = (radius, material, name, position, scale = [1,1,1], rotation = [0,0,0]) => mesh(new THREE.SphereGeometry(radius, 24, 18), material, name, position, scale, rotation);
const capsule = (radius, length, material, name, position, scale = [1,1,1], rotation = [0,0,0]) => mesh(new THREE.CapsuleGeometry(radius, length, 8, 16), material, name, position, scale, rotation);
const cone = (radius, height, material, name, position, scale = [1,1,1], rotation = [0,0,0]) => mesh(new THREE.ConeGeometry(radius, height, 18), material, name, position, scale, rotation);

const root = new THREE.Group(); root.name = 'ChihuiHost';
// Body and chest
root.add(sphere(.3, fur, 'Body', [0, .62, -0.02], [1, 1.32, .92]));
root.add(sphere(.2, cream, 'Chest', [0, .6, .2], [1, 1.3, .52]));
// Legs
for (const [name, x, z, y] of [['LegFL', -.15, .14, .2], ['LegFR', .15, .14, .2], ['LegBL', -.2, -.12, .18], ['LegBR', .2, -.12, .18]]) {
  root.add(capsule(.06, .2, fur, name, [x, y, z]));
  root.add(sphere(.075, cream, name + 'Paw', [x, y - .17, z + .035], [1, .66, 1.2]));
}
// Head group
const head = new THREE.Group(); head.name = 'Head'; head.position.set(0, 1.16, .03);
head.add(sphere(.3, fur, 'Skull', [0, 0, 0], [1.12, .98, .95]));
head.add(sphere(.12, fur, 'CheekL', [-.19, -.07, .12], [.9, .85, .9]));
head.add(sphere(.12, fur, 'CheekR', [.19, -.07, .12], [.9, .85, .9]));
head.add(sphere(.15, cream, 'Muzzle', [0, -.07, .24], [1.08, .8, 1.0]));
head.add(sphere(.045, dark, 'Nose', [0, -.02, .39], [1.05, .82, .9]));
head.add(sphere(.043, dark, 'EyeL', [-.115, .055, .255]));
head.add(sphere(.043, dark, 'EyeR', [.115, .055, .255]));
head.add(sphere(.013, cream, 'GlintL', [-.128, .07, .292]));
head.add(sphere(.013, cream, 'GlintR', [.102, .07, .292]));
const smile = mesh(new THREE.TorusGeometry(.065, .011, 8, 18, Math.PI), dark, 'Smile', [0, -.085, .365], [1, .75, .5], [0, 0, Math.PI]);
head.add(smile);
for (const side of [-1, 1]) {
  const ear = new THREE.Group(); ear.name = side < 0 ? 'EarL' : 'EarR'; ear.position.set(side * .17, .2, -.01); ear.rotation.z = -side * .3;
  ear.add(cone(.12, .36, fur, 'EarOuter', [0, .18, 0], [1, 1, .55]));
  ear.add(cone(.066, .26, pink, 'EarInner', [0, .16, .04], [1, 1, .32]));
  head.add(ear);
}
root.add(head);
// Collar and medallion
root.add(mesh(new THREE.TorusGeometry(.205, .042, 12, 28), collarMat, 'Collar', [0, .92, .02], [1, .85, 1], [Math.PI / 2, 0, 0]));
root.add(mesh(new THREE.CylinderGeometry(.065, .065, .022, 20), gold, 'Medallion', [0, .85, .245], [1, 1, 1], [Math.PI / 2, 0, 0]));
// Arms
for (const side of [-1, 1]) {
  const arm = new THREE.Group(); arm.name = side < 0 ? 'ArmL' : 'ArmR'; arm.position.set(side * .29, .8, .05);
  arm.add(capsule(.062, .22, fur, 'Limb', [0, -.13, 0]));
  arm.add(sphere(.075, cream, 'Paw', [0, -.28, .015], [1, .82, 1.05]));
  root.add(arm);
}
// Tail
const tail = new THREE.Group(); tail.name = 'Tail'; tail.position.set(0, .62, -.27);
tail.add(capsule(.045, .22, fur, 'TailA', [0, .14, -.04], [1, 1, 1], [.35, 0, 0]));
tail.add(sphere(.06, cream, 'TailTip', [0, .32, -.02], [1, 1.2, 1]));
root.add(tail);

const exporter = new GLTFExporter();
const buffer = await exporter.parseAsync(root, {binary: true});
const here = path.dirname(fileURLToPath(import.meta.url));
const output = path.resolve(here, '../src/assets/mascot-chihuahua.glb');
fs.writeFileSync(output, Buffer.from(buffer));
console.log('Wrote', output, fs.statSync(output).size, 'bytes');
