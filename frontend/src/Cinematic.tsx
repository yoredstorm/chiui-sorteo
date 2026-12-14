import React from 'react';
import {useFrame,useThree} from '@react-three/fiber';
export function CameraMotion({draw,clock,reduced}:{draw:{finish_at:number}|null,clock:React.RefObject<number>,reduced:boolean}){const {camera}=useThree();useFrame(()=>{const age=draw?(Date.now()+clock.current-draw.finish_at)/1000:-1;const zoom=!reduced&&age>=0&&age<5?.32*Math.sin(Math.PI*age/5):0;camera.position.z=10.5-zoom;});return null}
