import test from 'node:test';
import assert from 'node:assert/strict';
import {
  HUSH_MS,
  FREEZE_MS,
  NEAR_MISS_MS,
  CONFETTI_ECHO_MS,
  ritualBeat,
  neighborLabels,
  confettiEchoMs,
  waveLevel
} from '../src/show-ritual.mjs';

const draw={id:'r1',spin_at:1000,land_at:8000,finish_at:14000,winner_index:2};

test('hush starts in the last seconds of revealing and freeze holds the last peg',()=>{
  assert.equal(HUSH_MS,3000);
  assert.equal(FREEZE_MS,450);
  const before=ritualBeat(draw,'REVEALING',draw.finish_at-HUSH_MS-1,false);
  assert.equal(before.hush,false);
  assert.equal(before.freeze,false);
  const hush=ritualBeat(draw,'REVEALING',draw.finish_at-1200,false);
  assert.equal(hush.hush,true);
  assert.equal(hush.freeze,false);
  const freeze=ritualBeat(draw,'REVEALING',draw.finish_at-200,false);
  assert.equal(freeze.hush,true);
  assert.equal(freeze.freeze,true);
  const done=ritualBeat(draw,'COMPLETED',draw.finish_at,false);
  assert.equal(done.hush,false);
  assert.equal(done.freeze,false);
});

test('reduced motion keeps a short hush without freeze strobe',()=>{
  const beat=ritualBeat(draw,'REVEALING',draw.finish_at-200,true);
  assert.equal(beat.hush,true);
  assert.equal(beat.freeze,false);
});

test('neighbor labels use wheel aliases and wrap around the winner',()=>{
  const people=[
    {id:'a',name:'Ana'},
    {id:'b',name:'Luis Alberto',alias:'Luis'},
    {id:'c',name:'Gizmo'},
    {id:'d',name:'Perlita'}
  ];
  assert.deepEqual(neighborLabels(people,0),['Perlita','Luis']);
  assert.deepEqual(neighborLabels(people,2),['Luis','Perlita']);
  assert.deepEqual(neighborLabels(people.slice(0,2),0),['Luis']);
  assert.deepEqual(neighborLabels(people,9),[]);
});

test('near miss is visible only after the wheel stops',()=>{
  assert.equal(NEAR_MISS_MS,1000);
  assert.equal(ritualBeat(draw,'REVEALING',draw.finish_at-10,false).nearMiss,false);
  assert.equal(ritualBeat(draw,'COMPLETED',draw.finish_at+200,false).nearMiss,true);
  assert.equal(ritualBeat(draw,'COMPLETED',draw.finish_at+NEAR_MISS_MS,false).nearMiss,false);
});

test('phones echo confetti after the presentation screen',()=>{
  assert.equal(CONFETTI_ECHO_MS,320);
  assert.equal(confettiEchoMs(true),0);
  assert.equal(confettiEchoMs(false),CONFETTI_ECHO_MS);
});

test('stadium wave lights tiles in order from shared time',()=>{
  const a=waveLevel(0,8,0);
  const b=waveLevel(3,8,0);
  assert.ok(a>b);
  const later=waveLevel(3,8,900);
  assert.ok(later>b);
  assert.equal(waveLevel(0,0,0),0);
});
