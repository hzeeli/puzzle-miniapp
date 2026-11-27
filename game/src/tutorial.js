const U=require('./ui');
const Board=require('./board');
const Rules=require('../../shared/rules');

const lessons={
  mist:{title:'晨雾云片',before:'从这里拖起云片',after:'换个位置，晨雾散开',
    lines:['拖动云片，晨雾就会散开。','在云片旁拼对一组，也能吹散晨雾。']},
  pin:{title:'雏菊花扣',before:'花扣固定这一角',after:'拼好四片，花扣松开',
    lines:['带花扣的拼片不能搬动，也不能被覆盖。','把另外三片移到它身边，拼好整张照片。']}
};
function mechanics(level){
  const keys=[];
  if(level.hiddenTokens?.length)keys.push('mist');
  if(level.pinnedTokens?.length)keys.push('pin');
  return keys;
}
function show(app,level,keys,proceed){
  app.cancel();app.hits=[];
  const ids=keys.map(key=>level.photoIds[Math.floor((key==='mist'?level.hiddenTokens:level.pinnedTokens)[0]/4)]);
  app.assets.loadAll([...ids,'photo-01']).catch(()=>{});
  app.modal={type:'mechanic-tutorial',level,keys,page:0,at:app.now,pageAt:app.now,proceed};
}
function beforeStart(app,level,proceed){
  const keys=mechanics(level).filter(key=>!app.data.learnedMechanics?.[key]);
  if(!keys.length)return false;
  if(app.modal?.type!=='mechanic-tutorial')show(app,level,keys,proceed);
  return true;
}
function review(app){
  const level=app.game?.level;
  if(!level)return;
  const keys=mechanics(level);if(keys.length)show(app,level,keys,null);
}
function confirm(app,modal){
  if(app.modal!==modal)return;
  const key=modal.keys[modal.page];
  if(!app.data.learnedMechanics?.[key]){
    if(!app.data.learnedMechanics)app.data.learnedMechanics={};
    app.data.learnedMechanics[key]=true;app.save();
  }
  app.hits=[];
  if(modal.page+1<modal.keys.length){modal.page++;modal.pageAt=app.now;return;}
  if(modal.proceed){app.modal=null;return modal.proceed();}
  app.modal={type:'pause'};
}

function blockedPin(state,from,to){
  const moving=Rules.groups(state.board,state.hidden).find(group=>group.includes(from))||[];
  const pinned=i=>state.pinned?.includes(state.board[i]);
  const source=moving.find(pinned);
  if(source!==undefined)return state.board[source];
  const hit=moving.map(i=>i+to-from).find(pinned);
  return hit===undefined?undefined:state.board[hit];
}
function isEdgeMove(state,from,to){
  const group=Rules.groups(state.board,state.hidden).find(g=>g.includes(from));
  if(!group||group.length<2)return false;
  if(to<0||to>=16)return true;
  const dx=to%4-from%4,dy=Math.floor(to/4)-Math.floor(from/4);
  return group.some(i=>i%4+dx<0||i%4+dx>=4||Math.floor(i/4)+dy<0||Math.floor(i/4)+dy>=4);
}
function pinContact(game,token,now){
  if(token===undefined)return false;
  game.pinBlocked={token,at:now};
  const recent=game.pinContacts||[];
  game.pinContacts=recent.filter(t=>now-t<=3).slice(-2).concat(now);
  if(game.lastPinLesson!==undefined&&(now-game.lastPinLesson<15||game.pinContacts.length<3))return false;
  game.lastPinLesson=now;game.pinContacts=[];return true;
}
function edgeContact(game,now){
  if(game.edgeLessonShown)return false;
  const previous=game.lastEdgeContact;game.lastEdgeContact=now;
  if(previous===undefined||now-previous>3)return false;
  game.lastEdgeContact=undefined;return true;
}
function markEdgeShown(game){
  if(game)game.edgeLessonShown=true;
}

