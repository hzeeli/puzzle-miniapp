'use strict';
const U=require('./ui');
const Feedback=require('./feedback');
const {photoName,photoFocus}=require('./theme');

const P=U.palette;
const PETAL_COLORS=['#f3a79a','#fff6db','#bad8a7','#f6d583'];
const PETALS=Array.from({length:16},(_,i)=>({
  x:36+(i*97)%318,y:-12-(i*43)%90,vx:((i%5)-2)*11,vy:34+(i*19)%34,
  sway:12+(i*7)%14,freq:1.4+(i%4)*.45,phase:i*.85,size:4.2+(i%3)*1.1,
  color:PETAL_COLORS[i%PETAL_COLORS.length],delay:(i%6)*.07
}));

function layout(app){
  const top=app.top,bottom=app.h-app.bottom,compact=bottom-top<630;
  const ctaH=compact?44:47,ctaY=bottom-(compact?114:119);
  const statusH=compact?38:42,statusY=ctaY-statusH-5;
  const baseLedgerH=compact?48:54;
  const rewardH=app.game.rewardText?(compact?26:30):0;
  const storageH=app.storageFailed?22:0;
  const ledgerH=baseLedgerH+rewardH+storageH;
  const ledgerY=statusY-8-ledgerH;
  const starsY=top+(compact?19:26),ribbonY=starsY+(compact?21:25),ribbonH=compact?62:78;
  const headerBottom=ribbonY+ribbonH+5;
  const spaceTop=headerBottom+Feedback.reserve(app,headerBottom),spaceBottom=ledgerY-10;
  const h=Math.min(340,Math.max(116,spaceBottom-spaceTop-8)),w=Math.min(308,h*.98);
  return {top,bottom,compact,ctaY,ctaH,statusY,statusH,ledgerY,ledgerH,baseLedgerH,rewardH,storageH,
    starsY,ribbonY,ribbonH,photo:{x:195-w/2,y:(spaceTop+spaceBottom-h)/2,w,h}};
}

function petal(c,x,y,size,angle,color){
  c.save();c.translate(x,y);c.rotate(angle);c.scale(size,size);
  c.fillStyle=color;c.beginPath();c.moveTo(-1,.2);
  c.bezierCurveTo(-.7,-.58,0,-.86,1,-.28);
  c.bezierCurveTo(.72,.46,-.26,.82,-1,.2);c.fill();c.restore();
}

function drawAmbientPetals(app,c,elapsed){
  if(app.data.settings.reduceMotion||elapsed>=5.2)return;
  const fade=1-U.clamp((elapsed-3.6)/1.6);
  for(const p of PETALS){
    const t=elapsed-p.delay;if(t<=0)continue;
    const x=p.x+p.vx*t+Math.sin(t*p.freq+p.phase)*p.sway;
    const y=app.top+p.y+p.vy*t;
    if(y>app.h-app.bottom+16)continue;
    c.save();c.globalAlpha*=U.clamp(t/.28)*fade*.82;
    petal(c,x,y,p.size,p.phase+t*1.6,p.color);c.restore();
  }
}

function drawBurstPetals(app,c){
  const bursts=app.resultBursts;
  if(app.data.settings.reduceMotion||!bursts?.length)return;
  app.resultBursts=bursts.filter(b=>app.now-b.at<1.35);
  for(const b of app.resultBursts){
    const t=app.now-b.at,alpha=1-U.clamp((t-.6)/.75);
    c.save();c.globalAlpha*=alpha*.92;
    petal(c,b.x+b.vx*t,b.y+b.vy*t+38*t*t,b.size,b.angle+b.spin*t,b.color);
    c.restore();
  }
}

function star(c,sheet,x,y,r,lit){
  if(!sheet)return;
  c.save();c.shadowColor=lit?'rgba(247,175,47,.38)':'rgba(105,101,75,.18)';
  c.shadowBlur=lit?6:2;c.shadowOffsetY=1;
  const size=sheet.width/2;
  c.drawImage(sheet,lit?0:size,0,size,sheet.height,x-r,y-r,2*r,2*r);
  c.restore();
}

