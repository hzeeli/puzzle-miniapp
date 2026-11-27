'use strict';

const U=require('./ui');
const Board=require('./board');

const themes={
  info:{priority:1,bg:'rgba(35,79,73,.93)',border:'rgba(255,246,207,.58)',icon:'#f5d57a'},
  success:{priority:2,bg:'rgba(50,92,45,.94)',border:'rgba(232,245,214,.62)',icon:'#f4ffe8'},
  critical:{priority:3,bg:'rgba(128,48,36,.95)',border:'rgba(255,232,206,.65)',icon:'#ffe8ce'}
};
const events={
  'save-failed':{text:'本机进度未能保存，请检查存储空间或权限',tone:'critical',duration:4.2,cooldown:15,carry:true},
  'bad-run':{text:'上一局存档已失效，可重新开始本关',duration:2.8,carry:true},
  'bad-run-save-failed':{text:'上一局存档已失效，本机进度也未能保存',tone:'critical',duration:4.2,carry:true},
  'deleted':{text:'云端与本机记录均已清除',tone:'success',duration:2.8,carry:true},
  'delete-local-failed':{text:'云端已清除，但本机清理失败，重启可能残留旧进度',tone:'critical',duration:4.2,carry:true},
  pin:{text:'雏菊花扣不可移动，先拼齐这张图',scene:'game',cooldown:15},
  edge:{text:'整块需留在棋盘内',scene:'game'},
  'move-limit':{text:'本局步数已达上限，请在暂停页重开本关',tone:'critical',duration:4.2,scene:'game',cooldown:4},
  'no-hint':{text:'当前局面暂无可用提示',scene:'game',cooldown:3}
};

