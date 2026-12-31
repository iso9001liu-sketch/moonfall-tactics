/* 一个场景一个 WebGL 上下文。每个角色仅提交一次绘制，关节在顶点着色器里运算。 */
globalThis.Mist3D = (() => {
  const vertex = `
    attribute vec3 pos, normal, color;
    attribute float material, joint;
    uniform vec4 scene;
    uniform mediump vec4 camera, pose;
    varying vec3 albedo, surface, local;
    varying float kind;
    mat2 spin(float a) {
      float s = sin(a), c = cos(a);
      return mat2(c,s,-s,c);
    }
    void main() {
      vec3 v=pos, n=normal;
      float side = mod(joint,2.)<.5 ? -1. : 1.;
      float walk=pose.x, swing=pose.y, breathe=pose.z, magic=pose.w;
      if (joint==1.) {
        mat2 r=spin(.035*breathe-.14*magic+.1*swing);
        v.yz=vec2(2.3,0.)+r*(v.yz-vec2(2.3,0.));
        n.yz=r*n.yz;
      } else if (joint==2. || joint==3.) {
        vec3 pivot=vec3(side*.63,1.95,0.);
        mat2 r=spin(side*.53*walk-.84*magic-(side>0. ? 0.93 : .38)*swing);
        mat2 tilt=spin(side*(.36*magic+.045*breathe-.29*swing));
        v-=pivot;
        v.yz=r*v.yz;
        v.xy=tilt*v.xy;
        v+=pivot;
        n.yz=r*n.yz;
        n.xy=tilt*n.xy;
      } else if (joint==4. || joint==5.) {
        mat2 r=spin(-side*.59*walk);
        v.yz=vec2(1.12,0.)+r*(v.yz-vec2(1.12,0.));
        n.yz=r*n.yz;
      } else if(joint==6.) {
        mat2 r=spin(.052*breathe+.24*abs(walk)+.21*magic);
        v.yz=vec2(2.22,-.32)+r*(v.yz-vec2(2.22,-.32));
        n.yz=r*n.yz;
      }
      if (joint<4. || joint==6.) {
        v.y+=.042*breathe+.09*abs(walk)+.066*magic;
        mat2 lean=spin(.115*swing+.058*abs(walk));
        v.yz=vec2(.97,0.)+lean*(v.yz-vec2(.97,0.));
        n.yz=lean*n.yz;
      }
      mat2 turn=spin(-camera.x+.29*swing), look=spin(camera.y);
      v.xz=turn*v.xz;
      n.xz=turn*n.xz;
      v.yz=look*v.yz;
      n.yz=look*n.yz;
      gl_Position=vec4(2.*(scene.xy+v.xy*scene.z)-1.,scene.w-.034*v.z,1.);
      surface=n;
      local=pos;
      albedo=color;
      kind=material;
    }`;
  const fragment = `
    precision mediump float;
    varying vec3 albedo, surface, local;
    varying float kind;
    uniform sampler2D grain;
    uniform mediump vec4 camera, pose;
    void main() {
      vec2 uv=local.xy+local.z*vec2(.48,-.39);
      vec3 grainA=texture2D(grain,uv*.62).rgb-.5;
      vec3 grainB=texture2D(grain,(local.yz+local.x*vec2(-.62,.31))*.27).rgb-.5;
      float metal=1.-step(.4,abs(kind-1.));
      float cloth=1.-step(.4,kind);
      float rock=step(4.5,kind);
      float weather=.66*grainA.r+.55*grainB.r;
      vec3 n=normalize(surface);
      if(n.z<0.) n=-n;
      n=normalize(n+vec3(grainA.g,grainB.g,0.)*(.066+metal*.17+rock*.34));
      float sun=max(0.,dot(n,normalize(vec3(-.55,.74,.46))));
      float sky=.5+.5*n.y;
      float edge=pow(max(0.,1.-n.z),2.)*smoothstep(-.36,.6,n.x+.7*n.y);
      float cavity=1.-.3*(1.-smoothstep(.01,.48,abs(local.y-2.18)))*(1.-smoothstep(.33,.88,length(local.xz)));
      cavity*=.62+.38*smoothstep(.02,.7,local.y);
      float textureValue=1.+(.53+rock*.62)*weather+.18*grainA.g+.29*grainA.b*cloth;
      vec3 light=mix(vec3(.31,.28,.38),vec3(.67,.76,.89),sky)+vec3(.81,.65,.44)*sun;
      float gloss=pow(max(0.,dot(n,normalize(vec3(-.48,.57,1.)))),30.);
      float band=smoothstep(.04,.21,n.y)-smoothstep(.21,.41,n.y);
      vec3 reflection=vec3(.9,.85,.76)*gloss+albedo*(band*.44-.18+sky*.09);
      vec3 ink=albedo*light+reflection*metal+gloss*.09*step(3.5,kind);
      ink*=textureValue*cavity;
      ink+=edge*vec3(.41,.57,.71)*(.63+metal*.59);
      if(abs(kind-2.)<.4) ink=albedo*(.92+sun*.32)+vec3(.08,.066,.04);
      if(abs(kind-3.)<.4) ink=mix(ink,albedo,.50);
      ink=mix(ink,vec3(1.,.92,.78),camera.z)+pose.w*(.08*albedo+.41*edge*vec3(1.,.74,.44));
      gl_FragColor=vec4(mix(ink,vec3(.37,.83,1.)*(.55+.55*sky),camera.w),1.);
    }
  `;
  // 共用一张无缝纹理，三个通道依次是斑驳色差、细颗粒和斜纹。远景由 mipmap 滤去细节。
  function fabric() {
    let seed=319;
    const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
    const tile=new Uint8Array(256*256*3);
    const layers=[8,16,32,64,128].map(size=>{
      const noise=Float32Array.from({length:size*size},random);
      const at=(x,y)=>noise[(y%size)*size+x%size];
      return (x,y)=>{
        const u=x*size/256,v=y*size/256,i=Math.floor(u),j=Math.floor(v);
        const row=k=>at(i,k)*(1-u+i)+at(i+1,k)*(u-i);
        return row(j)*(1-v+j)+row(j+1)*(v-j);
      };
    });
    for(let y=0,k=0;y<256;y++)for(let x=0;x<256;x++){
      tile[k++]=51*layers.reduce((v,sample)=>v+sample(x,y),0);
      tile[k++]=random()*255;
      tile[k++]=(x+y)%4<2?224:32;
    }
    return tile;
  }
  const tile=fabric();
  const tall = new Set(['warden','sentinel','dancer','frost','void','grove','thorn','cinder','oracle','tidesage','lancer','tidebow','stonehex','seer','tinker','saboteur','briar','reef']);
  function renderer(canvas) {
    const distant=canvas.id==='battle-models';
    const gl = canvas.getContext('webgl',{alpha:true, antialias:true, premultipliedAlpha:true});
    if (!gl) return null;
    const program = gl.createProgram();
    for (const [stage, source] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]]) {
      const shader = gl.createShader(stage);
      gl.shaderSource(shader,source);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader,gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(shader));
      gl.attachShader(program,shader);
      gl.deleteShader(shader);
    }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program,gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program));
    gl.useProgram(program);
    gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGB,256,256,0,gl.RGB,gl.UNSIGNED_BYTE,tile);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.enable(gl.DEPTH_TEST);
    const buffers = new Map();
    const attributes = [['pos',3,0],['normal',3,3],['color',3,6],['material',1,9],['joint',1,10]]
      .map(([name,size,offset]) => [gl.getAttribLocation(program,name),size,offset*4]);
    for (const [loc] of attributes) gl.enableVertexAttribArray(loc);
    const [scene,camera,pose] = ['scene','camera','pose'].map(name=>gl.getUniformLocation(program,name));
    function clear(size) {
      if (canvas.width !== size || canvas.height !== size) {
        canvas.width=canvas.height=size;
        gl.viewport(0,0,size,size);
      }
      gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
    }
    function draw(id, x=.5, y=.058, height=.925, yaw=.27, pitch=.16, anim={}) {
      if(!buffers.has(id)) {
        const data=MistFigures.build(id,distant);
        const buffer=gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
        gl.bufferData(gl.ARRAY_BUFFER,data,gl.STATIC_DRAW);
        buffers.set(id,{buffer,count:data.length/11});
      }
      const {buffer,count}=buffers.get(id);
      gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
      for (const [loc,size,offset] of attributes) gl.vertexAttribPointer(loc,size,gl.FLOAT,false,44,offset);
      gl.uniform4f(scene,x,y,height/(id==='lancer'?4.23:tall.has(id)?3.98:3.76),.65-1.3*(1-y));
      gl.uniform4f(camera,yaw,pitch,anim.flash||0,anim.ice||0);
      gl.uniform4f(pose,anim.walk||0,anim.swing||0,anim.idle||0,anim.cast||0);
      gl.drawArrays(gl.TRIANGLES,0,count);
    }
    return {draw,clear};
  }
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const scenes = new WeakMap();
  function getScene(canvas) {
    if (!scenes.has(canvas)) {
      let painter = null;
      try { painter = renderer(canvas); } catch (err) { console.warn('3D 预览不可用', err); }
      scenes.set(canvas, painter);
      canvas.addEventListener('webglcontextlost', e => {
        e.preventDefault();
        scenes.set(canvas, null);
        canvas.hidden = true;
        canvas.parentElement?.classList.remove('in-3d');
      }, { once:true });
      canvas.addEventListener('webglcontextrestored', () => scenes.delete(canvas), { once:true });
    }
    return scenes.get(canvas);
  }

  const fighters = new Map();
  let animation = 0, lastDraw = 0, preparing = false;
  const stage = document.getElementById('battle-models');
  const board = document.querySelector('.board-wrap');
  const gallery = document.getElementById('gallery');
  function stop() {
    cancelAnimationFrame(animation);
    animation = 0;
    lastDraw = 0;
    preparing = false;
    fighters.clear();
    board.classList.remove('in-3d','idle-models');
    stage.hidden = true;
  }

  // 备战场景只接收己方棋盘，绝不读取对手的隐藏站位。
  function prepare(slots, selected) {
    stop();
    if (reduced.matches || !slots.some(Boolean) || !getScene(stage)) return;
    const size = MistData.rules.size;
    slots.forEach((piece,index) => {
      if (!piece) return;
      fighters.set(piece.id, {
        type:piece.type, x:index%size, y:Math.floor(index/size), phase:piece.id*1.4,
        yaw:index%size<size/2 ? .34 : -.34, selected:index===selected,
      });
    });
    preparing = true;
    stage.hidden = false;
    board.classList.add('in-3d','idle-models');
    renderBattle(performance.now());
  }

  function frame(snapshot, speed, stepMs) {
    if (preparing) stop();
    if (reduced.matches || !getScene(stage)) {
      if (animation) stop();
      return;
    }
    const time = performance.now();
    const live = new Set();
    for (const unit of snapshot.units) {
      live.add(unit.id);
      const {x,y,id,type} = unit;
      const f = fighters.get(id) || { x, y, type, yaw:unit.team==='player' ? 0.32 : -.32, phase: x*2.2+y };
      if (x!==f.x || y!==f.y) {
        f.move = { start:time, x:f.x, y:f.y, ms:stepMs, leap:snapshot.leap };
        if (x!==f.x) f.yaw = Math.sign(x-f.x)*.82;
      }
      f.x=x; f.y=y;
      f.frozen=unit.frozenUntil>snapshot.time;
      fighters.set(id,f);
    }
    for (const event of snapshot.events) {
      const actor=fighters.get(event.actor), target=fighters.get(event.target);
      if (target && event.kind==='hit') target.struck=time;
      if (!actor || !target) continue;
      const skill=event.kind==='skill';
      if (!skill && (event.kind!=='hit'|| (event.magical && actor.type!=='mistbow'))) continue;
      const dx=target.x-actor.x, dy=target.y-actor.y;
      const length=Math.hypot(dx,dy)||1;
      if (dx) actor.yaw=Math.sign(dx)*.94;
      const reach = skill ? 0 : MistData.units[actor.type].range===1 ? .205 : -.055;
      actor.action = { start:time, ms:(skill?510:307)/Math.sqrt(speed), skill, x:dx*reach/length, y:dy*reach/length };
    }
    for (const [id,f] of fighters) if (!live.has(id) && !f.fell) f.fell=time;
    if (!animation) {
      stage.hidden = false;
      board.classList.add('in-3d');
      renderBattle(time);
    }
  }
  function renderBattle(time) {
    const view=getScene(stage);
    if (!view || reduced.matches) return stop();
    animation=requestAnimationFrame(renderBattle);
    // 拖拽时保留棋盘的上一帧，让指尖预览优先响应。
    if (lastDraw && (time-lastDraw < (preparing ? 39 : 15) ||
      (preparing && (gallery.open || document.body.classList.contains('dragging-piece'))))) return;
    lastDraw=time;
    const big=board.classList.contains('hide-labels');
    const size=MistData.rules.size;
    const width=board.clientWidth;
    const vitals=Math.max(.16,11*size/width);
    view.clear(Math.min(1440, Math.round(width*Math.min(2,devicePixelRatio+0.5))));
    for(const [id,f] of fighters) {
      if (preparing) {
        const idle = Math.sin(time*.003+f.phase);
        view.draw(f.type,(f.x+.5)/size,1-(f.y+(big ? .917 : .718))/size,
          (big ? .892 : .703)/size, f.yaw+idle*(f.selected ? .23 : .045), .18, {idle});
        continue;
      }
      const fall=f.fell?(time-f.fell)/205:0;
      if(fall>=1) { fighters.delete(id); continue; }
      const m=f.move, a=f.action;
      const t=m?Math.min(1,(time-m.start)/m.ms):1;
      const pulse=a&&!f.frozen?Math.sin(Math.PI*Math.min(1,(time-a.start)/a.ms)):0;
      const x=f.x+(m?(1-t)*(m.x-f.x):0)+(a?.x||0)*pulse;
      const y=f.y+(m?(1-t)*(m.y-f.y):0)+(a?.y||0)*pulse;
      const arc=m?.leap ? 4*t*(1-t) : 0;
      const lift=arc*.68 + (a?.skill ? 0.052*pulse : 0);
      view.draw(f.type,(x+.5)/size,1-(y+(big ? 0.92 : .73)-lift)/size,
        (big ? .94-vitals : .76-vitals)*(1-fall)*(1+.19*arc)/size,f.yaw+.65*fall,.22+arc*.35,{
          idle:f.frozen?0:Math.sin(time*.0038+f.phase),
          walk:m?.leap ? arc : Math.sin(t*Math.PI*2), swing:a?.skill?0:pulse, cast:a?.skill?pulse:0,
          flash:f.struck?Math.max(0,1-(time-f.struck)/158)*.56:0,ice:f.frozen ? 0.63 : 0,
        });
    }
  }

  // 图鉴的画布跨角色复用，避免连续浏览时创建过多图形上下文。
  const viewer = document.createElement('canvas');
  viewer.className='turntable';
  viewer.setAttribute('aria-label','左右拖动旋转模型');
  let spin = 0, drag, yaw, tilt, demoAt, current, container, lastPaint=0, quality=2;
  viewer.addEventListener('pointerdown', e=>{
    if (!e.isPrimary) return;
    viewer.setPointerCapture(e.pointerId);
    drag={id:e.pointerId,x:e.clientX,y:e.clientY,yaw,tilt};
  });
  viewer.addEventListener('pointermove', e=>{
    if (drag?.id!==e.pointerId) return;
    yaw=drag.yaw+(e.clientX-drag.x)*6/viewer.clientWidth;
    tilt=Math.max(-.23,Math.min(.5,drag.tilt+(e.clientY-drag.y)*.004));
    if (reduced.matches) drawFigure(performance.now());
  });
  viewer.addEventListener('lostpointercapture', ()=>{drag=null;});
  function drawFigure(now) {
    const view=getScene(viewer);
    if(!view || !container?.isConnected) return;
    const motion=!reduced.matches;
    const idle=motion?Math.sin(now*.0033):0;
    const cast=motion&&demoAt?Math.sin(Math.PI*Math.min(1,Math.max(0,(now-demoAt)/840))):0;
    if(lastPaint && motion && now-lastPaint>78 && quality>1)quality=1;
    lastPaint=now;
    view.clear(Math.min(960,Math.max(320,Math.round(viewer.clientWidth*quality))));
    view.draw(current,.5,.093+cast*.05,.816,yaw+(drag?0:idle*.05),tilt,{idle,cast});
    if(motion) spin=requestAnimationFrame(drawFigure);
  }
  function closeViewer() {
    cancelAnimationFrame(spin);
    drag=container=null;
    viewer.remove();
  }
  function preview(parent, id) {
    closeViewer();
    current=id; yaw=.29; tilt=.16; demoAt=0; lastPaint=0;
    if (!getScene(viewer)) return;
    container=parent;
    parent.classList.add('in-3d');
    parent.prepend(viewer);
    viewer.hidden=false;
    drawFigure(performance.now());
  }
  function demonstrate() { demoAt=performance.now(); }
  return { renderer, prepare, frame, stop, preview, closeViewer, demonstrate };
})();