function drawHeader(app,c,l,elapsed,quiet){
  const earned=Math.min(3,Math.max(0,app.result.stars||0)),sheet=app.assets.get('result-stars');
  for(let i=0;i<3;i++){
    const center=i===1,t=quiet?1:U.clamp((elapsed-.10-i*.09)/.26);
    const lit=i<earned&&t>0,sx=195+(i-1)*(l.compact?40:47),sy=l.starsY+(center?0:8);
    const baseR=center?(l.compact?20:25):(l.compact?15:19);
    const scale=quiet?1:(lit?U.backOut(t,1.55):U.easeOut(t));
    if(!quiet&&lit&&t>0&&t<1){
      c.save();c.beginPath();c.arc(sx,sy,baseR*(.7+1.05*U.easeOut(t)),0,Math.PI*2);
      c.strokeStyle='rgba(244,194,78,'+((1-t)*.68)+')';c.lineWidth=2.2;c.stroke();c.restore();
    }
    if(scale>0)star(c,sheet,sx,sy,baseR*scale,lit);
  }
  const ribT=quiet?1:U.clamp((elapsed-.18)/.24),ribScale=quiet?1:.94+.06*U.backOut(ribT,1.1);
  const ribbon=app.assets.get('result-ribbon');
  c.save();c.globalAlpha*=U.easeOut(ribT);
  c.translate(195,l.ribbonY+l.ribbonH/2);c.scale(ribScale,ribScale);c.translate(-195,-l.ribbonY-l.ribbonH/2);
  if(ribbon)c.drawImage(ribbon,31,l.ribbonY,328,l.ribbonH);
  c.shadowColor='rgba(255,251,227,.88)';c.shadowBlur=3;
  U.title(c,'第 '+app.game.level.id+' 关完成！',195,l.ribbonY+l.ribbonH*.32,l.compact?24:28,'#6e3418');
  c.restore();
  U.control(c,app,'result-home','home',28,l.top+24,35,()=>app.navigate('home'));
}

function tape(c,x,y){
  c.save();c.translate(x,y);c.rotate(-.11);
  c.fillStyle='rgba(242,216,154,.83)';c.beginPath();c.moveTo(-29,-5);
  c.lineTo(-24,-8);c.lineTo(28,-8);c.lineTo(25,-3);c.lineTo(30,5);
  c.lineTo(-27,8);c.lineTo(-25,2);c.closePath();c.fill();c.restore();
}

function drawPureBadge(c,x,y,scale,alpha){
  c.save();c.translate(x,y);c.scale(scale,scale);c.globalAlpha*=alpha;
  U.box(c,-40,-10.5,80,21,'#e6f2dc',10.5,'#a8c49a');
  U.symbol(c,'leaf',-29,0,12,'#446c3d');
  U.text(c,'未用道具',7,.5,13,'#355b32','center',700);
  c.restore();
}

function heroPhotoId(app){
  const level=app.game.level,completed=app.game.state.completed;
  return app.game.heroPhotoId||level.featuredPhotoId||level.photoIds[completed[completed.length-1]]||level.photoIds[0];
}

