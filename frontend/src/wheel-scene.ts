import type {Draw,Person,Room} from './types';

export const TWO_ACT_MIN=80, TWO_ACT_BLOCK=24;

export type TwoActInfo={stage:1|2;people:Person[];draw:Draw;groupIndex:number|null;groupCount:number};
export type WheelScene={visual:Room;twoAct:TwoActInfo|null;wheelRoom:Room};

export function wheelPeople(room:Room):Person[]{
 const pool=room.draw?.pool;
 if(pool?.length){
  const byId=new Map(room.participants.map(person=>[person.id,person]));
  const mapped:Person[]=[];
  for(const id of pool){const person=byId.get(id);if(!person)return room.participants;mapped.push(person);}
  return mapped;
 }
 if(!room.draw&&room.unique_winners){
  const won=new Set(room.history.map(entry=>entry.winner.id));
  return room.participants.filter(person=>!won.has(person.id));
 }
 return room.participants;
}

export function visualRoom(room:Room):Room{
 const people=wheelPeople(room);
 return people===room.participants?room:{...room,participants:people};
}

// Shared by the 3D stage and the phone's "media rueda". Builds the visible wheel
// (or the two-act tumble for large lists) without deciding the winner.
export function buildWheelScene(room:Room):WheelScene{
 const visual=visualRoom(room);
 const d=room.draw;
 const pool=visual.participants;
 let twoAct:TwoActInfo|null=null;
 if(d&&pool.length>TWO_ACT_MIN&&room.status!=='WAITING'){
  const groups:Person[][]=[];
  for(let i=0;i<pool.length;i+=TWO_ACT_BLOCK)groups.push(pool.slice(i,i+TWO_ACT_BLOCK));
  const groupLabels:Person[]=groups.map((_,i)=>({id:'blk-'+i,name:'Grupo '+(i+1),alias:'Grupo '+(i+1)}));
  const known=typeof d.winner_index==='number'&&(room.status==='REVEALING'||room.status==='COMPLETED');
  if(!known){
   twoAct={stage:1,people:groupLabels,draw:{...d,winner_index:undefined,motion:'two-act-a'},groupIndex:null,groupCount:groups.length};
  }else{
   const groupIndex=Math.min(groups.length-1,Math.floor((d.winner_index??0)/TWO_ACT_BLOCK));
   const block=groups[groupIndex]??[];
   const local=(d.winner_index??0)-groupIndex*TWO_ACT_BLOCK;
   const span=Math.max(1600,d.finish_at-d.land_at);
   const vLand=Math.min(d.finish_at-900,d.land_at+span*.46);
   twoAct={stage:2,people:block,draw:{...d,spin_at:d.land_at,land_at:vLand,finish_at:d.finish_at,winner_index:local,motion:'two-act-b',winner:undefined},groupIndex,groupCount:groups.length};
  }
 }
 const people=twoAct?twoAct.people:pool;
 const draw=twoAct?twoAct.draw:d;
 const wheelRoom:Room=twoAct&&draw?{...visual,participants:people,draw:{...draw,pool:people.map(person=>person.id)}}:visual;
 return {visual,twoAct,wheelRoom};
}