function picture(c,image,x,y,w,h,r=5){
  U.box(c,x-2,y-2,w+4,h+4,'#fffdf4',r+2,'#cfddcb');
  U.photo(c,image,x,y,w,h,r);
}
function pinExample(c,image,x,y,w,h,t){
  const tw=w/2,th=h/2;
  U.box(c,x-2,y-2,w+4,h+4,'#f7efdc',7,'#b9cdb7');
  // 只挪右下角，前三片与花扣始终处在和实盘一致的位置。
  for(let q=0;q<4;q++){
    const shift=q===3?1-t:0,dx=x+(q%2)*tw+shift*9,dy=y+Math.floor(q/2)*th+shift*7;
    c.save();U.rounded(c,dx,dy,tw,th,shift*3);c.clip();
    c.drawImage(image,(q%2)*image.width/2,Math.floor(q/2)*image.height/2,image.width/2,image.height/2,dx,dy,tw+.1,th+.1);
    c.restore();
  }
  Board.pin(c,x+9,y+9,.64,false);
}
function arrow(c,x,y){
  c.strokeStyle='#608d6d';c.lineWidth=2.8;c.lineCap='round';c.lineJoin='round';
  c.beginPath();c.moveTo(x-11,y);c.lineTo(x+10,y);c.moveTo(x+4,y-6);c.lineTo(x+10,y);c.lineTo(x+4,y+6);c.stroke();
}
function draw(app,c,m){
  const key=m.keys[m.page],lesson=lessons[key];
  const height=319,top=app.top+(app.h-app.top-app.bottom-height)/2;
  U.box(c,23,top+3,344,height,'#a9c3ab',19);
  U.box(c,23,top,344,height,'#fffdf2',19,'#b6d0b3');
  U.title(c,lesson.title,195,top+32,25,'#2b594b');
  if(m.keys.length>1)U.text(c,(m.page+1)+' / '+m.keys.length,333,top+32,13,'#58745f','right');
  const y=top+58,w=63,h=w*1.5,left=99,right=229;
  const token=(key==='mist'?m.level.hiddenTokens:m.level.pinnedTokens)[0];
  const image=app.assets.get(m.level.photoIds[Math.floor(token/4)])||app.assets.get('photo-01');
  const quiet=app.data.settings.reduceMotion,phase=quiet?1:Math.min(1,Math.max(0,(app.now-(m.pageAt??m.at)-.3)/1.45));
  if(key==='mist'){
    picture(c,image,left,y,w,h);c.save();U.rounded(c,left,y,w,h,5);c.clip();
    Board.mist(c,left,y,w,h,0);c.restore();
    if(phase<.62){
      c.save();c.setLineDash([4,4]);U.box(c,right,y,w,h,'#f1f5e9',5,'#86a88d');c.restore();
    }else{
      picture(c,image,right,y,w,h);
      if(phase<1){c.save();U.rounded(c,right,y,w,h,5);c.clip();
        Board.mist(c,right,y,w,h,(phase-.62)/.38);c.restore();}
    }
    if(!quiet&&phase<.62){
      const t=phase/.62,x=left+w*.67+(right-left-w*.2)*t,ty=y+h*.36-22*Math.sin(t*Math.PI);
      c.save();c.translate(x,ty);c.rotate(-.08*Math.sin(t*Math.PI));
      U.box(c,-12,-18,24,36,'#fffdf8',4,'#84aabc');Board.cloudMark(c,0,0,8);c.restore();
    }
  }else{
    if(image)pinExample(c,image,left,y,w,h,0);
    picture(c,image,right,y,w,h);
    if(!app.data.settings.reduceMotion&&phase<1&&image)pinExample(c,image,right,y,w,h,.5+.5*phase);
  }
  arrow(c,195,y+h/2);
  U.text(c,lesson.before,130,y+h+24,13,'#516e60','center');
  U.text(c,lesson.after,261,y+h+24,13,'#335f4b','center');
  lesson.lines.forEach((line,i)=>U.text(c,line,195,top+204+i*23,14,'#315c50','center'));
  const label=m.page+1<m.keys.length?'下一种玩法':m.proceed?'开始拼图':'返回暂停';
  U.button(c,app,'tutorial-confirm',label,76,top+258,238,44,()=>confirm(app,m),{size:18});
}
module.exports={beforeStart,review,draw,mechanics,pinContact,edgeContact,markEdgeShown,blockedPin,isEdgeMove};
