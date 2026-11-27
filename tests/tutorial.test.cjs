'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const Tutorial=require('../game/src/tutorial');
const {CanvasRecorder}=require('./helpers/canvas-recorder.cjs');

test('花扣点按与整块拖撞共用一次教学，冷却后须连续三次才提醒',()=>{
  const game={},board=Array(16).fill(-1);
  board[0]=0;board[1]=1;board[6]=8;
  const state={board,pinned:[8],hidden:[]};
  assert.equal(Tutorial.blockedPin(state,0,5),8);
  assert.equal(Tutorial.pinContact(game,8,0),true);
  for(const t of [.1,.25,2,14])assert.equal(Tutorial.pinContact(game,8,t),false);
  assert.equal(Tutorial.pinContact(game,8,16),false);
  assert.equal(Tutorial.pinContact(game,8,16.5),true);
  assert.deepEqual(game.pinBlocked,{token:8,at:16.5});
});

test('单片越界和同格放下均不计入多格教学，三秒内连错两次只提醒一次',()=>{
  const game={},board=Array(16).fill(-1);
  board[0]=0;board[1]=1;board[6]=8;
  const state={board,hidden:[],pinned:[]};
  assert.ok(Tutorial.isEdgeMove(state,0,3));assert.ok(Tutorial.isEdgeMove(state,0,-1));
  assert.equal(Tutorial.isEdgeMove(state,6,-1),false);assert.equal(Tutorial.isEdgeMove(state,0,0),false);
  assert.equal(Tutorial.edgeContact(game,1),false);assert.equal(Tutorial.edgeContact(game,5),false);
  assert.equal(Tutorial.edgeContact(game,7),true);assert.equal(Tutorial.edgeContact(game,8),false);
});

test('减弱动态下示意为完整静态对照：不同时间的图案、文字与确认按钮坐标相同',()=>{
  const image={id:'photo-01',width:512,height:768},level={photoIds:['photo-01'],hiddenTokens:[0],pinnedTokens:[1]};
  for(const key of ['mist','pin']){
    const app={top:72,h:693,bottom:20,now:1,assets:{get:()=>image},
      data:{settings:{reduceMotion:true}},pressed:null,hit(){}};
    const m={level,keys:[key],page:0,at:1,proceed(){}},first=new CanvasRecorder(),last=new CanvasRecorder();
    Tutorial.draw(app,first,m);app.now+=2;Tutorial.draw(app,last,m);
    assert.deepEqual(first.paints,last.paints);assert.equal(first.stack.length,0);
    assert.ok(first.paints.some(p=>p.kind==='text'&&p.value==='开始拼图'));
    assert.ok(first.paints.some(p=>p.kind==='image'&&p.rect.x<195));
    assert.ok(first.paints.some(p=>p.kind==='image'&&p.rect.x>195));
  }
});
