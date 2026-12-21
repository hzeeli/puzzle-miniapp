const Tutorial=require('./tutorial');
const U=require('./ui'),B=require('./board');
const {photoFocus}=require('./theme');
const Journal=require('./journey-progress');
const Garden=require('./garden-tools');
const Result=require('./result');
const Feedback=require('./feedback');
const P=U.palette;
function background(app,c){
  c.fillStyle='#e0f3e2';c.fillRect(0,0,390,app.h);
  U.photo(c,app.assets.get('garden'),0,0,390,app.h,0);
  if(app.scene!=='home'){
    c.fillStyle=app.scene==='result'?'rgba(255,250,231,.14)':app.scene==='game'?'rgba(245,251,230,.74)':'rgba(251,255,240,.72)';
    c.fillRect(0,0,390,app.h);
  }
}
function nav(app,c,title,back=()=>app.navigate('home')){
  U.control(c,app,'back','back',29,app.top+23,38,back);U.title(c,title,195,app.top+23,24);
}
function homeLayout(app){
  const bottom=app.h-app.bottom,compact=bottom-app.top<650;
  const cta={x:62,y:bottom-(compact?142:168),w:266,h:compact?49:55};
  const logo={x:50,y:app.top+15,w:290,h:compact?76:92};
  const artTop=logo.y+logo.h+12;
  const statusH=app.storageFailed||app.deleteState==='local-failed'?36:0;
  return{logo,cta,artTop:artTop+Feedback.reserve(app,artTop),artBottom:cta.y-25-statusH,controlsY:bottom-(compact?37:48)};
}
function homeArt(app,c,ids,layout){
  const id=ids[0];
  const {artTop,artBottom}=layout,h=Math.min(278,Math.max(70,artBottom-artTop-13)),w=h*.78,cy=(artTop+artBottom)/2;
  app.hit('cover',192-w*.75,cy-h/2,w*1.5,h+18,()=>playCurrent(app));
  c.save();c.translate(192,cy);
  U.frame(c,app.assets.get(ids[1]),-w*.76,-h*.40,w*.72,h*.80,-.17);
  U.frame(c,app.assets.get(ids[2]),w*.03,-h*.37,w*.70,h*.78,.17);
  c.rotate(-.055);
  const x=-w/2,y=-h/2,image=app.assets.get(id)||app.assets.get('photo-01');
  if(image){
    const source=U.crop(image,w,h),tw=w/2,th=h/2;
    source.y=Math.max(0,Math.min(image.height-source.h,image.height*(photoFocus[id]||.5)-source.h/2));
    U.box(c,x-3,y-3,w+6,h+6,'#fff8e4',12,'#e5dbc0');
    c.save();c.setLineDash([4,4]);U.box(c,x+tw+2,y+th+2,tw-4,th-4,'rgba(218,225,204,.42)',6,'rgba(148,142,114,.5)');c.restore();
    const age=app.now-app.sceneAt,quiet=app.data.settings.reduceMotion;
    const p=app.pointer?.hit?.id==='cover'?app.pointer:null;
    const liftT=p?U.clamp(.85+(p.x-p.sx)/26):quiet?1:U.backOut(age/.34,1.05)+.09*Math.sin(age*2.8);
    for(let i=0;i<4;i++){
      const col=i%2,row=Math.floor(i/2),float=i===3;
      c.save();c.translate(x+(col+.5)*tw,y+(row+.5)*th);
      if(float){
        c.translate(19*liftT,11*liftT);
        c.rotate(.095*liftT);c.scale(1+.025*liftT,1+.025*liftT);
      }
      c.shadowColor=float?'rgba(34,67,54,.36)':'rgba(42,73,53,.22)';
      c.shadowBlur=float?9:3;c.shadowOffsetY=float?6:2;
      U.box(c,-tw/2,-th/2,tw,th,P.paper,7);c.shadowColor='transparent';
      const edge=float?2.5:1.7;
      U.rounded(c,-tw/2+edge,-th/2+edge,tw-edge*2,th-edge*2,5);c.clip();
      c.drawImage(image,source.x+col*source.w/2,source.y+row*source.h/2,source.w/2,source.h/2,-tw/2,-th/2,tw,th);
      c.restore();
    }
    if(liftT>.5){
      U.sparkle(c,tw+19,3,quiet?4.5:4.5+1.3*Math.sin(age*3),'#f8c76d');
      U.sparkle(c,tw+25,-6,2.4,'#fff5c8');
    }
  }
  c.restore();
}
function playCurrent(app){
  if(app.data.journeyRuns?.story?.session)return app.resumeSession('story');
  return app.openSession(Journal.nextStory(app.data));
}
function home(app,c){
  const layout=homeLayout(app),{logo,cta,controlsY}=layout;
  const saved=app.data.journeyRuns?.story?.session,session=saved||Journal.nextStory(app.data);
  const ids=session.photoIds.slice(0,3),key=ids.join('/');
  if(app.homePhoto!==key){app.homePhoto=key;app.assets.loadAll(ids).catch(()=>{});}
  U.contain(c,app.assets.get('brand-logo'),logo.x,logo.y,logo.w,logo.h);
  homeArt(app,c,ids,layout);
  const veilTop=Math.max(cta.y-28,app.h-180);
  c.fillStyle=U.gradient(c,0,veilTop,0,app.h-veilTop,['rgba(255,253,242,0)','rgba(255,253,242,.34)']);
  c.fillRect(0,veilTop,390,app.h-veilTop);
  if(app.storageFailed||app.deleteState==='local-failed'){
    const partial=app.deleteState==='local-failed',cy=cta.y-26;
    U.box(c,37,cy-16,316,32,'#fff2de',16,'#b88669');
    U.text(c,partial?'云端已清除，本机清理失败 · 重试':'进度未保存 · 重试保存',195,cy,13,'#873e31','center');
    app.hit('retry-local-save',37,cy-18,316,36,()=>partial?app.retryLocalDelete():app.save());
  }
  const first=!saved&&session.index===1;
  const artSpace=layout.artBottom-layout.artTop;
  if(first&&!app.storageFailed&&artSpace>350){
    hudText(c,'拖动一角，同时拼好两张照片',195,cta.y-(artSpace<400?27:40),16,P.ink,'center');
  }
  U.button(c,app,'play',first?'开始拼图':(saved?'继续':'开始')+'第 '+session.index+' 关',cta.x,cta.y,cta.w,cta.h,()=>playCurrent(app));
  const shortcuts=[['home-ranks','闯关榜',()=>app.showLeaderboard()],['home-profile','我的',()=>app.navigate('profile')]];
  shortcuts.forEach(([id,label,fn],i)=>{
    const x=74+i*128;
    U.surface(c,x,controlsY-21,115,43,{gold:true});
    if(i===0)U.gardenBadge(c,app,2,x+23,controlsY,16);else U.avatar(c,app,app.data.profile,x+23,controlsY,16);
    U.text(c,label,x+70,controlsY,15,P.ink,'center',700);
    app.hit(id,x,controlsY-22,115,45,fn);
  });
}
function intro(app,c){
  const l=app.selectedLevel,bottom=app.h-app.bottom,ctaY=bottom-107;
  nav(app,c,'第 '+l.id+' 关');
  const cols=Math.ceil(l.photoIds.length/2),w=Math.min(144,322/cols-7),available=ctaY-96-(app.top+82);
  const h=Math.min(w*1.45,(available-14)/2),top=app.top+82+Math.max(0,(available-2*h-14)/2),left=(390-(w+8)*cols+8)/2;
  const failed=app.previewError;
  l.photoIds.forEach((id,i)=>{
    const image=app.assets.get(id),x=left+(i%cols)*(w+8),y=top+Math.floor(i/cols)*(h+14);
    U.frame(c,image,x,y,w,h,((i%cols)-(cols-1)/2)*.025,{focusY:photoFocus[id]});
    if(!image){
      U.symbol(c,'album-lock',x+w/2,y+h/2-9,15,'#93ac92');
      U.text(c,failed?'待重试':'载图中',x+w/2,y+h/2+11,13,'#526756','center');
    }
  });
  if(failed){
    U.text(c,'预览图暂未载入，开始拼图时重试',195,bottom-26,13,P.brown,'center');
  }
  const details=[l.photoIds.length+' 张照片'];
  if(l.hiddenTokens?.length)details.push(l.hiddenTokens.length+' 片晨雾云片');
  if(l.pinnedTokens?.length)details.push('雏菊花扣');
  details.push('三星目标 '+(l.goldMoves||l.difficulty.verifiedMoves)+' 步');
  hudText(c,details.join(' · '),195,ctaY-62,13,P.muted,'center',600);
  const guideLine=l.pinnedTokens?.length?'围着花扣拼好照片，雏菊就会松开':l.hiddenTokens?.length?'移动云片，或在旁边拼合碎片，就能拨开晨雾':l.id===1?'把散开的那一角，拖回同一张照片':'拖动相连的碎片，拼完整张照片';
  hudText(c,guideLine,195,ctaY-33,15,P.ink,'center',700);
  const unseen=Tutorial.mechanics(l).some(key=>!app.data.learnedMechanics?.[key]);
  U.button(c,app,'start-level',unseen?'查看新玩法':'开始拼图',53,ctaY,284,57,()=>app.beginSelected(),{size:24});
}
function openModal(app,value){
  if(app.openModal)app.openModal(value);else app.modal={...value,at:app.now};
}
function hudText(c,value,x,y,size,color,align='center',weight=700){
  c.save();c.shadowColor='rgba(255,253,242,.92)';c.shadowBlur=5;
  U.text(c,value,x,y,size,color,align,weight);c.restore();
}
function gameTitle(app,c,g,b,y){
  const combo=g.combo;
  if(combo&&app.now-combo.at<1.1){
    const {cascade,count}=combo;
    const label=cascade?'落下连拼 ×'+count:count===2?'一拖双拼':'一拖拼好 '+count+' 张';
    U.box(c,135,y-15,116,30,cascade?'#d8f6e9':'#fff0b9',15,cascade?'#75af94':'#dea84e');
    U.text(c,label,193,y,16,cascade?'#155e4b':'#814317','center',800);
    return;
  }
  const n=g.level.id,age=app.now-app.sceneAt;
  let cue='';
  if(!g.stage&&!g.drag&&!app.toast){
    if(g.groupGuide&&app.now-g.groupGuide.at<2.5)cue='连好的碎片可以一起拖';
    else if(!g.moves.length){
      if(n===1)cue='把海岸拖回灯塔下方';
      if(g.level.session.version===4&&n===3)cue='拼好风筝，看看石榴落在哪里';
      if(g.level.session.version===4&&n===6)cue='有牌的列会自动补片';
    }
  }
  const gap=(b.hasDeck?b.deckY:b.y)-y;
  if(cue&&gap>=66){
    hudText(c,cue,195,y+gap*.58,15,P.ink,'center');
  }else if(cue&&b.hasDeck&&n===6){
    hudText(c,cue,b.x+b.w*3,b.deckY+b.backHeight/2,13,P.ink,'center');
  }else if(cue&&(g.groupGuide||age<3)){
    const short=g.groupGuide?'试试整组拖动':n===1?'拖动交换':'先拼风筝';
    hudText(c,short,193,y,17,P.ink,'center');return;
  }
  hudText(c,'第 '+n+' 关',193,y,20,P.ink,'center',700);
}
function game(app,c){
  const g=app.game,y=app.top+23,b=B.layout(app),quiet=!!app.data?.settings?.reduceMotion;
  hudText(c,g.moves.length+' 步',18,y-8,16,P.ink,'left');
  hudText(c,app.storageFailed?'进度未保存':'三星 ≤ '+g.level.goldMoves+' 步',18,y+10,13,app.storageFailed?'#803024':P.muted,'left',600);
  gameTitle(app,c,g,b,y);
  const bump=g.counterBump&&!quiet?U.clamp((app.now-g.counterBump.at)/.28):1;
  const pop=bump<1?1+.28*Math.max(0,U.spring(bump,1.4,4.5)):1;
  c.save();c.translate(303,y);
  if(bump<1){
    c.beginPath();c.arc(0,0,12+16*U.easeOut(bump),0,Math.PI*2);
    c.strokeStyle='rgba(230,176,56,'+((1-bump)*.62)+')';c.lineWidth=2.2;c.stroke();
  }
  c.scale(pop,pop);
  const shown=g.stage?.event.type==='complete'?g.stage.event.after:g.visual;
  hudText(c,shown.completed.length+'/'+g.level.photoIds.length,0,0,16,bump<.55?'#9b5b18':P.ink,'center',700);
  c.restore();
  U.control(c,app,'pause','pause',361,y,37,()=>openModal(app,{type:'pause'}));
  B.draw(app,c);
  const notice=app.toast,needsInline=notice&&notice.until>app.now&&
    ['no-hint','move-limit','edge','pin'].includes(notice.key)&&!app.modal&&!Feedback.placement(app,c);
  if(needsInline){
    app.feedbackInline=notice.key;
    if(notice.key==='edge')Tutorial.markEdgeShown(g);
  }
  const focusing=!quiet&&!app.modal&&(g.drag?.active||g.stage?.event?.type==='complete');
  const buttons=[['hint','hint',g.hint?.outlineOnly?'看方向':'提示',()=>app.hint()],['game-photos','album','原图',()=>openModal(app,{type:'photos',photoIds:g.level.photoIds})],['garden-tools','leaf','花园工具',()=>{if(!g.stage)openModal(app,{type:'garden-tools'});}]];
  buttons.forEach(([id,icon,label,fn],i)=>{
    const width=112,x=17+i*122,y=b.footerY-19;
    const disabled=id==='garden-tools'&&g.stage;
    c.save();if(disabled)c.globalAlpha*=.6;else if(focusing)c.globalAlpha*=.56;
    U.surface(c,x,y,width,38);
    if(id==='hint'&&needsInline&&notice.key==='move-limit'){
      U.atlas(c,app,icon,x+9,y+5,28);
      U.text(c,'步数已满',x+72,y+12,13,'#803024','center',700);
      U.text(c,'暂停可重玩',x+72,y+27,13,P.brown,'center',600);
    }else if(id==='hint'&&needsInline&&(notice.key==='edge'||notice.key==='pin')){
      const pair=notice.key==='edge'?['整块需留在','棋盘内']:['雏菊花扣','不可移动'];
      U.text(c,pair[0],x+width/2,y+12,13,P.ink,'center',700);
      U.text(c,pair[1],x+width/2,y+27,13,P.muted,'center',600);
    }else{
      const text=id==='hint'&&needsInline?'暂无提示':label;
      c.font='600 14px -apple-system,"PingFang SC","Microsoft YaHei",sans-serif';
      const iconW=icon==='leaf'?24:26,gap=5,total=iconW+gap+c.measureText(text).width,start=x+(width-total)/2;
      if(icon==='leaf')U.gardenBadge(c,app,3,start+12,y+19,12);else U.atlas(c,app,icon,start-1,y+6,26);
      U.text(c,text,start+iconW+gap,y+19,14,P.ink,'left',600);
    }
    c.restore();
    if(!disabled){
      const action=id==='hint'&&needsInline&&notice.key==='move-limit'?()=>openModal(app,{type:'pause'}):fn;
      app.hit(id,x,y-2,width,42,action);
    }
  });
}
function podium(app,c,entries,top,height){
  const count=Math.min(3,entries.length);
  if(count===1){
    const entry=entries[0],w=256,r=Math.min(38,height*.23),center=top+height*.42;
    U.surface(c,195-w/2,top+6,w,height-12,{gold:true});
    U.avatar(c,app,entry,195,center,r);U.medal(c,entry.rank,195+r-3,center+r*.68,12);
    U.text(c,U.ellipsis(c,entry.nickname,w-28,15),195,top+height-44,15,P.ink,'center',700);
    U.text(c,'已通 '+entry.levelId+' 关',195,top+height-22,14,P.brown,'center',700);
    return;
  }
  const slots=count===2?[[0,115,148],[1,275,148]]:[[1,74,110],[0,195,112],[2,316,110]];
  for(const [index,x,cardW]of slots){
    const entry=entries[index];if(!entry)continue;
    const r=Math.min(index===0?30:24,height*.21),y=top+(index===0?0:8);
    U.surface(c,x-cardW/2,y+8,cardW,height-(y-top)-10,{gold:index===0});
    const center=(y+top+height-46)/2;
    U.avatar(c,app,entry,x,center,r);U.medal(c,entry.rank,x+r-3,center+r*.68,11.5);
    U.text(c,U.ellipsis(c,entry.nickname,cardW-18,13),x,top+height-34,13,P.ink,'center',600);
    U.text(c,'已通 '+entry.levelId+' 关',x,top+height-15,14,P.brown,'center',700);
  }
}
function ranks(app,c){
  const r=app.rank;
  nav(app,c,'闯关榜');
  const verify=Number.isInteger(r.verifyLevel)&&r.verifyLevel>0;
  const contentTop=app.top+(r.syncError?104:82),top=contentTop+Feedback.reserve(app,contentTop),end=app.h-app.bottom;
  const footerH=verify&&r.entries.length?84:46,bottom=end-footerH-18;
  const subtitleY=app.top+57;
  U.text(c,'按连续通关数排名 · 同关先达者居前',195,subtitleY,13,P.muted,'center');
  if(r.syncError&&!r.loading&&!r.error){
    U.text(c,'本机进度待同步 · 点击重试',195,subtitleY+25,13,P.brown,'center',700);
    app.hit('rank-resync',70,subtitleY+10,250,30,()=>app.showLeaderboard());
  }
  if(r.loading){
    U.text(c,'正在读取闯关榜…',195,(bottom+top)/2,16,P.ink,'center');return;
  }
  if(r.error){
    const center=(bottom+top)/2;
    Feedback.centerLines(c,r.error,195,center-32,310,P.ink);
    U.button(c,app,'rank-retry','重新读取',75,center+28,240,49,()=>app.showLeaderboard());return;
  }
  if(!app.profile){
    const center=(bottom+top)/2;
    U.atlas(c,app,'cloud',161,center-93,68);
    U.text(c,'连接微信后查看排名和同步成绩',195,center+4,16,P.ink,'center');
    U.button(c,app,'rank-login',app.cloudStatus==='loading'?'正在连接…':'连接闯关榜',68,center+40,254,50,
      async()=>{if(await app.connectCloud())await app.showLeaderboard();},{disabled:app.cloudStatus==='loading'});
    return;
  }
  if(!r.entries.length){
    const center=(bottom+top)/2;
    U.gardenBadge(c,app,2,195,center-54,40);
    U.text(c,'还没有通关记录',195,center+6,20,P.ink,'center',700);
    if(verify){
      U.text(c,'旧存档只有成绩，重新通关即可上榜',195,center+34,13,P.muted,'center');
      U.button(c,app,'rank-verify','补验第 '+r.verifyLevel+' 关',75,center+54,240,47,()=>app.verifyRankLevel(r.verifyLevel),{size:18});
    }else{
      U.button(c,app,'rank-challenge','去闯关',75,center+44,240,47,()=>playCurrent(app));
    }
  }else{
    const rows=r.entries.slice(3),space=bottom-top;
    const single=r.entries.length===1;
    const podiumH=single?Math.min(204,Math.max(150,space*.42)):Math.min(162,Math.max(92,space-rows.length*41-10));
    podium(app,c,r.entries,top,podiumH);
    if(single&&space-podiumH>96){
      const promptY=top+podiumH+Math.min(54,(space-podiumH-64)*.5);
      hudText(c,'继续向前闯关，或邀好友同游花园',195,promptY,13,P.muted,'center',600);
      if(!verify)U.button(c,app,'rank-challenge','继续闯关',85,promptY+22,220,44,()=>playCurrent(app),{size:18});
    }
    if(rows.length){
      const listY=top+podiumH+8,listH=Math.min(rows.length*48,space-podiumH-8),rowH=listH/rows.length;
      U.surface(c,18,listY,354,listH);
      rows.forEach((entry,i)=>{
        const ry=listY+i*rowH,cy=ry+rowH/2;
        if(entry.isSelf)U.box(c,21,ry+2,348,rowH-4,'#fff8e2',i===0||i===rows.length-1?12:6);
        if(i){c.fillStyle='#dce7d8';c.fillRect(34,ry,322,1);}
        U.text(c,entry.rank,40,cy,14,P.brown,'center',700);
        U.avatar(c,app,entry,72,cy,Math.min(15,rowH*.37));
        U.text(c,U.ellipsis(c,entry.nickname,152,14),98,cy,14,P.ink,'left',600);
        U.text(c,'已通 '+entry.levelId+' 关',354,cy,14,P.ink,'right',700);
      });
    }
  }
  const own=r.ownBest,cardY=end-footerH-12;
  U.surface(c,18,cardY,354,footerH,{gold:verify&&r.entries.length>0});
  const label=own?'第 '+own.rank+' 名 · 已通 '+own.levelId+' 关':'尚未上榜';
  U.text(c,'我的排名',38,cardY+23,14,P.ink,'left',600);
  U.text(c,label,352,cardY+23,14,P.brown,'right',700);
  if(verify&&r.entries.length){
    c.fillStyle='#e1d8b8';c.fillRect(34,cardY+42,322,1);
    U.text(c,'旧存档重新通关即可上榜',38,cardY+63,13,P.muted,'left',600);
    U.button(c,app,'rank-verify','补验第 '+r.verifyLevel+' 关',228,cardY+47,128,32,()=>app.verifyRankLevel(r.verifyLevel),{size:13});
  }
}
function nativeProfileButton(app,rect){
  const visible=app.scene==='profile'&&!app.modal&&!app.wechatProfileLoading&&!app.deleting&&app.wechatProfileReady;
  if(!visible){if(app.profileNativeControl){app.profileNativeControl.destroy();app.profileNativeControl=null;}return;}
  if(!rect)return;
  const key=[rect.x,rect.y,rect.w,rect.h].join(',');if(!app.profileNativeControl)app.profileNativeControl=app.createWechatProfileButton(rect);else if(key!==app.profileNativeRect)app.profileNativeControl.setRect(rect);app.profileNativeRect=key;
  if(app.profileNativeControl)app.profileNativeControl.show();
}
function profile(app,c){
  nav(app,c,'我的花园');
  const headerBottom=app.top+58,noticeY=headerBottom+Feedback.reserve(app,headerBottom),bottom=app.h-app.bottom-8;
  const deleteMessage=app.deleteState==='unknown'?'云端删除结果待确认，本机记录已保留':
    app.deleteState==='rejected'?'删除未完成，本机记录已保留':'';
  const feedbackMessage=app.wechatProfileError||(app.wechatProfileNoticeUntil>app.now?'✓ 微信头像昵称已同步':'');
  const extra=Math.max(0,Feedback.lines(c,feedbackMessage,304).length-2)*18;
  const top=noticeY+(deleteMessage?66:0);
  if(deleteMessage){
    U.surface(c,24,noticeY,342,58,{gold:true});Feedback.centerLines(c,deleteMessage,143,noticeY+29,210,'#873e31');
    U.text(c,app.deleting?'处理中…':'重试删除',307,noticeY+29,14,'#873e31','center',700);
    if(!app.deleting)app.hit('delete-account',255,noticeY+6,99,45,()=>app.modal={type:'delete'});
  }
  app.maxScroll=Math.max(0,594+extra-(bottom-top));
  c.save();c.beginPath();c.rect(0,top,390,bottom-top);c.clip();app.clip={top,bottom};
  const cardY=top-app.scroll,y=cardY+extra,record=app.data.profile||{},isWechat=record.profileSource==='wechat';
  U.surface(c,24,cardY+4,342,219+extra,{gold:true});U.avatar(c,app,isWechat?record:null,195,cardY+53,36);
  U.title(c,isWechat?U.ellipsis(c,record.nickname,286,21):'本地档案',195,cardY+110,21,P.ink);
  const authRect={x:79,y:cardY+132,w:232,h:44};
  U.button(c,app,'wechat-profile',app.wechatProfileLoading?'正在获取…':app.wechatProfileReady?'继续微信授权':isWechat?'更新微信头像昵称':'使用微信头像昵称',authRect.x,authRect.y,authRect.w,authRect.h,()=>app.prepareWechatProfile(),{size:17,disabled:app.wechatProfileLoading||app.deleting,noHit:app.wechatProfileReady});
  if(feedbackMessage){
    const color=app.wechatProfileError?(app.wechatProfileNeutral?P.muted:'#873e31'):'#3b6b35';
    Feedback.centerLines(c,feedbackMessage,195,cardY+199+extra/2,304,color);
  }
  U.surface(c,24,y+235,342,219);
  [['sound','交互音效'],['music','环境音乐'],['haptic','触感震动'],['reduceMotion','减弱动态效果']].forEach(([key,label],i)=>{
    const yy=y+240+i*52,on=!!app.data.settings[key];
    if(i)U.box(c,41,yy,307,1,'#d5dfca',0);
    U.text(c,label,51,yy+25,16);U.box(c,287,yy+13,47,25,on?'#78aa71':'#b6c9c0',13);
    c.beginPath();c.arc(on?321:300,yy+25.5,9.5,0,7);c.fillStyle='#fffced';c.fill();
    app.hit('setting-'+key,31,yy,328,49,()=>{app.data.settings[key]=!on;app.audio.sync();app.save();});
  });
  U.surface(c,24,y+470,342,108,{gold:true});
  U.box(c,45,y+521,300,1,'#d5dfca',0);
  U.gardenBadge(c,app,2,143,y+495,16);U.text(c,'查看闯关榜',211,y+495,15,P.ink,'center');
  app.hit('profile-rank',81,y+474,228,42,()=>app.showLeaderboard());
  const canDelete=Boolean(app.profile&&!deleteMessage);
  const privacyX=canDelete?112:195;
  U.text(c,'隐私说明',privacyX,y+552,15,P.ink,'center');app.hit('privacy-info',privacyX-56,y+530,112,44,()=>openModal(app,{type:'privacy-info'}));
  if(canDelete){U.text(c,app.deleting?'正在删除…':'删除记录',278,y+552,15,P.ink,'center');if(!app.deleting)app.hit('delete-account',218,y+530,120,44,()=>openModal(app,{type:'delete'}));}
  app.clip=null;c.restore();if(authRect.y>=top&&authRect.y+authRect.h<=bottom)nativeProfileButton(app,authRect);else if(app.profileNativeControl){app.profileNativeControl.destroy();app.profileNativeControl=null;}
}
function photosModal(app,c,m){
  const top=app.top+64,bottom=app.h-app.bottom-61,ids=m.photoIds,cols=Math.ceil(ids.length/2),w=Math.min(133,330/cols-9),h=Math.min(w*1.5,(bottom-top-22)/2),left=(390-(w+9)*cols+9)/2,y=top+(bottom-top-2*h-16)/2;
  U.title(c,'原图对照',195,app.top+26,24);
  ids.forEach((id,i)=>{
    const xx=left+i%cols*(w+9),yy=y+Math.floor(i/cols)*(h+16);
    U.frame(c,app.assets.get(id),xx,yy,w,h);
    if(app.game.visual.completed.includes(i)){U.box(c,xx,yy,w,h,'rgba(31,42,33,.56)',9);U.text(c,'✓ 已拼好',xx+w/2,yy+h*.52,14,'#fffdf3','center',700);}
  });
  const closeY=app.h-app.bottom-48;
  U.surface(c,125,closeY,140,38,{gold:true});
  U.text(c,'返回拼图',195,closeY+19,14,P.ink,'center',700);
  app.hit('photos-close',125,closeY-2,140,42,()=>app.modal=null);
}
function gardenIcon(c,id,x,y){
  c.save();c.translate(x,y);
  if(id==='breeze'){
    c.lineWidth=1.4;c.strokeStyle='#487158';
    c.beginPath();c.moveTo(1,9);c.lineTo(-12,-2);c.quadraticCurveTo(0,-17,12,-5);
    c.closePath();c.fillStyle='#8cbe83';c.fill();c.stroke();
    for(const xx of [-7,0,7]){c.beginPath();c.moveTo(1,9);c.lineTo(xx,-6);c.stroke();}
  }else if(id==='focus'){
    c.beginPath();c.moveTo(0,-12);c.bezierCurveTo(-2,-7,-10,-1,-9,4);
    c.bezierCurveTo(-8,15,8,14,9,4);c.bezierCurveTo(10,-1,2,-9,0,-12);
    c.fillStyle='#7dbdd2';c.fill();c.lineWidth=1.3;c.strokeStyle='#448090';c.stroke();
    c.beginPath();c.arc(-3,2,2,0,Math.PI*2);c.fillStyle='#f4fffe';c.fill();
  }else{
    for(let i=0;i<5;i++){
      c.rotate(Math.PI*2/5);c.beginPath();c.ellipse(0,-5,3.7,6,0,0,Math.PI*2);
      c.fillStyle='#e9979e';c.fill();c.lineWidth=.8;c.strokeStyle='#a86170';c.stroke();
    }
    c.beginPath();c.arc(0,0,3,0,Math.PI*2);c.fillStyle='#ffdc85';c.fill();
  }
  c.restore();
}
function gardenTools(app,c){
  const g=app.game,stock=Journal.tools(app.data),y=app.top+(app.h-app.top-app.bottom-358)/2;
  U.box(c,24,y+3,342,358,'#93b19d',19);U.box(c,24,y,342,358,'#fffdf0',19,'#abc7a9');
  U.title(c,'花园工具',195,y+31,24,P.ink);
  U.text(c,'库存来自游玩奖励，单局用量有限',195,y+59,13,P.muted,'center');
  Garden.items.forEach((item,i)=>{
    const yy=y+80+i*68,reason=Garden.available(g,item,stock)||(item.id==='snap'&&app.modal.snapUnavailable?'暂无可用步':'');
    const uses=(g.toolHistory||[]).filter(h=>h.id===item.id).length;
    c.save();if(reason)c.globalAlpha*=.58;
    U.box(c,38,yy,314,60,'#f8fcf3',13,'#d2e0cc');
    c.beginPath();c.arc(60,yy+30,17,0,Math.PI*2);c.fillStyle=item.col;c.fill();
    gardenIcon(c,item.id,60,yy+30);
    U.text(c,item.name,84,yy+20,16,P.ink,'left',700);
    U.text(c,'库存 '+stock[item.id],342,yy+20,13,P.ink,'right',700);
    const rightText=reason||'本局剩 '+(item.limit-uses)+' 次';
    c.font='600 13px -apple-system,"PingFang SC","Microsoft YaHei",sans-serif';
    const rightW=c.measureText(rightText).width;
    U.text(c,U.ellipsis(c,item.detail,Math.max(120,248-rightW),13,600),84,yy+42,13,P.muted,'left',600);
    U.text(c,rightText,342,yy+42,13,reason?P.brown:P.muted,'right',600);
    c.restore();
    if(!reason)app.hit('use-'+item.id,38,yy,314,60,()=>app.useGardenTool(item.id));
  });
  U.button(c,app,'garden-tools-close','继续拼图',100,y+294,190,44,()=>app.modal=null,{size:17});
}
function modal(app,c){
  const m=app.modal;if(!m)return;const underlay=app.feedbackRegion;app.feedbackRegion=null;app.hits=[];app.maxScroll=0;
  const quiet=!!app.data?.settings?.reduceMotion;
  const enter=quiet||m.at===undefined?1:U.clamp((app.now-m.at)/.18);
  const backdropAlpha=U.easeOut(enter);
  c.save();c.globalAlpha*=backdropAlpha;
  c.fillStyle=m.type==='photos'?'#f4fbf0':'rgba(52,82,74,.40)';c.fillRect(0,0,390,app.h);
  c.restore();
  const scale=enter<1?.92+.08*U.backOut(enter,1.25):1;
  c.save();
  if(enter<1){c.globalAlpha*=backdropAlpha;c.translate(195,app.h/2);c.scale(scale,scale);c.translate(-195,-app.h/2);}
  if(m.type==='mechanic-tutorial'){Tutorial.draw(app,c,m);c.restore();return;}
  if(m.type==='photos'){photosModal(app,c,m);c.restore();return;}
  if(m.type==='garden-tools'){gardenTools(app,c);c.restore();return;}
  const height=m.type==='privacy-info'?397:m.type==='privacy'?371:m.type==='pause'?332:314;
  const y=app.top+(app.h-app.top-app.bottom-height)/2;
  if(underlay)app.feedbackRegion={...underlay,h:Math.min(underlay.h,Math.max(0,y-underlay.y-7))};
  else if(app.scene==='game')app.feedbackRegion={x:0,y:app.top+48,w:390,h:Math.max(0,y-app.top-55)};
  U.surface(c,24,y,342,height,{gold:true});let title='',body='';
  if(m.type==='privacy'){title='开启云成绩';body='我们使用微信身份标识保存关卡记录和成绩。排行榜展示昵称、头像和最高通关关数。微信头像昵称仅在你主动授权后获取。';}
  if(m.type==='privacy-info'){title='隐私';body='云端以微信身份标识保存成绩和挑战记录，局面只保存在本机。你授权的微信头像昵称用于个人资料与排行榜；可在“我的”删除云端资料及成绩。';}
  if(m.type==='pause'){title='暂停';body=app.storageFailed?'进度未保存。请检查本机存储空间或权限。':'局面已保存，可以随时继续。';}
  if(m.type==='delete'){title=app.deleteState==='unknown'?'重试删除记录？':'删除记录？';body=app.deleteState==='unknown'?'上次未收到云端的删除回执。本机记录仍保留，确认后将重试删除。':'删除你的云端档案、成绩与榜单记录，并清理本机进度。此操作无法撤销。';}
  U.title(c,title,195,y+39,25,P.brown);
  if(m.type==='pause')Feedback.centerLines(c,body,195,y+74,299,app.storageFailed?'#873e31':P.ink);
  else U.wrap(c,body,46,y+85,298,15,P.ink,23);
  if(m.type==='privacy'||m.type==='privacy-info'){
    const linkY=y+(m.type==='privacy'?193:253);
    U.text(c,m.privacyOpening?'正在打开…':m.privacyError?'重试打开隐私指引':'查看隐私保护指引',195,linkY,16,'#416349','center',700);
    if(!m.privacyOpening)app.hit('privacy-contract',43,linkY-16,304,32,()=>app.openPrivacy());
    if(m.privacyError)Feedback.centerLines(c,m.privacyError,195,linkY+39,306,'#873e31');
    if(m.type==='privacy'){U.button(c,app,'privacy-agree','同意并开启',55,y+264,280,52,()=>{app.modal=null;m.resolve(true);},{size:21});U.text(c,'先本地游玩',195,y+343,16,'#8c6b40','center');app.hit('privacy-decline',56,y+325,278,35,()=>{app.modal=null;m.resolve(false);});}
    else U.button(c,app,'privacy-close','关闭',55,y+329,280,51,()=>app.modal=null,{size:22});
  }else if(m.type==='pause'){
    if(Tutorial.mechanics(app.game.level).length){
      U.surface(c,98,y+93,194,41);U.text(c,'重看本关玩法',195,y+114,16,P.ink,'center');
      app.hit('review-tutorial',98,y+93,194,41,()=>Tutorial.review(app));
    }
    U.button(c,app,'resume-game','继续',56,y+154,278,52,()=>app.modal=null,{size:24});
    [['restart-game','replay','重玩',96,()=>app.restartLevel()],['pause-hint','hint','提示',195,()=>{app.modal=null;app.hint();}],['exit-game','home','首页',294,()=>{app.saveRun();app.navigate('home');}]].forEach(([id,icon,label,cx,fn])=>{
      const shift=app.pressed===id?2:0;
      U.atlas(c,app,icon,cx-22,y+240+shift,44);
      U.text(c,label,cx,y+298+shift,13,P.muted,'center',600);
      app.hit(id,cx-34,y+236,68,74,fn);
    });
  }
  else if(m.type==='delete'){U.button(c,app,'delete-cancel','保留',56,y+179,278,52,()=>app.modal=null,{size:24});U.text(c,app.deleting?'正在删除…':'确认删除',195,y+276,13,'#a05f38','center');if(!app.deleting)app.hit('delete-confirm',56,y+253,278,42,()=>app.deleteAccount());}
  c.restore();
}
function draw(app,c){
  app.feedbackRegion=null;app.feedbackInline=null;
  background(app,c);app.maxScroll=0;nativeProfileButton(app,null);
  if(app.scene==='loading'){U.contain(c,app.assets.get('brand-logo'),48,app.h*.27,294,106);U.box(c,72,app.h*.52,246,12,'rgba(8,67,102,.5)',7);U.box(c,75,app.h*.52+3,Math.max(6,240*app.loading.progress),6,'#ffe2a3',4);}
  else if(app.scene==='error'){U.title(c,'加载失败',195,app.h*.36,29);U.wrap(c,app.error||'请检查网络后重试',47,app.h*.36+54,296,13,P.ink);U.button(c,app,'load-retry','重试',72,app.h*.57,246,64,()=>app.loadRetry?app.loadRetry():app.boot());}
  else if(app.scene==='home')home(app,c);else if(app.scene==='level-intro')intro(app,c);else if(app.scene==='game')game(app,c);else if(app.scene==='result')Result.draw(app,c);else if(app.scene==='leaderboard')ranks(app,c);else if(app.scene==='profile')profile(app,c);
  modal(app,c);
  if(!app.data.settings.reduceMotion&&Number.isFinite(app.sceneAt)&&!(app.scene==='result'&&app.resultTransfer)){
    const remaining=1-(app.now-app.sceneAt)/.18;
    if(remaining>0){c.fillStyle='rgba(248,254,228,'+Math.min(.42,remaining*.42)+')';c.fillRect(0,0,390,app.h);}
  }
}
module.exports={draw};
