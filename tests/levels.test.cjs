const test=require('node:test');
const assert=require('node:assert/strict');
const Journey=require('../shared/journey');
const Rules=require('../shared/rules');
const {replay}=require('../shared/story-replay');
const {photos}=require('../game/src/theme');

const levelAt=(index,version)=>Journey.buildLevel(Journey.storySession(index,version));
const movesOf=pairs=>pairs.map(([from,to])=>({from,to}));
function walk(level){
  let state=Rules.createState(level);
  const moves=[],turns=[];
  while(!Rules.isSolved(state)){
    assert.ok(moves.length<level.difficulty.verifiedMoves,'超出参考步数，第 '+level.id+' 关');
    const move=Rules.findHint(state);
    assert.ok(move);
    const turn=Rules.applyMove(state,move.from,move.to);
    assert.ok(turn.ok);
    moves.push(move);turns.push(turn.events);state=turn.state;
  }
  return {moves,turns};
}

test('新版百关按提示可完整重放，保留首两关、第八关和第十一关起的原编排',()=>{
  assert.equal(Journey.STORY_VERSION,4);
  const themes=new Map(photos.map(p=>[p.id,p.theme])),last=new Map();
  for(let i=1;i<=101;i++){
    const level=levelAt(i);
    assert.equal(level.version,5);
    assert.equal(level.session.version,4);
    if(i<=2||i===8||i>=11){
      const old=levelAt(i,3);
      assert.deepEqual(level,{...old,session:{...old.session,version:4}});
    }
    assert.equal(new Set(level.photoIds.map(id=>themes.get(id))).size,level.photoIds.length);
    for(const id of level.photoIds){
      assert.ok(themes.has(id)&&(!last.has(id)||i-last.get(id)>7),id+' 第 '+i+' 关');
      last.set(id,i);
    }
    const groups=Rules.groups(level.board,level.hiddenTokens);
    assert.ok(groups.every(group=>group.length<4));
    assert.equal(level.difficulty.initialEdges,16-groups.length);
    assert.equal(level.difficulty.reserveCount,level.queues.flat().length);
    const {moves}=walk(level);
    assert.equal(moves.length,level.difficulty.verifiedMoves);
    assert.equal(level.goldMoves,Math.ceil(moves.length*1.2));
    assert.equal(level.parMoves,Math.ceil(moves.length*1.6));
    assert.ok(replay(level,moves).solved);
  }
});

test('风筝落下连拼、左右列补牌、搬组、主动双拼和短收尾均能触发',()=>{
  const trace=i=>walk(levelAt(i)).turns;
  const names=events=>events.map(e=>e.type);
  assert.deepEqual(names(trace(3)[0]),['move','complete','fall','complete','fall']);
  assert.deepEqual(trace(3)[0].at(-1).after.completed,[0,3]);
  for(let i=6;i<=7;i++)assert.deepEqual(levelAt(i).photoIds.slice(0,4),levelAt(i,3).photoIds);
  assert.deepEqual(names(trace(6)[0]),['move','complete','refill','complete','refill']);
  assert.deepEqual(levelAt(6).queues.map(q=>q.length),[4,4,0,0]);
  assert.deepEqual(levelAt(7).queues.map(q=>q.length),[0,0,4,4]);
  assert.deepEqual(trace(7)[0].at(-1).after.queues.map(q=>q.length),[0,0,2,2]);
  assert.deepEqual(trace(8).slice(0,2).map(([e])=>Rules.groups(e.before.board).find(g=>g.includes(e.from)).length),[2,3]);
  assert.deepEqual(trace(9)[1][1].photoIndices,[0,1]);
  assert.equal(trace(10).length,3);
  assert.equal(trace(10)[0][1].photoIndices.length,2);
});

