'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const Feedback=require('../game/src/feedback');
const Scenes=require('../game/src/scenes');
const Board=require('../game/src/board');
const Tutorial=require('../game/src/tutorial');
const Journey=require('../shared/journey');
const Rules=require('../shared/rules');
const {CanvasRecorder,intersect}=require('./helpers/canvas-recorder.cjs');

function fixture(width=390,height=844,index=100){
  const c=new CanvasRecorder(),level=Journey.buildLevel(Journey.storySession(index)),state=Rules.createState(level),scale=width/390;
  const app={scene:'game',h:height/scale,top:74/scale,bottom:24/scale,now:0,scroll:0,
    data:{settings:{reduceMotion:false},profile:{}},rank:{entries:[]},assets:{get:id=>({id,width:512,height:768}),loadAll:async()=>{}},
    hits:[],hit(id,x,y,w,h,fn){this.hits.push({id,x,y,w,h,fn});},avatarFor:()=>null,elapsed:()=>3100,
    game:{level,state,visual:state,stage:null,moves:[],toolHistory:[],fusions:[]},result:{stars:2,localMs:3100}};
  const draw=()=>{app.hits=[];c.paints=[];Scenes.draw(app,c);const hits=app.hits.length;Feedback.draw(app,c);assert.equal(app.hits.length,hits);};
  return{app,c,draw,words:()=>c.paints.filter(p=>p.kind==='text').map(p=>p.value)};
}

test('封闭事件、优先级抢占与同键延时维持原入场起点',()=>{
  const {app}=fixture();
  assert.equal(Feedback.show(app,'后台网络出错'),false);
  assert.ok(Feedback.show(app,'edge'));app.now=2;assert.equal(Feedback.show(app,'edge'),false);
  assert.equal(app.toast.since,0);assert.equal(app.toast.until,3.2);
  assert.ok(Feedback.show(app,'deleted'));assert.equal(Feedback.show(app,'pin'),false);
  assert.ok(Feedback.show(app,'save-failed'));assert.equal(Feedback.show(app,'deleted'),false);
  const until=app.toast.until;app.now=5.5;Feedback.show(app,'save-failed');assert.equal(app.toast.until,until);
  app.now=7;assert.equal(Feedback.show(app,'save-failed'),false);
  app.now=17;assert.ok(Feedback.show(app,'save-failed'));Feedback.clear(app,'save-failed');assert.equal(app.toast,null);
});

test('跨页事件只过一次导航，同页回执不外溢，局内教学冷却按局隔离',()=>{
  const {app}=fixture();
  Feedback.show(app,'bad-run');Feedback.navigate(app);assert.equal(app.toast.key,'bad-run');
  Feedback.navigate(app);assert.equal(app.toast,null);
  Feedback.show(app,'deleted',{carry:false});Feedback.navigate(app);assert.equal(app.toast,null);
  Feedback.show(app,'pin');Feedback.navigate(app);assert.equal(app.toast,null);
  app.now=3;assert.equal(Feedback.show(app,'pin'),false);
  app.game={...app.game,feedbackTimes:undefined};assert.ok(Feedback.show(app,'pin'));
});

test('新拖拽缩短已读教学提示，严重状态保留完整时长',()=>{
  const {app,c}=fixture();
  Feedback.show(app,'pin');app.game.drag={active:true};app.now=.7;Feedback.draw(app,c);
  assert.equal(app.toast.until,2.4);
  app.now=.9;Feedback.draw(app,c);assert.equal(app.toast.until,1.15);
  Feedback.show(app,'move-limit');app.now=2;Feedback.draw(app,c);assert.ok(Math.abs(app.toast.until-5.1)<1e-9);
});

for(const [w,h] of [[390,844],[375,667]])test(w+'×'+h+' 的提示使用实占牌堆、棋盘、按钮和弹窗所在区域',()=>{
  for(const index of [1,100]){
    const {app,c,draw,words}=fixture(w,h,index);
    Feedback.show(app,'no-hint');app.now=.4;draw();
    const slot=Feedback.placement(app,c),b=Board.layout(app);
    if(slot){
      assert.equal(intersect(slot,{x:b.x-7,y:b.y-7,w:b.w*4+14,h:b.h*4+14}),null);
      for(const hit of app.hits)assert.equal(intersect(slot,hit),null);
      app.game.visual.queues.forEach((q,col)=>{if(q.length)assert.equal(intersect(slot,{x:b.x+b.w*col,y:b.deckY,w:b.w,h:b.deckHeight}),null);});
    }else assert.ok(words().includes('暂无提示'));
    app.modal={type:'pause'};draw();assert.equal(Feedback.placement(app,c),null);
    Feedback.show(app,'save-failed');app.storageFailed=true;app.now=.8;draw();
    assert.ok(words().some(t=>t.includes('进度未保存')));assert.ok(!words().includes('局面已保存，可以随时继续。'));
  }
});

