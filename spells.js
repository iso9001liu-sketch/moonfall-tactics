/* 技能演出使用独立的透明画布。每格 100 个绘图单位，完全由回放中的施法事件驱动。 */
globalThis.MistSpells = (() => {
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const {PI,sin,cos}=Math, tau=2*PI, white='#fff9df', leaf='#9cf36e', blue='#69ebff', fire='#ff8231', violet='#d49cff';
  const clamp=n=>Math.min(1, Math.max(0,n));
  const mix=(a,b,t)=>a+(b-a)*t;
  const lerp=(a,b,t)=>[mix(a[0],b[0],t),mix(a[1],b[1],t)];
  const offset=([x,y],dx,dy)=>[x+dx,y+dy];
  const polar=(p,r,a,h=1)=>offset(p,cos(a)*r,sin(a)*r*h);
  const point=([x,y])=>[x*100+50,y*100+46];
  const duration={aim:610, blink:510, regen:1120, column:950, zone:1080, dodge:740};
  const tints={rally:'#ffd870', freeze:blue, combo:fire, rescue:leaf, blink:violet, regen:leaf, dodge:'#ff5265', root:leaf,
    expose:'#dc8dff', stomp:'#d8a3ff', invigorate:'#95ff9b', mortal:'#ff5836', aim:blue, zone:leaf, pull:violet,
    save:'#baff97', silence:'#ffc75c', shatter:'#ffa853', charge:blue, push:'#5effda', column:'#49ede3'};

  function draw(ctx,event,p,demo) {
    const unit=MistData.units[event.type], effect=unit.effect;
    const color=tints[effect]||MistData.traits[unit.faction].color;
    const center=[200,200], a=demo?center:point(event.origin), b=demo?center:point(event.focus);
    const recipients=demo?[center]:event.targets.map(point);
    const target=recipients[0]||b;
    const t=1-(1-p)**3, wave=sin(PI*p);
    const fade=clamp((1-p)*3.1)*(demo ? 1 : .86);
    ctx.save();
    ctx.lineJoin='round'; ctx.lineCap='round';
    function path(points,c=color,w=3,opacity=1,fill=false) {
      ctx.beginPath();ctx.moveTo(...points[0]);
      for (let i=1;i<points.length;i++)ctx.lineTo(...points[i]);
      ctx.globalAlpha=fade*opacity;
      if(fill) { ctx.fillStyle=c;ctx.fill(); }
      else { ctx.strokeStyle=c;ctx.lineWidth=w;ctx.stroke(); }
    }
    function glow(at,r,c=color,opacity=.64) {
      const [x,y]=at;
      const g=ctx.createRadialGradient(x,y,0,x,y,r);
      g.addColorStop(0,white);g.addColorStop(.19,c);g.addColorStop(1,c+'00');
      ctx.globalAlpha=fade*opacity;ctx.fillStyle=g;ctx.fillRect(x-r,y-r,r*2,r*2);
    }
    function ring(at,r,h=.55,c=color,width=2.5,opacity=1,angle=0,length=tau) {
      ctx.beginPath();ctx.ellipse(...at,r,r*h,0,angle,angle+length);
      ctx.lineWidth=width;ctx.strokeStyle=c;ctx.globalAlpha=fade*opacity;ctx.stroke();
    }
    function spark(at,r,c=white,n=4) {
      const shape=Array.from({length:2*n},(_,i)=>polar(at,i%2?r*.26:r,i*PI/n));
      path(shape,c,0,1,true);
    }
    function spray(at,count,r,up=0,c=color) {
      for(let i=0;i<count;i++){
        const angle=2.4*i+.78, d=r*(.2+t*(.54+i%4*.12));
        const pos=offset(polar(at,d,angle,.77),0,-up*p*(.72+.25*sin(i)));
        path([pos,polar(pos,4+wave*6,angle)],i%3?c:white,2+1.3*wave);
        if(!(i%4)) spark(pos,3+5*wave);
      }
    }
    function beam(from,to,c=color,jag=0) {
      const points=[from];
      for(let i=1;i<10;i++)points.push(offset(lerp(from,to,i/10),jag*sin(117*i+p*20),jag*cos(43*i+p*21)));
      points.push(to);
      path(points,c,14,.24);path(points,c,6,.92);path(points,white,1.9);
      glow(lerp(from,to,t),21,c);
    }
    function arc(at,r,angle,c=color) {
      const shape=Array.from({length:15},(_,i)=>polar(at,r,angle+i*.147,.84));
      const inner=shape.map((v,i)=>lerp(v,at,.22*sin(i*PI/14)));
      path([...shape,...inner.reverse()],c,0,1,true);path(shape,white,1.8);
    }
    function cross(at,r) {
      glow(at,r*2.6,'#5affad',.48);
      path([offset(at,-r,0),offset(at,r,0)],'#aeffb6',r*.58);
      path([offset(at,0,-r),offset(at,0,r)],'#aeffb6',r*.58);
    }
    function slash(side,q) {
      if(q<=0 || q>=1)return;
      const tip=clamp(q*2.6),tail=clamp((q-.24)*1.4);
      const curve=Array.from({length:22},(_,i)=>{
        const k=mix(tail,tip,i/21);
        return offset(b,side*(k*124-62),-68+128*k+17*sin(k*PI));
      });
      const flare=sin(PI*q);
      const inner=curve.map(([x,y],i)=>[x,y+flare*16*sin(i*PI/21)]);
      glow(curve[12],51,'#ff6a14',.47*flare);
      path([...curve,...inner.reverse()],'#ff591a',0,.8,true);
      path(curve,'#ffca42',6*flare);
      path(curve,white,2.8*flare);
      spark(curve[21],11*flare);
    }
    function ward(at) {
      const shield=[[0,-28],[24,-18],[21,8],[0,28],[-21,8],[-24,-18],[0,-28]].map(([x,y])=>offset(at,x*t,y*t-20*p));
      path(shield,color,0,.28,true);path(shield,white,2.5);spark(offset(at,0,-20*p),14,color);
      ring(at,39+t*10,1,color,3,.86);
    }
    function reticle(at) {
      const r=56-32*t;
      ring(at,r,1,color,3);
      for(let i=0;i<4;i++){
        const ang=i*PI/2+.5*(1-t);
        path([polar(at,r-9,ang),polar(at,r+10,ang)],white,2.6);
      }
    }
    function fissure(at,n,length,c=color) {
      for (let i=0;i<n;i++){
        const angle=i*tau/n;
        const pts=[at,...[.34,.52,.68,1].map((r,k)=>polar(at,r*length*t,angle+(k%2 ? 0.1 : -.16),.69))];
        path(pts,'#2a1827',8,.8);path(pts,c,3.6);
      }
    }
    function iceShard(at,h) {
      const up=offset(at,-.11*h,-h);
      const left=offset(at,-h*.21,-h*.24),right=offset(at,h*.21,-h*.24);
      path([at,left,up,right],blue,0,.72,true);path([left,up,at],white,0,.68,true);
      path([at,left,up,right,at],white,1.45);
    }
    function vines(at,r) {
      for(let side of [-1,1]) {
        const pts=Array.from({length:24},(_,i)=>{
          const q=i/23;
          return offset(at,side*r*(.76+.37*sin(9*q)),r*(.96-2.3*q*t));
        });
        path(pts,'#1d5f37',7);path(pts,leaf,2.5);
        for(let i=4;i<24;i+=6){
          const v=pts[i];path([v,offset(v,side*18,-13),offset(v,side*13,0)],leaf,0,1,true);
        }
      }
    }

    // 演示模式将技能聚焦到模型周围，实战按命中格和实际受益者绘制。
    if(demo){
      ctx.translate(200,200);ctx.scale(2,2);ctx.translate(-200,-200);
    }
    const base=offset(a,0,32);
    ring(base,23+t*31,.42,color,4,.72);
    ring(base,24+t*31,.42,white,1,.89);
    for(let i=0;i<6;i++) spark(polar(base,23+t*31,i*PI/3+p,.42),4+wave*2);
    switch(effect) {
      case 'rally':
        ring(base,(demo?82:151)*t,.79,color,5,1-p*.67);
        recipients.forEach(ward);break;
      case 'mark':
        reticle(b);spray(b,8,33);
        if(!demo) beam(a,b);
        break;
      case 'freeze':
        ring(b,t*(demo?80:145),.88,blue,5);
        for(let i=0;i<12;i++)iceShard(polar(b,(demo?67:103)*t,i*tau/12,.74),12+wave*(26+i%3*7));
        spray(b,18,demo?68:111,-14,white);break;
      case 'combo':
        for(let i=0;i<3;i++) if(p>i*.16) arc(a,44+i*8,p*5+i*2, i===1?'#ffda45':fire);
        spray(a,12,59,33);break;
      case 'rescue':
        if(!demo)beam(a,target,leaf,4);
        for(let i=0;i<2;i++)arc(target,45,p*5+i*PI);
        ward(target);break;
      case 'taunt':
        for(let i=0;i<3;i++) {
          const q=clamp((p-.13*i)*1.45);
          ring(a,(demo?86:217)*q,.84,color,4,1-q);
        }
        spark(offset(a,0,-39),15);break;
      case 'blink':
        if(!demo)beam(a,point(event.landing),violet,15);
        for(let i=0;i<3;i++) {
          const start=offset(target,35*i-35,-75);
          beam(start,offset(target,0,23),violet,9);
        }
        spray(target,11,51);break;
      case 'regen':
      case 'save':
      case 'invigorate':
        for(const at of recipients){
          if(!demo && effect==='invigorate')beam(a,at,'#ffc14a');
          if(effect==='save')ward(at);
          if(effect==='regen') for(let i=0;i<3;i++)ring(offset(at,0,37-60*p+i*13),37,.36,leaf,2,.82);
          for(let i=0;i<3;i++)cross(offset(at,(i-1)*29,29-i%2*25-p*56),7+wave*4);
          spray(at,9,36,47,leaf);
        }
        break;
      case 'dodge':
        for(let i=0;i<3;i++)arc(a,45+i*7,p*7+i*2,i===1?blue:color);
        break;
      case 'root':
        if(!demo)beam(a,b,leaf);
        vines(b,38);ring(offset(b,0,33),51);break;
      case 'expose': {
        const fall=clamp(p*2.5);
        const star=offset(b,(1-fall)*75,-(1-fall)*(demo?79:169));
        glow(star,45); spark(star,34,white);
        if (fall===1) { fissure(b,7,(demo?71:126)*(p-.39)*2);spray(b,16,demo?68:121); }
        break;
      }
      case 'stomp':
      case 'shatter': {
        const stomp=effect==='stomp', at=stomp?base:b;
        const radius=stomp&&!demo?143:69;
        ring(at,t*radius,.72);fissure(at,stomp?10:6,radius);
        for(let i=0;i<10;i++){
          const chip=offset(polar(at,t*radius*.78,i*2.4,.62),0,-wave*(18+i%3*13));
          path([offset(chip,-7,4),offset(chip,2,-9),offset(chip,7,3)],color,0,.9,true);
        }
        break;
      }
      case 'mortal':
        slash(1,p*1.42);slash(-1,(p-.26)*1.42);
        spray(b,17,54,35,fire);break;
      case 'aim':
        reticle(target);if(!demo)path([a,target],blue,1.9);
        if(p>.78)beam(demo?offset(target,-70,53):a,target);
        break;
      case 'zone':
        if(!demo) {
          for(let x=-1;x<=1;x++)for(let y=-1;y<=1;y++){
            const spot=offset(b,x*100,y*100+21);
            ring(spot,t*34,.54,leaf,2);spray(spot,5,21,29);
          }
        }
        vines(b,54);spray(b,12,51,40);break;
      case 'pull': {
        const destination=demo?offset(a,65,-46):b, source=demo?offset(a,-60,59):a;
        beam(destination,source,violet,6);
        for(let i=0;i<6;i++)spark(lerp(destination,source,(p+i/6)%1),9);
        ring(destination,46-29*p,1);break;
      }
      case 'counter':
        ward(a);
        for(let i=0;i<8;i++) {
          const v=i*PI/4;
          path([polar(a,39,v-.11),polar(a,49+wave*19,v),polar(a,39,v+.11)],color,0,1,true);
        }
        break;
      case 'silence':
        ring(b,47,1); ring(b,39,1,white,1.45);
        for(let i=0;i<6;i++) {
          const ang=i*PI/3-p;
          path([polar(b,43,ang),polar(b,43,ang+2*PI/3)],color,2.9);
        }
        path([offset(b,-23,23),offset(b,23,-23)],white,4);break;
      case 'charge':
        for(const at of recipients){
          if(!demo)beam(a,at);
          for(let i=0;i<3;i++){
            const v=offset(at,0,38-i*18-t*44);
            path([offset(v,-18,10),v,offset(v,18,10)],i===1?white:color,4);
          }
          glow(at,50,color,.39);
        }
        break;
      case 'push':
        beam(demo?offset(b,-75,38):a,b,color);
        for(let i=0;i<3;i++)arc(b,23+40*t+i*9,(demo?0:Math.atan2(b[1]-a[1],b[0]-a[0]))-1);
        spray(b,10,52);break;
      case 'column': {
        const top=demo?b[1]-93:0, bottom=demo?b[1]+94:800;
        for(let j=-1;j<=1;j++){
          const stream=Array.from({length:65},(_,i)=>[b[0]+j*23+sin(i*.32+p*10+j)*12,mix(top,bottom,i/64)]);
          path(stream,color,28,.19);path(stream,j===0?white:color,4,.88);
        }
        for(let i=0;i<22;i++)spark([b[0]+38*cos(i*7),mix(top,bottom,(i*.618+p)%1)],i%2?4:8);
        glow(b,58,color,.51);break;
      }
    }
    ctx.restore();
  }
  function animation(canvas,demo) {
    const ctx=canvas.getContext('2d');
    const active=[];
    let request;
    function stop() {
      cancelAnimationFrame(request);
      active.length=0;
      canvas.hidden=true;
      request=0;
    }
    function paint(now) {
      if(!canvas.isConnected || (!demo && reduced.matches)) return stop();
      const size=Math.min(1600, Math.round(canvas.clientWidth*Math.min(2,devicePixelRatio+0.5)));
      const scale=size/(demo?400:800);
      if(canvas.width!==size || canvas.height!==size)canvas.width=canvas.height=size;
      ctx.setTransform(scale,0,0,scale,0,0);
      ctx.clearRect(0,0,size/scale,size/scale);
      for(let i=active.length-1;i>=0;i--){
        const {event,start,ms}=active[i];
        const progress=clamp((now-start)/ms);
        if(progress===1)active.splice(i,1);
        else draw(ctx,event,reduced.matches ? 0.54 : progress,demo);
      }
      if(!active.length)return stop();
      request=requestAnimationFrame(paint);
    }
    function play(event,speed) {
      const effect=MistData.units[event.type].effect;
      const ms=(duration[effect]||785)*(demo?1.85:1/Math.sqrt(speed));
      active.push({event,start:performance.now(),ms});
      canvas.hidden=false;
      if(!request)request=requestAnimationFrame(paint);
    }
    return {play,stop};
  }
  const battle=animation(document.getElementById('battle-spells'),false);
  let showcase;
  function frame(snapshot,speed) {
    if (reduced.matches) return;
    for(const event of snapshot.events) if(event.kind==='skill') battle.play(event,speed);
  }
  function closeDemo() { showcase?.stop(); showcase=null; }
  function demo(canvas,type) {
    closeDemo();
    showcase=animation(canvas,true);
    showcase.play({type},1);
  }
  return {frame,stop:battle.stop,demo,closeDemo};
})();