function drawPrint(app,c,l,elapsed,quiet){
  const level=app.game.level,id=heroPhotoId(app);
  const {x,y,w,h}=l.photo,caption=l.compact?24:30;
  const transfer=!quiet&&app.resultTransfer?.photoId===id&&app.resultTransfer.from?app.resultTransfer.from:null;
  const enterT=quiet?1:U.clamp(elapsed/(transfer?.38:.32));
  const posK=U.easeOut(enterT),sizeK=U.backOut(enterT,.75);
  const toImgW=Math.max(12,w-12),toImgH=Math.max(12,h-caption-10),toImgOffY=(2-caption)/2;
  const toFocus=photoFocus[id]??.31;
  let cx=x+w/2,cy=y+h/2,pw=w,ph=h,imgW=toImgW,imgH=toImgH,imgOffX=0,imgOffY=toImgOffY,focus=toFocus,angle=-.042,frameAlpha=1;
  if(transfer){
    cx=transfer.frameCx+(cx-transfer.frameCx)*posK;
    cy=transfer.frameCy+(cy-transfer.frameCy)*posK;
    pw=transfer.frameW+(w-transfer.frameW)*sizeK;
    ph=transfer.frameH+(h-transfer.frameH)*sizeK;
    imgW=transfer.imgW+(toImgW-transfer.imgW)*sizeK;
    imgH=transfer.imgH+(toImgH-transfer.imgH)*sizeK;
    imgOffX=transfer.imgOffsetX*(1-posK);
    imgOffY=transfer.imgOffsetY+(toImgOffY-transfer.imgOffsetY)*posK;
    focus=.5+(toFocus-.5)*posK;
    angle=-.042*posK;frameAlpha=U.clamp((enterT-.22)/.55);
  }else if(!quiet){
    cy+=(1-posK)*18;
    const s=.92+.08*U.backOut(enterT,1.1);
    pw*=s;ph*=s;imgW*=s;imgH*=s;imgOffY*=s;
  }
  const nudge=app.resultNudge&&!quiet?U.clamp((app.now-app.resultNudge.at)/.55):1;
  if(nudge<1){
    const wave=U.spring(nudge,2.1,5.2);
    angle+=app.resultNudge.dir*.055*wave;
    const ns=1+.022*Math.abs(wave);pw*=ns;ph*=ns;imgW*=ns;imgH*=ns;imgOffX*=ns;imgOffY*=ns;
  }
  const pure=Boolean(level.session&&app.game.pureClear&&!app.game.toolHistory?.length);
  c.save();c.translate(cx,cy);c.rotate(angle);
  c.shadowColor='rgba(72,78,56,.26)';c.shadowBlur=11;c.shadowOffsetY=5;
  U.box(c,-pw/2,-ph/2,pw,ph,'#fffdee',9);c.shadowColor='transparent';
  const imgX=imgOffX-imgW/2,imgY=imgOffY-imgH/2;
  U.photo(c,app.assets.get(id),imgX,imgY,imgW,imgH,5,focus);
  if(frameAlpha>0){
    const textY=ph/2-caption*.52;
    c.save();c.globalAlpha*=frameAlpha;
    if(pure){
      U.text(c,U.ellipsis(c,photoName(id),pw-102,13),imgX+2,textY,13,P.muted,'left',600);
      const stampT=quiet?1:U.clamp((elapsed-.30)/.22);
      if(stampT>0)drawPureBadge(c,pw/2-47,textY,quiet?1:1.18-.18*U.backOut(stampT,1.15),U.easeOut(stampT));
    }else{
      U.text(c,U.ellipsis(c,photoName(id),pw-16,13),0,textY,13,P.muted,'center',600);
    }
    tape(c,-pw*.22,-ph/2-6);
    c.restore();
  }
  c.restore();
}

function drawToolPouch(c,x,y,bump){
  const s=1+.22*Math.max(0,bump);
  c.save();c.translate(x,y);c.scale(s,s);
  c.fillStyle='#dcead0';c.strokeStyle='#6d9460';c.lineWidth=1.3;
  c.beginPath();c.moveTo(-6,-5);c.quadraticCurveTo(-9,3,-7,7);c.quadraticCurveTo(0,9,7,7);c.quadraticCurveTo(9,3,6,-5);c.closePath();
  c.fill();c.stroke();
  c.beginPath();c.moveTo(-4,-5);c.lineTo(-6,-8.5);c.lineTo(6,-8.5);c.lineTo(4,-5);c.closePath();c.fill();c.stroke();
  c.strokeStyle='#c99335';c.lineWidth=1.4;c.beginPath();c.moveTo(-5,-4.5);c.lineTo(5,-4.5);c.stroke();
  c.restore();
}

function drawMiniTool(c,id,x,y){
  c.save();c.translate(x,y);
  if(id==='focus'){
    c.fillStyle='#72b7ce';c.beginPath();c.arc(0,1,4.8,0,Math.PI*2);c.fill();
    c.fillStyle='#eefcff';c.beginPath();c.arc(-1.6,-.6,1.4,0,Math.PI*2);c.fill();
  }else if(id==='snap'){
    c.fillStyle='#ea989f';
    for(let i=0;i<5;i++){c.rotate(Math.PI*2/5);c.beginPath();c.ellipse(0,-3.2,1.9,3,0,0,Math.PI*2);c.fill();}
    c.fillStyle='#ffdc85';c.beginPath();c.arc(0,0,1.8,0,Math.PI*2);c.fill();
  }else{
    U.symbol(c,'leaf',0,0,11,'#53864e');
  }
  c.restore();
}