test('两行删除部分失败回执在净空内绘制，持续状态带本地清理重试',()=>{
  const {app,c,draw,words}=fixture(375,667);
  app.scene='home';app.deleteState='local-failed';app.storageFailed=true;
  Feedback.show(app,'delete-local-failed');app.now=.4;draw();
  const box=Feedback.placement(app,c);
  assert.ok(box&&box.lines.length===2&&box.w>=148&&box.w<=334);assert.equal(box.lines.join(''),app.toast.text);
  for(const hit of app.hits)assert.equal(intersect(box,hit),null);
  for(const photo of c.paints.filter(p=>p.kind==='image'&&p.id.startsWith('photo-')))assert.equal(intersect(box,photo.rect),null);
  app.now=10;draw();assert.ok(words().some(t=>t.includes('本机清理失败')));
  let retry=0;app.retryLocalDelete=()=>retry++;app.hits.find(h=>h.id==='retry-local-save').fn();assert.equal(retry,1);
  app.deleteState=null;app.storageFailed=false;draw();assert.ok(!words().some(t=>t.includes('本机清理失败')));
});

test('减弱动态效果只改变不透明度，同一字形在入场与停留时位置固定',()=>{
  const {app,c,draw}=fixture();app.scene='home';app.data.settings.reduceMotion=true;Feedback.show(app,'deleted');
  app.now=.02;draw();const y=c.paints.find(p=>p.value===app.toast.text).rect.y;
  app.now=.3;draw();assert.equal(c.paints.find(p=>p.value===app.toast.text).rect.y,y);
  app.data.settings.reduceMotion=false;app.now=.02;draw();const entering=c.paints.find(p=>p.value===app.toast.text).rect.y;
  app.now=.3;draw();assert.ok(entering<c.paints.find(p=>p.value===app.toast.text).rect.y);
});

test('缺少云端回执且无在线档案时仍可重试，具体隐私错误只在弹窗内呈现',()=>{
  const {app,draw,words}=fixture();app.scene='profile';app.profile=null;app.deleteState='unknown';draw();
  assert.ok(words().join('').includes('云端删除结果待确认，本机记录已保留'));
  app.hits.find(h=>h.id==='delete-account').fn();assert.equal(app.modal.type,'delete');draw();
  assert.ok(words().includes('重试删除记录？'));
  assert.ok(app.hits.some(h=>h.id==='delete-confirm'));
  app.modal={type:'privacy',privacyError:'当前微信版本暂不支持打开隐私指引，请升级微信后重试'};draw();
  assert.ok(words().join('').includes(app.modal.privacyError));assert.equal(app.toast,null);
});

test('主动更新成功与取消采用资料卡状态，超时后自动收起成功文案',()=>{
  const {app,draw,words}=fixture();app.scene='profile';app.wechatProfileNoticeUntil=2.5;draw();
  assert.ok(words().includes('✓ 微信头像昵称已同步'));
  app.now=3;draw();assert.ok(!words().includes('✓ 微信头像昵称已同步'));
  app.wechatProfileError='未授权微信头像昵称，仍可正常游玩';app.wechatProfileNeutral=true;draw();
  assert.ok(words().includes(app.wechatProfileError));
});

test('结算写盘失败即使同步尚待处理也不会声称本机已保存',()=>{
  const {app,draw,words}=fixture(375,667);app.scene='result';app.storageFailed=true;app.result.notice='进度已保存，可到闯关榜补验第 4 关';
  draw();assert.ok(words().includes('进度未保存'));assert.ok(!words().some(t=>t.includes('进度已保存')));
  app.storageFailed=false;draw();assert.ok(!words().includes('进度未保存'));
});

test('四图关短屏顶部放不下时，两次真实越界仍通过底栏呈现提示并在呈现后才标记已教学',()=>{
  const {app,c,draw,words}=fixture(375,667,1);
  app.now=1;
  assert.equal(Tutorial.isEdgeMove(app.game.state,0,-1),true);
  assert.equal(Tutorial.edgeContact(app.game,app.now),false);
  app.now=2;
  assert.equal(Tutorial.edgeContact(app.game,app.now),true);
  assert.equal(app.game.edgeLessonShown,undefined,'提示真正绘制前不应提前消耗教学标记');
  assert.equal(Feedback.show(app,'edge'),true);
  assert.equal(Feedback.placement(app,c),null);
  draw();
  assert.equal(app.game.edgeLessonShown,true,'底栏行内呈现后应标记已教学');
  assert.ok(words().includes('整块需留在')&&words().includes('棋盘内'));
  assert.equal(Tutorial.edgeContact(app.game,3),false);
});
