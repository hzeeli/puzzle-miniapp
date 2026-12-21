const test=require('node:test');
const assert=require('node:assert/strict');
const App=require('../game/src/app');
const Board=require('../game/src/board');
const Journey=require('../shared/journey');
const Rules=require('../shared/rules');

function fixture(index){
  const level=Journey.buildLevel(Journey.storySession(index)),state=Rules.createState(level);
  const app=Object.assign(Object.create(App.prototype),{
    scene:'game',scale:1,h:844,top:12,bottom:12,hits:[],now:1,scroll:0,game:{level,visual:state,state,moves:[],stages:[],fusions:[]},
    data:{settings:{}},assets:{async loadAll(){}},saveRun(){},audio:{play(){},unlock(){}}
  });
  const touch=(action,i)=>{const {x,y}=Board.center(app,i);app[action](x,y);};
  return {app,g:app.game,touch};
}

test('首关点击直接进棋盘，已存半局优先恢复',()=>{
  const {app,g}=fixture(1);
  app.startLevel=l=>l.id;
  assert.equal(app.openSession(g.level.session),1);
  app.data.journeyRuns={story:{session:g.level.session}};
  app.resumeSession=slot=>slot;
  assert.equal(app.openSession(g.level.session),'story');
});

test('双拼收尾时可以直接拖动静止的下半盘，第二手只计一次',()=>{
  const {app,g,touch}=fixture(1);
  app.playMove(7,5);app.landed(g.stage);
  assert.equal(g.stage.event.type,'complete');
  touch('down',15);touch('move',13);touch('up',13);
  assert.deepEqual(g.moves,[{from:7,to:5},{from:15,to:13}]);
  assert.ok(Rules.isSolved(g.state));
  assert.equal(g.stage.event.type,'move');
});

test('被消除的图和已经松手的提前操作均不顺延，也不借机改变落点',()=>{
  const {app,g,touch}=fixture(1);
  app.playMove(7,5);
  touch('down',7);touch('move',0);touch('up',0);
  touch('down',15);touch('up',15);
  while(g.stage)app.landed(g.stage);
  assert.equal(g.moves.length,1);
  assert.ok(!g.drag);
});

test('第二关首图消除后提示三片陶碗，随后整组拖动，手动提示分两级',()=>{
  const {app,g}=fixture(2);
  app.hint();assert.equal(g.hint.outlineOnly,true);
  app.hint();assert.equal(g.hint.outlineOnly,false);
  app.playMove(13,0);
  while(g.stage)app.landed(g.stage);
  assert.deepEqual(g.groupGuide.indices,[8,9,12]);
  app.playMove(8,5);
  assert.ok(!g.groupGuide);
  assert.equal(g.state.completed.length,2);
});

test('落下连拼只记一步，不能抓住即将落下的石榴，减动版保留反馈',()=>{
  const {app,g,touch}=fixture(3),sounds=[];
  app.data.settings.reduceMotion=true;app.audio.play=name=>sounds.push(name);
  app.playMove(15,6);app.landed(g.stage);
  assert.equal(g.stage.duration,.26);
  touch('down',2);
  assert.ok(!app.pointer.pending);
  while(g.stage)app.landed(g.stage);
  assert.deepEqual(g.combo,{at:1,cascade:true,count:2});
  assert.equal(g.moves.length,1);
  assert.equal(g.drag,undefined);
  assert.deepEqual(sounds,['drop','complete','combo-3']);
});

test('取消提前触摸后不会生成悬挂拖动',()=>{
  const {app,g,touch}=fixture(1);
  app.playMove(7,5);app.landed(g.stage);
  touch('down',15);assert.ok(app.pointer.pending);
  app.cancel();app.landed(g.stage);
  assert.equal(g.drag,null);
  assert.equal(g.moves.length,1);
});