function active(app){return app.toast&&app.toast.until>app.now?app.toast:null;}
function clear(app,key){if(app.toast?.key===key)app.toast=null;}
function show(app,key,{force=false,carry}={}){
  if(!Object.prototype.hasOwnProperty.call(events,key))return false;
  const event=events[key];if(event.scene&&app.scene!==event.scene)return false;
  const current=active(app),tone=event.tone||'info',now=app.now||0;
  if(current?.key===key){
    if(key==='save-failed'){
      if(force)current.until=now+event.duration;
    }else current.until=Math.max(current.until,now+1.2);
    return false;
  }
  if(current&&themes[current.tone].priority>themes[tone].priority)return false;
  const owner=event.scene==='game'&&app.game?app.game:app;
  if(!owner.feedbackTimes)owner.feedbackTimes={};
  if(!force&&now-(owner.feedbackTimes[key]??-Infinity)<(event.cooldown||0))return false;
  owner.feedbackTimes[key]=now;
  app.toast={key,text:event.text,tone,since:now,until:now+(event.duration||2.4),carry:carry??!!event.carry};
  return true;
}
function navigate(app){
  const t=active(app);
  if(t?.carry)t.carry=false;
  else app.toast=null;
}
function lines(c,text,width,size=13){
  c.font='600 '+size+'px -apple-system,"PingFang SC","Microsoft YaHei",sans-serif';
  const out=[];let row='';
  for(const part of U.textParts(text)){
    if(part==='\n'){out.push(row);row='';continue;}
    if(row&&c.measureText(row+part).width>width){
      const cut=Math.max(row.lastIndexOf('，'),row.lastIndexOf('；'),row.lastIndexOf('。'))+1;
      if(cut>0&&c.measureText(row.slice(0,cut)).width>=width*.42){out.push(row.slice(0,cut));row=row.slice(cut);}
      else{out.push(row);row='';}
    }
    row+=part;
  }
  if(row)out.push(row);
  return out;
}
function centerLines(c,text,x,centerY,width,color){
  const rows=lines(c,text,width);
  rows.forEach((row,i)=>U.text(c,row,x,centerY+(i-(rows.length-1)/2)*18,13,color,'center',600));
}
function reserve(app,y){
  const t=active(app);
  if(!t||(app.modal&&t.tone!=='critical'))return 0;
  const h=64;
  app.feedbackRegion={x:0,y,w:390,h};
  return h;
}
function overlaps(a,b){
  return a.x<b.x+b.w&&a.x+a.w>b.x&&a.y<b.y+b.h&&a.y+a.h>b.y;
}
function gameSpace(app){
  const board=Board.layout(app),g=app.game;
  const headerBottom=app.top+46;
  const region={x:0,y:headerBottom,w:390,h:board.y-9-headerBottom};
  const blocks=[];
  const queues=g.stage?.event?.type==='refill'?g.stage.event.after.queues:g.visual.queues;
  for(let i=0;i<4;i++)if(queues?.[i]?.length){
    blocks.push({x:board.x+i*board.w-2,y:board.deckY-5,w:board.w+4,h:board.deckHeight+12});
  }
  // 翻牌会经过牌堆与棋盘之间的整条路径。
  if(g.stage?.event?.type==='refill')region.h=Math.min(region.h,board.deckY-6-headerBottom);
  return {region,blocks};
}
function placement(app,c){
  const t=active(app);
  if(!t||app.feedbackInline===t.key)return null;
  if(app.modal&&t.tone!=='critical')return null;
  const game=app.scene==='game'&&app.game?gameSpace(app):null;
  const region=app.feedbackRegion||(!app.modal&&game?.region);
  if(!region)return null;
  const compact=app.h-app.top-app.bottom<660,rows=lines(c,t.text,282);
  const w=Math.min(334,Math.max(148,...rows.map(s=>c.measureText(s).width+52)));
  const h=rows.length===1?(compact?34:36):(compact?50:52);
  const x=(390-w)/2;
  if(x<region.x||x+w>region.x+region.w)return null;
  const blockers=[...(app.hits||[]),...(game?.blocks||[])];
  if(app.modal&&game){
    const b=Board.layout(app);
    blockers.push({x:0,y:app.top,w:390,h:44},{x:b.x-8,y:b.y-8,w:b.w*4+16,h:b.h*4+16});
  }
  const top=Math.max(app.top,region.y),end=Math.min(app.h-app.bottom,region.y+region.h);
  // 预留完整入场位移与底缘柔影，避免轻滑过程中擦过文字或触控区。
  const travel=app.data.settings?.reduceMotion?0:8;
  let y=top+travel;
  for(const b of blockers.sort((a,b)=>a.y-b.y)){
    if(overlaps({x:x-2,y:y-travel,w:w+4,h:h+travel+4},b))y=b.y+b.h+travel+2;
  }
  return y+h+4<=end?{x,y,w,h,lines:rows}:null;
}
function draw(app,c){
  const t=active(app);
  if(!t){app.toast=null;return;}
  const age=Math.max(0,app.now-t.since);
  if(t.tone==='info'&&app.game?.drag?.active&&age>=.8)t.until=Math.min(t.until,app.now+.25);
  const r=placement(app,c);
  if(!r)return;
  if(t.key==='edge'&&app.game)app.game.edgeLessonShown=true;
  const quiet=app.data.settings?.reduceMotion,remaining=t.until-app.now;
  const entry=Math.min(1,age/(quiet?0.1:0.18)),exit=Math.min(1,remaining/(quiet?0.1:0.16));
  const dy=quiet?0:-8*(1-entry)**3-4*(1-exit)**3,style=themes[t.tone];
  c.save();c.globalAlpha*=Math.min(1-(1-entry)**3,1-(1-exit)**3);
  c.translate(0,dy);
  c.shadowColor=t.tone==='critical'?'rgba(72,22,14,.26)':'rgba(24,54,48,.22)';
  c.shadowBlur=10;c.shadowOffsetY=4;
  U.box(c,r.x,r.y,r.w,r.h,style.bg,r.lines.length===1?r.h/2:15,style.border);
  c.shadowColor='transparent';
  const ix=r.x+22,cy=r.y+r.h/2;
  if(t.tone==='success')U.symbol(c,'check',ix,cy,14,style.icon);
  else{
    c.beginPath();c.arc(ix,cy,t.tone==='info'?4:7,0,Math.PI*2);c.fillStyle=style.icon;c.fill();
    if(t.tone==='critical')U.text(c,'!',ix,cy+.5,13,'#823b2d','center',800);
  }
  r.lines.forEach((row,i)=>U.text(c,row,r.x+36,cy+(i-(r.lines.length-1)/2)*18,13,'#fffdf3','left',600));
  c.restore();
}
module.exports={show,clear,navigate,draw,placement,reserve,centerLines,lines};
