import test from 'node:test';
import assert from 'node:assert/strict';
import {createNavigationTrail,installEdgeBack,isBackSwipe} from '../public/back-navigation.js';
test('back returns through sheets and tabs; refreshes update state without adding steps',()=>{
 const t=createNavigationTrail();t.visit({tab:'home',activeSheet:'one'});t.visit({tab:'sheets',activeSheet:'one',search:''});t.visit({tab:'sheets',activeSheet:'one',search:'week'});t.visit({tab:'expenses',activeSheet:'two'});
 assert.equal(t.length,2);assert.deepEqual(t.back(),{tab:'sheets',activeSheet:'one',search:'week'});t.visit({tab:'sheets',activeSheet:'one',search:'week'});assert.equal(t.length,1);assert.equal(t.back().tab,'home');assert.equal(t.back(),null);
 t.reset();assert.equal(t.length,0);
});
test('history snapshots are independent and bounded',()=>{
 const t=createNavigationTrail(2),v={tab:'expenses',activeSheet:'one',filters:{payer:'2'}};t.visit(v);v.filters.payer='0';t.visit({tab:'settle',activeSheet:'one'});assert.equal(t.back().filters.payer,'2');
 for(const tab of ['sheets','settings','home','settle'])t.visit({tab,activeSheet:'one'});assert.equal(t.length,2);
});
test('only a deliberate rightward edge swipe navigates back',()=>{
 assert.equal(isBackSwipe({x:5,y:200},{x:120,y:220}),true);
 for(const [start,end] of [[{x:40,y:200},{x:200,y:200}],[{x:5,y:200},{x:60,y:200}],[{x:5,y:200},{x:100,y:350}],[{x:20,y:200},{x:0,y:200}]])assert.equal(isBackSwipe(start,end),false);
});

test('the page follows an edge swipe, and returning to the edge before letting go stays put',()=>{
 const handlers={},log=[],before=globalThis.document;
 globalThis.document={addEventListener:(type,fn)=>{handlers[type]=fn;}};
 try{
  installEdgeBack({canGoBack:()=>true,goBack:()=>log.push('back'),onDrag:x=>log.push(x),onDrop:ok=>log.push(ok)});
  const swipe=points=>{points.forEach(([x,at],i)=>{const t={clientX:x,clientY:200};handlers[i?'touchmove':'touchstart']({touches:[t],target:{closest:()=>null},timeStamp:at,cancelable:false});});handlers.touchend({changedTouches:[{clientX:points.at(-1)[0],clientY:200}],cancelable:false});return log.splice(0);};
  assert.deepEqual(swipe([[5,0],[60,16],[160,32]]),[55,155,true,'back']);
  assert.deepEqual(swipe([[5,0],[200,16],[120,32]]),[195,115,false]);
  assert.deepEqual(swipe([[5,0],[40,16]]),[35,false]);
 }finally{globalThis.document=before;}
});
