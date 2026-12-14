import {useEffect,useRef} from 'react';
import {useFrame,useThree} from '@react-three/fiber';
import * as THREE from 'three';
import {EffectComposer} from 'three/addons/postprocessing/EffectComposer.js';
import {RenderPass} from 'three/addons/postprocessing/RenderPass.js';
import {UnrealBloomPass} from 'three/addons/postprocessing/UnrealBloomPass.js';
import {OutputPass} from 'three/addons/postprocessing/OutputPass.js';
export function CinematicBloom(){const {gl,scene,camera,size}=useThree();const ref=useRef<EffectComposer|null>(null);
 useEffect(()=>{const composer=new EffectComposer(gl);const render=new RenderPass(scene,camera);const bloom=new UnrealBloomPass(new THREE.Vector2(size.width,size.height),.32,.38,1.25);const output=new OutputPass();composer.addPass(render);composer.addPass(bloom);composer.addPass(output);ref.current=composer;return()=>{ref.current=null;bloom.dispose();output.dispose();composer.dispose()}},[gl,scene,camera]);
 useEffect(()=>{ref.current?.setPixelRatio(Math.min(gl.getPixelRatio(),1.5));ref.current?.setSize(size.width,size.height)},[gl,size.width,size.height]);
 useFrame((_,delta)=>{if(ref.current)ref.current.render(delta);else gl.render(scene,camera)},1);return null;
}
export function CameraMotion({draw,clock,reduced}:{draw:{finish_at:number}|null,clock:React.RefObject<number>,reduced:boolean}){const {camera}=useThree();useFrame(()=>{const age=draw?(Date.now()+clock.current-draw.finish_at)/1000:-1;const zoom=!reduced&&age>=0&&age<5?.32*Math.sin(Math.PI*age/5):0;camera.position.z=10.5-zoom;});return null}
