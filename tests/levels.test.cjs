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

test('新版百关按提示可完整重放，保留首两关、第八关和第十一关起的棋面与预算',()=>{
  assert.equal(Journey.STORY_VERSION,4);
  for(let i=1;i<=101;i++){
    const level=levelAt(i);
    assert.equal(level.version,5);
    assert.equal(level.session.version,4);
    if(i<=2||i===8||i>=11){
      const old=levelAt(i,3);
      const session={...old.session,version:4,photoIds:level.photoIds};
      const featuredPhotoId=level.photoIds[old.photoIds.indexOf(old.featuredPhotoId)];
      assert.deepEqual(level,{...old,session,photoIds:level.photoIds,featuredPhotoId});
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

test('前十关图片不变，第十一关起轮换十四个题材，百关以后仍覆盖全图库',()=>{
  const themes=new Map(photos.map(p=>[p.id,p.theme])),last=new Map(),early=new Set(),late=new Set(),lastTheme=new Map();
  assert.equal(new Set(themes.values()).size,14);
  for(let i=1;i<=200;i++){
    const {photoIds}=Journey.storySession(i);
    if(i<=10){
      const extra=i===6?['photo-34','photo-105']:i===7?['photo-33','photo-45']:[];
      assert.deepEqual(photoIds,Journey.storySession(i,3).photoIds.concat(extra));
    }
    if(i===11)assert.ok(photoIds.some(id=>Number(id.slice(6))>108));
    assert.equal(new Set(photoIds.map(id=>themes.get(id))).size,photoIds.length);
    for(const id of photoIds){
      assert.ok(themes.has(id)&&(!last.has(id)||i-last.get(id)>7),id+' 第 '+i+' 关');
      last.set(id,i);
      if(i<=40)early.add(id);
      if(i>100)late.add(id);
      lastTheme.set(themes.get(id),i);
    }
    if(i>=107)assert.ok([...lastTheme.values()].every(index=>i-index<7),'后段连续七关须覆盖所有题材');
    // 扩容前的 v4 从第十一关起与 v3 同图，计入历史以覆盖任意一关升级续玩。
    if(i>=11)for(const id of Journey.storySession(i,3).photoIds)last.set(id,i);
  }
  assert.equal(early.size,168);
  assert.equal(late.size,168);
});

test('旧版图库轮换和已存的 v4 半局照片保留，与新图共用同一份操作凭证',()=>{
  assert.deepEqual(Journey.storySession(60,1).photoIds,
    ['photo-93','photo-107','photo-23','photo-34','photo-48','photo-12','photo-60','photo-72']);
  assert.deepEqual(Journey.storySession(101,3).photoIds,
    ['photo-28','photo-37','photo-01','photo-50','photo-62','photo-74']);
  const session={mode:'story',version:4,generatorVersion:1,index:25,templateId:13,seed:'main3/25/1',
    photoIds:['photo-72','photo-84','photo-96','photo-108','photo-13','photo-26']};
  const saved=Journey.buildLevel(session),current=levelAt(25);
  assert.deepEqual(saved.photoIds,session.photoIds);
  assert.notDeepEqual(current.photoIds,saved.photoIds);
  assert.deepEqual(replay(saved,movesOf([[4,9],[11,13]])).state.board,
    [9,22,4,5,12,13,-1,8,15,21,-1,6,14,11,10,7]);
  assert.ok(replay(current,walk(saved).moves,[{id:'snap',at:0}]).solved);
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