function cloudStatus(result,storageFailed){
  if(result.syncing)return '正在同步闯关进度…';
  if(result.error)return result.error+' · 点击重试';
  if(result.notice){
    if(!storageFailed)return result.notice;
    if(!result.notice.includes('本机'))return result.notice.replace('进度已保存，','');
  }
  if(result.cloud)return '闯关进度已同步';
  return '';
}

function drawLedger(app,c,l,status,elapsed,quiet){
  const {game:g,result:r}=app;
  const enterT=quiet?1:U.clamp((elapsed-.24)/.26),dy=quiet?0:(1-U.easeOut(enterT))*12;
  const countK=quiet?1:U.easeOut(U.clamp((elapsed-.26)/.38));
  const x=34,w=322,y=l.ledgerY+dy,h=l.ledgerH;
  c.save();c.globalAlpha*=U.easeOut(enterT);
  U.box(c,x,y+3,w,h,'rgba(126,124,73,.20)',16);
  U.box(c,x,y,w,h,U.gradient(c,x,y,w,h,['#fffdf1','#fff5d7']),16,'#dfd0a2');
  const shownMs=Number.isFinite(r.localMs)?Math.round(r.localMs*countK):r.localMs;
  const shownMoves=Math.round(g.moves.length*countK);
  const cols=[
    ['本关用时',U.time(shownMs,true)],
    ['拼好照片',g.state.completed.length+' / '+g.level.photoIds.length+' 张'],
    ['使用步数',shownMoves+' 步']
  ];
  const colW=w/3,labelY=y+l.baseLedgerH*.31,valY=y+l.baseLedgerH*.69;
  cols.forEach(([label,val],i)=>{
    const cx=x+(i+.5)*colW;
    if(i){c.fillStyle='#e8dab1';c.fillRect(x+i*colW,y+10,1,l.baseLedgerH-20);}
    U.text(c,label,cx,labelY,13,P.muted,'center',600);
    U.text(c,val,cx,valY,l.compact?15:16,P.ink,'center',700);
  });
  let cursorY=y+l.baseLedgerH;
  if(g.rewardText){
    const ry=cursorY,rh=l.rewardH,cy=ry+rh/2;
    c.fillStyle='#e5dcb8';c.fillRect(x+16,ry,w-32,1);
    U.box(c,x+8,ry+3,w-16,rh-6,'#edf7e3',10);
    const source=g.rewardItems?.length?g.rewardItems:[{id:'breeze',count:1}];
    const tokens=[];
    for(const item of source)for(let k=0;k<Math.max(1,item.count||1);k++)tokens.push(item.id);
    const pouchX=x+34;
    let pouchBump=0;
    if(!quiet){
      tokens.forEach((id,i)=>{
        const start=.38+i*.075,ft=U.clamp((elapsed-start)/.32);
        if(ft>0&&ft<1){
          const fx=x+w-42+(pouchX-x-w+42)*U.easeOut(ft);
          const fy=cy-14*Math.sin(ft*Math.PI);
          drawMiniTool(c,id,fx,fy);
        }else if(ft>=1){
          const bt=U.clamp((elapsed-start-.32)/.24);
          if(bt<1)pouchBump=Math.max(pouchBump,U.spring(bt,1.5,5));
        }
      });
    }
    drawToolPouch(c,pouchX,cy+1,pouchBump);
    U.text(c,'本关补给',x+52,cy,13,P.muted,'left',600);
    U.text(c,g.rewardText,x+w-20,cy,14,'#38683a','right',700);
    cursorY+=rh;
  }
  if(app.storageFailed){
    const sy=cursorY,sh=l.storageH,cy=sy+sh/2;
    c.fillStyle='#e8d8ab';c.fillRect(x+16,sy,w-32,1);
    U.text(c,'本机进度',x+24,cy,13,'#873e31','left',600);
    U.text(c,'进度未保存',x+w-20,cy,13,'#873e31','right',700);
  }
  c.restore();
  if(status.length){
    const cy=l.statusY+l.statusH/2,lineStep=status.length>=3?13:16;
    if(r.error){
      const width=334,bh=Math.min(l.statusH,Math.max(26,status.length*lineStep+8)),by=cy-bh/2;
      U.box(c,195-width/2,by,width,bh,'#fff5ee',12,'#d49b87');
      status.forEach((row,i)=>U.text(c,row,195,cy+(i-(status.length-1)/2)*lineStep,13,'#873e31','center',600));
      app.hit('retry-result',195-width/2,by,width,bh,()=>app.syncResult());
    }else{
      c.save();c.shadowColor='rgba(255,253,242,.92)';c.shadowBlur=4;
      status.forEach((row,i)=>U.text(c,row,195,cy+(i-(status.length-1)/2)*lineStep,13,P.muted,'center',600));
      c.restore();
    }
  }
}

