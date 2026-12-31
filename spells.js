/* 技能演出使用独立的透明画布。每格 100 个绘图单位，完全由回放中的施法事件驱动。 */
globalThis.MistSpells = (() => {
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const {PI,sin,cos}=Math, tau=2*PI, white='#fff1cc', gold='#e6b664', leaf='#93c97c', blue='#97d2ef', fire='#f27935', violet='#bc91ec';
  const clamp=n=>Math.min(1, Math.max(0,n));
  const mix=(a,b,t)=>a+(b-a)*t;
  const lerp=(a,b,t)=>[mix(a[0],b[0],t),mix(a[1],b[1],t)];
  const offset=([x,y],dx,dy)=>[x+dx,y+dy];
  const polar=(p,r,a,h=1)=>offset(p,cos(a)*r,sin(a)*r*h);
  const point=([x,y])=>[x*100+50,y*100+46];
  const duration={aim:610, blink:510, regen:1120, column:950, zone:1080, dodge:740, burst:440, aid:580, spring:480};
  const tints={rally:'#ffd870', freeze:blue, combo:fire, rescue:leaf, blink:violet, regen:leaf, dodge:'#ff5265', root:leaf,
    expose:'#dc8dff', stomp:'#d8a3ff', invigorate:'#95ff9b', mortal:'#ff5836', aim:blue, zone:leaf, pull:violet,
    save:'#baff97', silence:'#ffc75c', shatter:'#ffa853', charge:blue, push:'#5effda', column:'#49ede3'};

  // 一次生成轻烟的透明笔刷，旋转和缩放时始终沿用相同的噪点。
  function smokeBrush() {
    const canvas=document.createElement('canvas');
    canvas.width=canvas.height=96;
    const c=canvas.getContext('2d');
    for(let i=0;i<134;i++){
      const [x,y]=polar([48,48],32*(i/134)**.63,2.4*i);
      const r=6+9*sin(i*7.3)**2, g=c.createRadialGradient(x,y,0,x,y,r);
      g.addColorStop(0,'#efe2c339');g.addColorStop(1,'#957f6500');
      c.fillStyle=g;c.fillRect(x-r,y-r,2*r,2*r);
    }
    return canvas;
  }
  let smoke;
  function draw(ctx,event,p,demo) {
    const unit=MistData.units[event.type], effect=event.visual||unit.effect;
    const color=tints[effect]||MistData.traits[unit.faction].color;
    const center=[200,200], a=demo?center:point(event.origin), b=demo?center:point(event.focus);
    const recipients=demo?[center]:event.targets.map(point);
    const target=recipients[0]||b;
    const t=1-(1-p)**3, wave=sin(PI*p);
    const fade=clamp((1-p)*3.1)*clamp(p*14)*(demo ? 1 : .84);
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
      g.addColorStop(0,c);g.addColorStop(.34,c+'82');g.addColorStop(1,c+'00');
      ctx.globalAlpha=fade*opacity;ctx.fillStyle=g;ctx.fillRect(x-r,y-r,r*2,r*2);
    }
    function ring(at,r,h=.55,c=color,width=2.5,opacity=1,angle=0,length=tau) {
      ctx.beginPath();ctx.ellipse(...at,r,r*h,0,angle,angle+length);
      ctx.lineWidth=width*1.73;ctx.strokeStyle=c;ctx.globalAlpha=fade*opacity*.11;ctx.stroke();
      ctx.lineWidth=width*.35;ctx.globalAlpha=fade*opacity*.81;ctx.stroke();
    }
    function spark(at,r,c=white,n=4) {
      const shape=Array.from({length:2*n},(_,i)=>polar(at,i%2?r*.15:i%4?r:r*.7,i*PI/n));
      glow(at,r*1.8,c,.31);path(shape,c,0,.93,true);
    }
    // 每一粒尘埃的初速度由序号决定，回放时不会逐帧随机闪烁。
    function spray(at,count,r,up=0,c=color) {
      const countOnScreen=demo?count*3:count;
      for(let i=0;i<countOnScreen;i++){
        const angle=2.39996*i+.78, speed=.45+.53*sin(i*13.31)**2;
        const time=clamp(p*1.25-.26*(i%7)/6);
        if(time<=0||time>=1)continue;
        const f=sin(PI*time),d=r*speed*(1-(1-time)**3);
        const pos=offset(polar(at,d,angle,.88),0,-up*time*speed-15*f+time*time*21);
        const radius=(i%3 ? .68 : 1.34)*f;
        const tail=offset(polar(pos,1+r*.11*(1-time)**3,angle+PI),0,(up+18-61*time)*.055);
        if(i%3===0)glow(pos,7*radius,c,.56);
        path([tail,pos],i%3?c:white,radius*1.35,f);
        if(!(i%11))spark(pos,4.6*f);
      }
    }
    // 以曲线切线的法向量展开纤细的光带，笔触沿两端逐渐收尖。
    function ribbon(points,w,c,opacity=1) {
      const edge=points.map(([x,y],i)=>{
        const l=points[i-1]||points[i],r=points[i+1]||points[i];
        const dx=r[0]-l[0],dy=r[1]-l[1];
        const k=sin(i*PI/(points.length-1))*w/(Math.hypot(dx,dy)||1);
        return [x-dy*k,y+dx*k];
      });
      path([...points,...edge.reverse()],c,0,opacity,true);
    }
    function beam(from,to,c=color,jag=0) {
      const dist=Math.hypot(to[0]-from[0],to[1]-from[1]);
      if(dist<2)return;
      const angle=Math.atan2(to[1]-from[1],to[0]-from[0])+PI/2;
      const lightning=effect==='blink';
      const steps=lightning?15:24;
      const points=Array.from({length:steps+1},(_,i)=>{
        const q=i/steps;
        const drift=lightning?jag*sin(i*48+Math.floor(p*11)*42)*sin(q*PI):
          (3*sin(8*q-p*7)+Math.min(22,dist*.098))*sin(q*PI);
        return polar(lerp(from,to,q),drift,angle);
      });
      ribbon(points,-11,c,.13);ribbon(points,6,c,.32);
      path(points,c,3,.46);path(points,white,lightning?1.08:.69,.9);
      if(lightning)for(let i=4;i<steps;i+=5){
        const tip=polar(points[i],jag*2,angle+i);
        path([points[i],offset(lerp(points[i],tip,.61),3,-4),tip],c,.8,.89);
      }
      for(let i=0;i<steps;i+=5)glow(points[i],14,c,.34);
      const head=points[Math.floor(steps*t)];
      glow(head,19,c,.78);spark(head,6);
    }
    function arc(at,r,angle,c=color) {
      const line=Array.from({length:31},(_,i)=>polar(at,r*(.87+i*.006),angle+i*.085,.81));
      ribbon(line,18,c,.18);ribbon(line,7,c,.59);ribbon(line,1.7,white,.97);
      const tip=line[28];glow(tip,14,c,.64);
      for(let i=0;i<13;i++){
        const v=angle+i*.189;
        const q=polar(at,r+6*sin(i*118),v,.81);
        path([q,polar(q,2+i*.43,v+1.52)],i%3?c:white,.72,.7);
      }
    }
    function blessing(at,r) {
      glow(at,r*2.5,leaf,.54);
      for(let i=0;i<4;i++){
        const k=i*PI/2;
        const tip=polar(at,r,k);
        path([at,polar(at,r*.57,k-.29),tip,polar(at,r*.57,k+.29)],i%2?gold:white,0,.85,true);
      }
      spark(at,r*.65);
    }
    function slash(side,q) {
      if(q<=0 || q>=1)return;
      const tip=clamp(q*2.4),tail=clamp((q-.19)*1.33);
      const curve=Array.from({length:27},(_,i)=>{
        const k=mix(tail,tip,i/26);
        return offset(b,side*(k*132-66),-68+128*k+17*sin(k*PI));
      });
      const flare=sin(PI*q);
      glow(curve[14],49,fire,.46*flare);
      ribbon(curve,side*flare*25,'#9e2717',.38);
      ribbon(curve,side*flare*10,fire,.75);
      ribbon(curve,side*flare*3,white,1);
      for(let i=2;i<26;i+=3)glow(curve[i],11,fire,.49);
      spark(curve[26],9*flare);
    }
    function seal(at,r,h,rotation=0) {
      glow(at,r*1.16,color,.24);
      ring(at,r,h,gold,3);ring(at,r*.95,h,white,1.15);ring(at,r*.77,h,color,2);
      const n=demo?24:12;
      for(let i=0;i<n;i++) {
        const a=rotation+i*tau/n;
        const dot=(scale,k=0)=>polar(at,r*scale,a+k*tau/n,h);
        if(i%3===0) {
          path([dot(.68),dot(.89,-.31),dot(1.08),dot(.89,.31),dot(.68)],gold,.93);
          path([dot(.79),dot(.94)],white,1.14);
          glow(dot(.89),6,color,.57);
        }else{
          path([dot(.81,-.12),dot(.89,-.16),dot(.85,.18),dot(.93,.14)],white,.73,.87);
        }
      }
    }
    function ward(at) {
      const center=offset(at,0,14-10*p);
      const shield=[[0,-27],[22,-18],[20,5],[15,14],[0,26],[-15,14],[-20,5],[-22,-18],[0,-27]].map(([x,y])=>offset(center,x*t,y*t));
      glow(center,44,color,.42);
      path(shield,'#322316',0,.36,true);
      path(shield,gold,2.1);path(shield.map(v=>lerp(v,center,.13)),white,.71);
      for(const dir of [-1,1]){
        for(let i=0;i<5;i++){
          const u=offset(center,dir*(18-i*1.3),i*4-10);
          const tip=offset(u,dir*(32-i*3.4),-15+i*2);
          const edge=[u,offset(u,dir*14,1),tip,offset(u,dir*11,5),offset(u,0,4)];
          path(edge,gold,0,.54,true);path(edge.slice(0,3),white,.91,.92);
        }
      }
      blessing(center,13*t);
    }
    function reticle(at) {
      const r=57-29*t;
      ring(at,r,1,gold,2.1);
      for(let i=0;i<4;i++){
        const k=i*PI/2+.61*(1-t);
        ring(at,r+4,1,color,4,.82,k+.19,1.14);
        path([polar(at,r+8,k),polar(at,r,k-.123),polar(at,r-8,k),polar(at,r,k+.123)],gold,0,.93,true);
        spark(polar(at,r,k),4);
      }
    }
    function fissure(at,n,length,c=color) {
      for (let i=0;i<n;i++){
        const angle=i*tau/n+.14*sin(i*37);
        const pts=[at,...[.24,.42,.6,.77,1].map((r,k)=>polar(at,r*length*t,angle+.166*sin(i*31+k*5),.69))];
        ribbon(pts,6,'#261c1b',.86);ribbon(pts,2.5,c,.83);
        const end=polar(pts[2],length*.33*t,angle+.75,.69);
        path([pts[2],offset(lerp(pts[2],end,.42),2,-2),end],c,.85,.89);
        glow(pts[3],12,c,.44);
      }
    }
    function iceShard(at,h) {
      const lean=(at[0]-b[0])*.006;
      const up=offset(at,h*lean,-h);
      const l=offset(at,-h*.18,-h*.24),r=offset(at,h*.18,-h*.26),m=offset(at,h*lean*.34,-h*.39);
      glow(at,h*.63,blue,.61);
      path([at,l,up,r],'#1c4e70',0,.74,true);
      path([m,l,up],'#cdeffd',0,.83,true);
      path([m,r,up],'#579fcd',0,.65,true);
      path([m,at,r],blue,0,.76,true);
      path([l,up,m,r],white,.77,.97);path([m,l,at],blue,.71);
      spark(up,3);
    }
    function vines(at,r) {
      for(let side of [-1,1]) {
        const pts=Array.from({length:35},(_,i)=>{
          const q=i/34*t;
          return offset(at,side*r*(.76+.27*sin(11*q+side)),r*(.83-2.15*q));
        });
        path(pts,'#292015',4,.93);ribbon(pts,side*3,'#507640');path(pts,gold,.73,.82);
        for(let i=3;i<35;i+=3){
          const v=pts[i],a=-1.46+side*((i%2) ? .92 : -1.35);
          const len=t*(11+7*sin(i*53)**2);
          const tip=polar(v,len,a);
          const mid=polar(v,len*.48,a+.35);
          path([v,polar(v,len*.39,a-.57),tip,mid],'#335930',0,1,true);
          path([v,tip,mid],leaf,0,.91,true);
          path([v,tip],gold,.54,.92);
          if(i%4===0)spark(tip,4);
        }
      }
    }

    // 演示模式将技能聚焦到模型周围，实战按命中格和实际受益者绘制。
    if(demo){
      ctx.translate(200,200);ctx.scale(2,2);ctx.translate(-200,-200);
    }
    const base=offset(a,0,32);
    if(event.visual) {
      glow(target,38,effect==='burst'?fire:gold,.42*wave);
    } else if(['mage','healer','hex'].includes(unit.role)) {
      seal(offset(base,0,demo?29:0),(demo?68:42)*(.51+.49*t),.33,p*.53);
    } else {
      glow(base,51,color,.27);
      if(demo)spray(offset(base,0,24),8,59,21,gold);
    }
    const impact=['stomp','shatter','combo','mortal','expose','charge','taunt'].includes(effect);
    if(impact || (demo && ['root','zone','blink','freeze'].includes(effect))) {
      smoke??=smokeBrush();
      const center=demo?offset(base,0,33):offset(b,0,19);
      for(let i=0;i<7;i++){
        const [x,y]=polar(center,(13+44*t),i*2.4,.32);
        const w=(demo?36:24)*(1+p*1.9);
        ctx.save();ctx.translate(x,y-wave*(8+i*2.6));ctx.rotate(i*3+p*(i%2?1:-1));
        ctx.globalAlpha=fade*wave*(impact ? .35 : .135);
        ctx.drawImage(smoke,-w/2,-w/2,w,w);ctx.restore();
      }
    }
    function gear(at,r,angle,c) {
      const points=Array.from({length:41},(_,i)=>polar(at,r*(i%4<2?1:.79),angle+i*PI/20));
      path(points,'#3d2617',0,.43,true);
      path(points,c,1.7);
      ring(at,r*.57,1,white,2);
      for(let i=0;i<4;i++)path([at,polar(at,r*.57,angle+i*PI/2)],c,1.55);
      spark(at,r*.27);
    }
    switch(effect) {
      case 'disarm':
        for(const s of [-1,1]){
          const wrist=offset(b,s*26,9);
          const stem=Array.from({length:28},(_,i)=>polar(wrist,28-15*t,i*.39*s+3*t,.58));
          ribbon(stem,5,'#285a31');ribbon(stem,2,leaf);
          for(let i=2;i<26;i+=4){
            path([stem[i-1],offset(stem[i],s*7,-11*wave),stem[i+1]],gold,0,1,true);
          }
          spark(wrist,9*wave);
        }
        break;
      case 'reap': {
        const at=demo?polar(a,58,p*tau,.7):offset(lerp(a,target,clamp(p*2)),0,-34*sin(PI*clamp(p*2)));
        arc(at,28,p*tau*2);
        arc(at,28,PI+p*tau*2);
        if(p>.48){
          ring(target,62*(1-p),.6,color,4);
          spray(target,13,47,28,blue);
        }
        break;
      }
      case 'spring':
        gear(offset(target,0,-26*t),18,p*4,gold);
        spray(target,7,34,26,gold);break;
      case 'jam': case 'burst': {
        const explode=effect==='burst' || (demo && p>.62);
        const q=demo?clamp(p*1.65):clamp(p*2);
        const loc=demo?polar(a,55,p*6-2.3,.87):offset(lerp(a,target,q),0,-31*sin(q*PI));
        if(explode) {
          const v=demo?(p-.62)/.38:p;
          ring(target,52*v,1,fire,5);
          glow(target,57,fire,1-v);
          for(let i=0;i<8;i++)gear(polar(target,12+53*v,i*PI/4,.79),7-4*v,i+v*6,gold);
          spray(target,16,62,29,fire);
        } else {
          gear(loc,demo?21:15,p*5,gold);
          path([loc,polar(loc,11,p*20)],fire,2.6);
          spark(polar(loc,17,p*9),6,fire);
        }
        break;
      }
      case 'drone': case 'aid': {
        const bee=effect==='aid'?offset(lerp(a,target,t),0,-19-29*sin(PI*t)):polar(a,demo?66:32,p*tau,.65);
        for(const side of [-1,1]){
          const tip=offset(bee,side*18,-12+7*cos(p*97));
          path([bee,offset(tip,-side*9,-6),tip,offset(tip,0,7)],'#c5f9ee',0,.78,true);
        }
        gear(bee,10,p*7,gold);
        glow(bee,19,leaf,.78);
        if(demo||effect==='aid'){
          const spot=demo?offset(a,p<.5?-36:36,28):target;
          beam(bee,spot,leaf);
          blessing(spot,10+wave*5);
        }
        break;
      }
      case 'rally':
        seal(base,(demo?82:151)*t,.57,-p*.23);
        recipients.forEach(ward);break;
      case 'mark':
        reticle(b);spray(b,8,33);
        if(!demo) beam(a,b);
        break;
      case 'freeze':
        ring(b,t*(demo?80:145),.83,blue,3);
        for(let i=0;i<12;i++)iceShard(polar(b,(demo?69:103)*t,i*tau/12,.72),t*(12+wave*(19+i%3*8)));
        spray(b,18,demo?68:111,-14,white);break;
      case 'combo':
        for(let i=0;i<3;i++) if(p>i*.16) arc(a,44+i*8,p*5+i*2, i===1?'#ffda45':fire);
        spray(a,20,61,42);break;
      case 'rescue':
        if(!demo)beam(a,target,leaf,4);
        for(let i=0;i<2;i++)arc(target,45,p*5+i*PI);
        ward(target);break;
      case 'taunt':
        for(let i=0;i<3;i++) {
          const q=clamp((p-.13*i)*1.45);
          ring(a,(demo?86:217)*q,.84,color,4,1-q);
        }
        for(let i=0;i<6;i++){
          const angle=i*PI/3+p*.21;
          iceShard(polar(base,t*54,angle,.6),wave*(16+i%2*14));
        }
        spray(base,14,59,23,blue);break;
      case 'blink':
        if(!demo)beam(a,point(event.landing),violet,15);
        for(let i=0;i<3;i++) {
          const start=offset(target,43*i-43,-89);
          beam(start,offset(target,(i-1)*26,34),violet,8);
        }
        spray(target,11,51);break;
      case 'regen':
      case 'save':
      case 'invigorate':
        for(const at of recipients){
          if(!demo && effect==='invigorate')beam(a,at,'#ffc14a');
          if(effect==='save')ward(at);
          for(let i=0;i<3;i++){
            const angle=p*3+i*tau/3;
            const pos=polar(offset(at,0,34-p*73),demo?53:36,angle,.5);
            const ray=offset(pos,0,-55);
            const light=ctx.createLinearGradient(...ray,...pos);
            light.addColorStop(0,leaf+'00');light.addColorStop(1,gold+'a0');
            path([offset(pos,-6,0),ray,offset(pos,6,0)],light,0,.68,true);
            blessing(pos,6+wave*5);
            if(effect==='regen')ring(offset(at,0,39-p*61+i*14),39,.41,leaf,2,.89,angle,2.2);
          }
          spray(offset(at,0,25),14,45,74,effect==='invigorate'?gold:leaf);
        }
        break;
      case 'dodge':
        for(let i=0;i<3;i++)arc(a,45+i*7,p*7+i*2,i===1?blue:color);
        spray(a,11,58,12,blue);
        break;
      case 'root':
        if(!demo)beam(a,b,leaf);
        vines(b,38);ring(offset(b,0,33),51);break;
      case 'expose': {
        const fall=clamp(p*2.5);
        const star=offset(b,(1-fall)*75,-(1-fall)*(demo?79:169));
        glow(star,45); spark(star,24,white);
        for(let i=0;i<5;i++){
          const k=i*1.2566+p*1.7;
          const pos=polar(b,(demo?71:88)*(1-p*.66),k,.77);
          path([pos,polar(pos,(demo?27:44)*wave,k+1.4)],violet,.94,.84);
          spark(pos,i%2?6:9,white);
        }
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
          const top=offset(chip,2,-9),left=offset(chip,-7,4),right=offset(chip,6,2);
          path([left,top,right],'#3e3436',0,.91,true);
          path([chip,top,right],color,0,.69,true);
          path([left,top,right],gold,.72,.87);
        }
        spray(at,14,radius,18);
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
        for(let i=0;i<9;i++)spark(lerp(destination,source,(p+i/9)%1),i%3?3:7);
        ring(destination,46-29*p,1);break;
      }
      case 'counter':
        ward(a);
        for(let i=0;i<8;i++) {
          const v=i*PI/4;
          const tip=polar(a,49+wave*19,v);
          path([polar(a,39,v-.11),tip,polar(a,39,v+.11)],color,0,.68,true);
          path([polar(a,39,v),tip,polar(a,39,v+.11)],gold,0,.86,true);
          spark(tip,4);
        }
        break;
      case 'silence':
        seal(b,56,1,-p*.4);
        for(let i=0;i<6;i++) {
          const ang=i*PI/3-p;
          path([polar(b,43,ang),polar(b,43,ang+2*PI/3)],gold,1.1);
        }
        path([offset(b,-23,23),offset(b,23,-23)],white,1.6);break;
      case 'charge':
        for(const at of recipients){
          if(!demo)beam(a,at);
          for(let i=0;i<3;i++){
            const v=offset(at,0,38-i*18-t*44);
            ribbon([offset(v,-28,15),v,offset(v,28,15)],5,i===1?white:color,.82);
            spark(v,6);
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
          ribbon(stream,18,color,.22);ribbon(stream,-7,blue,.28);
          path(stream,j===0?white:color,1.1,.88);
          for(let i=3;i<64;i+=5) {
            const q=offset(stream[i],sin(i*37+p*6)*10,0);
            ring(q,1.12+(i%4),.9,white,1.49,.76,-1.8,4.6);
          }
        }
        for(let i=0;i<22;i++)spark([b[0]+38*cos(i*7),mix(top,bottom,(i*.618+p)%1)],i%2?2:5);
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
        const fx=active[i], {event,ms}=fx;
        // 图鉴至少展示数个阶段，实战严格跟随回放时钟。
        if(demo)fx.start+=Math.max(0,now-fx.last-ms*.105);
        fx.last=now;
        const progress=clamp((now-fx.start)/ms);
        if(progress===1)active.splice(i,1);
        else draw(ctx,event,reduced.matches ? 0.54 : progress,demo);
      }
      if(!active.length)return stop();
      request=requestAnimationFrame(paint);
    }
    function play(event,speed) {
      const effect=event.visual||MistData.units[event.type].effect;
      const ms=(duration[effect]||785)*(demo?1.85:1/Math.sqrt(speed));
      const start=performance.now();
      active.push({event,start,last:start,ms});
      canvas.hidden=false;
      if(!request)request=requestAnimationFrame(paint);
    }
    return {play,stop};
  }
  const battle=animation(document.getElementById('battle-spells'),false);
  let showcase;
  function frame(snapshot,speed) {
    if (reduced.matches) return;
    for(const event of snapshot.events) if(event.kind==='skill'||event.visual) battle.play(event,speed);
  }
  function closeDemo() { showcase?.stop(); showcase=null; }
  function demo(canvas,type) {
    closeDemo();
    showcase=animation(canvas,true);
    showcase.play({type},1);
  }
  return {frame,stop:battle.stop,demo,closeDemo};
})();
