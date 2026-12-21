const test=require('node:test');
const assert=require('node:assert/strict');
const Board=require('../game/src/board');
const Journey=require('../shared/journey');
const Rules=require('../shared/rules');

function fixture(from,to){
  const level=Journey.buildLevel(Journey.storySession(1)),visual=Rules.createState(level);
  const game={level,visual,fusions:[]};
  const app={game,h:844,top:12,bottom:12,now:2,sceneAt:0,data:{settings:{}},assets:{get(){}}};
  const group=Rules.groups(visual.board).find(g=>g.includes(from));
  const {x:sx,y:sy}=Board.center(app,from);
  game.drag={from,group,sx,sy,active:true,...Board.center(app,to)};
  const ctx=new Proxy({globalAlpha:1,createLinearGradient:()=>({addColorStop(){}})},{
    get:(o,k)=>o[k]??(()=>{})
  });
  return {game,app,draw:()=>Board.draw(app,ctx)};
}

test('预览取交换落位，未提前消除两张照片，停在同格复用结果',()=>{
  const {game,draw}=fixture(7,5),original=game.visual.board.slice();
  draw();
  const preview=game.drag.preview;
  assert.deepEqual(preview.vacancies,[7]);
  assert.equal(preview.after.board[7],original[5]);
  assert.equal(preview.after.completed.length,0);
  draw();
  assert.equal(game.drag.preview,preview);
  assert.deepEqual(game.visual.board,original);
});

test('L 形平移一格时跳过自身重叠，按实际置换路径回填并标出断缝',()=>{
  const {game,draw}=fixture(0,1);
  draw();
  const {vacancies,after,split}=game.drag.preview;
  assert.deepEqual(vacancies,[0,4]);
  assert.deepEqual(vacancies.map(i=>after.board[i]),[4,7]);
  assert.deepEqual(split,[[2,3],[2,6]]);
});

test('整组越界或盖住花扣时不显示回填',()=>{
  const {game,draw,app}=fixture(0,3);
  draw();
  assert.equal(game.drag.preview.reason,'INVALID_MOVE');
  assert.equal(game.drag.preview.after,undefined);
  game.visual.pinned=[7];
  Object.assign(game.drag,Board.center(app,1));draw();
  assert.deepEqual(game.drag.preview.pins,[5]);
  assert.equal(game.drag.preview.after,undefined);
});

test('普通移动结束快于无效回弹时，旧拖动不会回弹',()=>{
  const {game,draw,app}=fixture(0,1);
  const event=Rules.applyMove(game.visual,0,1).events[0];
  game.dragRelease={...game.drag,dx:90,dy:0,at:app.now};game.drag=null;
  game.stage={event,t:.06,duration:.13};draw();
  game.stage=null;game.visual=event.after;app.now+=.13;draw();
  assert.equal(game.dragRelease,undefined);
});