function drawActions(app,c,l){
  const canVerify=app.game.verifying&&!app.result.syncing&&!app.result.error;
  const next=canVerify?app.nextVerificationLevel():null;
  const verify=Number.isSafeInteger(next)&&next>0;
  const label=verify?'继续补验第 '+next+' 关':'进入下一关';
  const y=l.ctaY+(app.pressed==='next'?2:0);
  const fontSize=verify?18:21;
  U.buttonPlate(c,app,72,y,246,l.ctaH);
  c.font='700 '+fontSize+'px "PingFang SC","Microsoft YaHei",sans-serif';
  const textW=c.measureText(label).width,iconW=11,gap=8,startX=195-(iconW+gap+textW)/2;
  c.fillStyle='#fffde9';c.beginPath();c.moveTo(startX,y+l.ctaH*.33);c.lineTo(startX+iconW,y+l.ctaH*.5);c.lineTo(startX,y+l.ctaH*.67);c.closePath();c.fill();
  U.text(c,label,startX+iconW+gap,y+l.ctaH*.49,fontSize,'#fffdf3','left',700);
  app.hit('next',72,l.ctaY,246,l.ctaH,()=>verify?app.verifyRankLevel(next):app.startNextLevel());
  const navY=l.bottom-37;
  U.surface(c,120,navY-19,150,38,{gold:true});
  U.gardenBadge(c,app,2,151,navY,14);U.text(c,'闯关榜',205,navY,14,P.ink,'center',700);
  app.hit('result-rank',120,navY-22,150,44,()=>app.showLeaderboard());
}

function nudge(app,x,y){
  if(app.scene!=='result'||!app.game||app.data?.settings?.reduceMotion)return false;
  const p=layout(app).photo;
  if(x<p.x||x>p.x+p.w||y<p.y||y>p.y+p.h)return false;
  app.resultNudge={at:app.now,dir:x<195?-1:1};
  const bursts=app.resultBursts||(app.resultBursts=[]);
  for(let i=0;i<6;i++){
    const a=-Math.PI*.85+(i/5)*Math.PI*.7,spd=42+(i%3)*18;
    bursts.push({x,y,vx:Math.cos(a)*spd,vy:Math.sin(a)*spd-24,size:4.2+(i%2)*.9,angle:i,spin:(i%2?1:-1)*2.6,color:PETAL_COLORS[i%PETAL_COLORS.length],at:app.now});
  }
  return true;
}

function draw(app,c){
  const status=Feedback.lines(c,cloudStatus(app.result,app.storageFailed),316),l=layout(app);
  const quiet=!!app.data.settings.reduceMotion;
  const elapsed=quiet?1:Math.max(0,app.now-(app.sceneAt??(app.now-1)));
  drawAmbientPetals(app,c,elapsed);
  drawHeader(app,c,l,elapsed,quiet);
  drawPrint(app,c,l,elapsed,quiet);
  drawBurstPetals(app,c);
  drawLedger(app,c,l,status,elapsed,quiet);
  drawActions(app,c,l);
}
module.exports={draw,nudge,layout};