test('第四、五关可选连锁或普通通关，第九关也可逐张完成',()=>{
  for(const [i,pairs] of [
    [4,[[1,2],[12,5],[11,9],[14,7],[14,15]]],
    [5,[[2,4],[10,9],[0,2],[4,0],[10,8]]],
    [9,[[0,2],[0,3],[0,1],[10,14],[15,9],[11,9]]]
  ]){
    const level=levelAt(i);
    const {turns}=walk(level);
    if(i!==9)assert.equal(turns[1].filter(e=>e.type==='complete').length,2);
    let state=Rules.createState(level);
    for(const [from,to] of pairs){
      const turn=Rules.applyMove(state,from,to);
      assert.ok(turn.ok&&turn.state.completed.length-state.completed.length<=1);
      state=turn.state;
    }
    assert.ok(Rules.isSolved(state));
  }
});

// 取自升级前的第三关，固定前两步后的棋盘，避免用新逻辑生成旧版期望值。
const oldGames=[
  {version:1,templateId:3,seed:'story/3',gold:11,par:15,
    pairs:[[14,13],[10,1],[9,4],[10,13],[15,9],[7,6],[12,10],[15,7]],
    mid:[-1,-1,6,8,-1,-1,7,11,2,0,1,9,10,5,3,4]},
  {version:3,templateId:2,seed:'main3/3/3',gold:8,par:10,
    pairs:[[7,3],[0,9],[5,4],[15,10],[8,15],[11,9]],
    mid:[11,12,-1,-1,5,4,-1,-1,8,6,7,9,10,14,15,13]}
];
test('旧版半局与花瓣归位可原样重放，保留旧三星预算',()=>{
  for(const {version,templateId,seed,gold,par,pairs,mid} of oldGames){
    const session={mode:'story',version,generatorVersion:1,index:3,templateId,seed,
      photoIds:['photo-97','photo-14','photo-26','photo-38']};
    assert.deepEqual(Journey.storySession(3,version),session);
    const level=Journey.buildLevel(session),moves=movesOf(pairs),tools=[{id:'snap',at:0}];
    assert.deepEqual([level.goldMoves,level.parMoves],[gold,par]);
    assert.deepEqual(replay(level,moves.slice(0,2),tools).state.board,mid);
    assert.ok(replay(level,moves,tools).solved);
    assert.throws(()=>Journey.buildLevel({...session,version:4}),RangeError);
  }
  assert.throws(()=>Journey.storySession(61,1),RangeError);
  assert.throws(()=>Journey.storySession(1,2),RangeError);
});

test('云端按每份凭证的版本复验，拒绝错版、未知版本和越界旧关',async()=>{
  const {createGameService}=require('../cloudfunctions/gameApi/service');
  const {CONSENT_VERSION}=require('../shared/profile-options');
  const data=new Map();
  const repository={
    get:(c,k)=>data.get(c+k),put:(c,k,v)=>data.set(c+k,v),remove:(c,k)=>data.delete(c+k),
    transaction:fn=>fn(repository)
  };
  const service=createGameService({repository,levels:require('../shared/levels'),journey:Journey,storyReplay:replay,id:()=>'player'});
  const context={openid:'tester',appid:'game'};
  const submit=(level,sessionVersion,moves)=>service.handle({action:'submitStoryClear',
    payload:{level,sessionVersion,moves,toolHistory:[{id:'snap',at:0}],playerId:'player'}},context);
  for(const {version,pairs} of oldGames){
    data.clear();
    await service.handle({action:'storyBootstrap',payload:{consentVersion:CONSENT_VERSION}},context);
    for(let i=1;i<=2;i++)assert.equal((await submit(i,version,walk(levelAt(i,version)).moves)).data.highestLevel,i);
    assert.equal((await submit(3,4,movesOf(pairs))).error.code,'INVALID_MOVES');
    assert.equal((await submit(3,version,movesOf(pairs))).data.highestLevel,3);
    for(let i=4;i<=7;i++)assert.equal((await submit(i,4,walk(levelAt(i)).moves)).data.highestLevel,i);
  }
  assert.equal((await submit(8,2,[])).error.code,'INVALID_ARGUMENT');
  assert.equal((await submit(61,1,[])).error.code,'INVALID_ARGUMENT');
});
