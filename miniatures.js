/* 原创低多边形棋子。Y 轴向上，正面朝 +Z。各组网格在绑定姿势下共享同一坐标系。 */
globalThis.MistFigures = (() => {
  const { sin, cos, PI } = Math;
  const tau = PI * 2;
  const gold = 'dca851', brass = 'a36130', steel = 'a4bed0', ice = 'd7ebef', night = '171525';
  const leather = '623824', ivory = 'f2dfb4', wood = '834529';
  const iron = '45556a', patina = '674731', gilt = 'ffdb8c', stone = '615977';
  // 布料、亮面、暗面、魔力光、金属饰边
  const palettes = {
    ember: ['ad1e28', 'e04732', '56162a', 'ffad42', gold],
    wild: ['397042', '94bb4c', '16423b', 'c2ff82', gold],
    astral: ['673799', 'a17ada', '361c54', 'edaaff', gold],
    veil: ['285ba1', '77b8e9', '192f60', '98faff', ice],
    stone: ['bc621c', 'efaa35', '503742', 'ffca59', 'f6d18c'],
    tide: ['087e82', '50cfb4', '0c394e', '84ffdc', ivory],
    goblin: ['808d24', 'c8d83e', '293323', 'e8ff6b', gold],
  };
  const cache = new Map();
  const metallic = new Set([gold, brass, steel, ice, iron, patina, gilt, '52627b', '8396ad', 'f6d18c', 'ec8533', '9972e0','84747c','756975','766577','d37828','51425a']);
  const sub = (a, b) => a.map((v, i) => v - b[i]);
  const cross = ([a,b,c], [x,y,z]) => [b*z-c*y, c*x-a*z, a*y-b*x];
  const norm = v => { const d = Math.hypot(...v) || 1; return v.map(n => n / d); };

  function build(id, distant=false) {
    const key=distant ? id+'-board' : id;
    if (cache.has(key)) return cache.get(key);
    const { role, faction } = MistData.units[id];
    const skin = faction==='goblin' ? '84b848' : 'edab82';
    const [cloth, bright, dark, glow, trim] = palettes[faction];
    const vertices = [];
    const heavy = role === 'guard';
    const assassin = role === 'blade';
    const dwarf = faction === 'stone';
    const mystic = ['mage','hex','healer'].includes(role);
    // 躯干、头、左右臂、左右腿、披风
    let joint = 0;
    const both = fn => { fn(-1); fn(1); };
    function triangle(c, a, b, d, normals) {
      const n = norm(cross(sub(b,a), sub(d,a)));
      const color = parseInt(c.replace('!', ''), 16);
      const mat = c[0] === '!' ? 2 : c===skin ? 3 : metallic.has(c) ? 1 :
        c===leather || c===wood ? 4 : c===stone || id==='golem' ? 5 : 0;
      let i=0;
      for (const v of [a,b,d]) {
        let [x,y,z]=v;
        // 在绑定姿势下拉长身躯，头饰和手持物分别随头、手整体移动。
        if(id!=='golem') {
          if(joint===1) { x*=.82; z*=.82; y=2.26+(y-1.84)*.82; }
          else if(joint===2||joint===3) y+=.33;
          else y+=.42*Math.min(1,Math.max(0,(y-.1)/1.7));
        }
        vertices.push(x,y,z,...(normals?.[i++]||n),(color>>16)/255,((color>>8)&255)/255,(color&255)/255,mat,joint);
      }
    }
    function bridge(c, a, b, smooth=false) {
      for (let i=0; i<a.length; i++) {
        const k = (i+1)%a.length;
        if(smooth) {
          const tangent=j=>sub(a[(j+1)%a.length],a[(j+a.length-1)%a.length]);
          const ni=norm(cross(tangent(i),sub(b[i],a[i]))), nk=norm(cross(tangent(k),sub(b[k],a[k])));
          triangle(c,a[i],a[k],b[k],[ni,nk,nk]);
          triangle(c,a[i],b[k],b[i],[ni,nk,ni]);
        } else {
          triangle(c,a[i],a[k],b[k]);
          triangle(c,a[i],b[k],b[i]);
        }
      }
    }
    function cap(c, ring, center) {
      ring.forEach((p,i) => triangle(c, center, p, ring[(i+1)%ring.length]));
    }
    // 截面依次为高度、横向半径、纵深半径、中心偏移。
    function loft(c, rows, sides=10) {
      if(distant) sides=Math.min(sides,8);
      let prev;
      for (const [y, w, d=w, x=0, z=0] of rows) {
        const ring = Array.from({length:sides}, (_,i) => {
          const a=(i+.5)*tau/sides;
          return [x+w*sin(a), y, z+d*cos(a)];
        });
        if (prev) bridge(c,prev,ring,sides>=8 && id!=='golem');
        if (!prev || y === rows[rows.length-1][0]) cap(c,ring,[x,y,z]);
        prev=ring;
      }
    }
    function orb(c,x,y,z,w,h=w,d=w,sides=9) {
      const rings=distant && w<.45 ? [[-.96,.48],[0,1],[.94,.48]] :
        [[-1,.32],[-.68,.82],[-.12,1],[.48,.93],[.86,.6],[1,.22]];
      loft(c,rings
        .map(([a,b])=>[y+h*a,w*b,d*b,x,z]),sides);
    }
    function rod(c,a,b,r,end=r,sides=7) {
      if(distant) {
        if(Math.max(r,end)<.025) return;
        sides=Math.min(sides,r<.1 ? 4 : 6);
      }
      const axis=norm(sub(b,a)), right=norm(cross(axis,Math.abs(axis[1])>.9?[1,0,0]:[0,1,0]));
      const up=cross(axis,right);
      const ring=(p,w)=>Array.from({length:sides},(_,i)=>p.map((v,k)=>v+w*(right[k]*cos(tau*i/sides)+up[k]*sin(tau*i/sides))));
      const start=ring(a,r), finish=ring(b,end);
      bridge(c,start,finish);
      if(!distant || r>.09)cap(c,start,a);
      if(!distant || end>.09)cap(c,finish,b);
    }
    function path(c,points,r) {
      for(let i=1;i<points.length;i++) rod(c,points[i-1],points[i],r,r);
    }
    function gem(c,x,y,z,r,h=r) {
      loft(c,[[y-h,.004,.004,x,z],[y-.06*h,r,r,x,z],[y+h,.004,.004,x,z]],6);
    }
    // 凸面徽章、护甲板与装饰剪影
    function plate(c,x,y,z,points,depth=.06,bulge=.04) {
      const front=points.map(([u,v])=>[x+u,y+v,z]);
      const back=front.map(([a,b,d])=>[a,b,d-depth]);
      bridge(c,front,back);cap(c,front,[x,y,z+bulge]);cap(c,back,[x,y,z-depth]);
    }
    function star(c,x,y,z,r,n=4) {
      plate(c,x,y,z,Array.from({length:n*2},(_,i)=>{
        const size=i%2?r*.43:r;
        return [size*sin(i*PI/n),size*cos(i*PI/n)];
      }),.035,.065);
    }
    function crystal(x,y,z,r,col=glow) {
      gem(col,x,y,z,r,r*1.45);
      gem('!'+ice,x-.025,y+.03,z+r*.8,r*.32,r*.68);
    }
    function cog(x,y,z,r) {
      const rim=Array.from({length:36},(_,i)=>{
        const k=i%4<2?r:r*.754;
        return [k*sin(i*tau/36),k*cos(i*tau/36)];
      });
      plate(gold,x,y,z,rim,.067,.018);
      rod(patina,[x,y,z+.016],[x,y,z+.045],r*.51,r*.51,12);
      stud(x,y,z+.047,r*.26,bright);
    }
    function badge(x,y,z,r) {
      if (faction==='goblin') {
        cog(x,y,z,r);
      } else if (faction==='wild') {
        both(s=>rod(bright,[x,y-r*.75,z],[x+s*r*.8,y+r*.45,z],r*.32,.01,4));
        gem(trim,x,y+.12*r,z+.05,r*.36,r);
      } else if(faction==='stone'){
        plate(gold,x,y,z,[[0,r],[r,0],[0,-r],[-r,0]]);
        plate(dark,x,y,z+.07,[[0,r*.58],[r*.56,0],[0,-r*.58],[-r*.56,0]]);
      } else {
        star(trim,x,y,z,r,faction==='veil'?6:faction==='ember'?8:4);
        orb('!'+glow,x,y,z+.055,.33*r,.33*r,.08,6);
      }
    }
    function crown(y,w,points=8) {
      loft(gold,[[y-.09,w,w*.96],[y+.08,w+.03,w*.96]],12);
      for(let i=0;i<points;i++){
        const a=i*tau/points, k=i===0 ? 0.47 : i%2 ? 0.30 : .39;
        rod(gold,[w*sin(a),y,w*.92*cos(a)],[(w+.12)*sin(a),y+k,(w+.12)*.94*cos(a)],.174,.014,5);
      }
      gem('!'+glow,0,y+.06,w,.108,.16);
    }
    function horn(s,x,y,z,scale,col=ivory) {
      const bend=[x+s*.39*scale,y+.22*scale,z-.01];
      rod(brass,[x,y,z],bend,.19*scale,.15*scale);
      rod(col,bend,[x+s*.49*scale,y+.47*scale,z],.159*scale,.094*scale);
      rod(col,[x+s*.49*scale,y+.47*scale,z],[x+s*.31*scale,y+.69*scale,z+.11],.1*scale,.005);
    }
    function feather(x,y,z,s,col) {
      plate(col,x,y,z,[[0,0],[s*.09,.37],[s*.42,.73],[s*.83,.79],[s*.55,.53],[s*.28,.37],[s*.39,.39]],.09,.11);
      rod(trim,[x,y,z+.065],[x+s*.49,y+.6,z+.09],.045,.003);
    }
    function stud(x,y,z,r=.046,col=gilt) {
      if(distant && r<.068)return;
      const ring=Array.from({length:6},(_,i)=>[x+r*sin(i*PI/3),y+r*cos(i*PI/3),z]);
      cap(col,ring,[x,y,z+r*.78]);
    }
    // 每道布褶共享衣料、滚边和里衬的接缝。
    function drape(rows, width, back) {
      let prev;
      for(const [y,w,d,c] of rows) {
        const edge=Array.from({length:21},(_,i)=>{
          const u=i/10-1, fold=cos(i*PI);
          return [u*w*width, y+(1.85-y)*.039*(u*u*2+fold*.45),
            d+(back?-1:1)*(.054*fold-.24*u*u)*(2.2-y)*.69];
        });
        if(prev) for(let i=0;i<20;i++){
          triangle(c,prev[i],prev[i+1],edge[i]);
          triangle(c,edge[i],prev[i+1],edge[i+1]);
        }
        prev=edge;
      }
    }
    function cape() {
      joint=6;
      const short=assassin||role==='hunter';
      const hem=short ? .52 : .16;
      drape([[hem,1,-1.09],[hem+.06,.994,-1.07,dark],[hem+.101,.99,-1.05,trim],
        [hem+.18,.98,-1.02,cloth],[hem+.198,.97,-1.01,brass],[1.44,.78,-.65,cloth],
        [1.5,.77,-.63,trim],[1.88,.54,-.39,dark]],1.07,true);
      both(s=>path(trim,[[0,1.17,-.86],[.29*s,1.37,-.76],[0,1.53,-.71]],.021));
      gem(trim,0,1.35,-.775,.096,.23);
      if(assassin){
        const scarf=id==='dancer'?'f62a32':bright;
        for(let i=0;i<2;i++){
          const t=1.57-i*.21;
          plate(scarf,-.25,t,-.57,[[0,.22],[-.82,.04],[-1.33+i*.31,.19-i*.47],[-1.07+i*.32,-.12-i*.46],[-1.22+i*.27,-.26-i*.47],[-.77,-.21],[0,-.03]],.13);
        }
      }
    }
    function body() {
      cape();
      const wide=heavy||dwarf;
      both(s=>{
        joint=s<0?4:5;
        const x=s*(assassin&&id!=='cinder' ? 0.553 : .36), z=s*(assassin ? 0.225 : .085);
        rod(night,[x,.29,z],[s*.3,1,0],.215,.26);
        loft(heavy?'52627b':leather,[[.06,.285,.39,x,z+.085],[.27,.29,.39,x,z+.09],[.37,.245,.26,x,z],[.61,.25,.242,x,z]],8);
        rod(trim,[x,.49,z],[x,.58,z],.27,.275,8);
        loft(night,[[.038,.29,.4,x,z+.088],[.12,.296,.411,x,z+.088]],10);
        if(heavy||assassin) {
          for(let i=0;i<3;i++)loft(heavy?iron:leather,[[.17+i*.105,.274,.33-i*.055,x,z+.137],[.252+i*.105,.268,.315-i*.053,x,z+.12]],10);
          plate(heavy?steel:iron,x,.51,z+.26,[[0,.181],[.165,.108],[.124,-.053],[0,-.138],[-.124,-.053],[-.165,.108]],.11,.079);
          stud(x,.52,z+.333);
        } else rod(leather,[x,.39,z],[x,.44,z],.263,.263,10);
      });
      joint=0;
      const w=wide ? 0.65 : .53;
      loft(cloth,[[mystic ? 0.13 : .68,mystic ? 0.92 : w+.1,mystic ? 0.63 : .39],[1.09,w-.06,.37],[1.59,w,.46],[1.8,w-.08,.4]]);
      const hem=mystic ? 0.15 : .69;
      loft(trim,[[hem,mystic ? 0.93 : w+.11,mystic ? 0.643 : .4],[hem+.085,mystic ? 0.896 : w+.087,mystic ? 0.62 : .39]]);
      drape([[hem-.03,1,mystic ? .775 : .49],[hem+.04,.97,mystic ? .77 : .49,dark],
        [hem+.076,.96,mystic ? .76 : .49,trim],[.99,.59,.428,cloth]],mystic ? .79 : w+.07,false);
      // 绣边短袍、腰封、皮带扣。
      const tail=mystic ? .12 : assassin ? .43 : .34, depth=mystic ? .914 : .682;
      const tab=(s,y,z)=>[s*(.2+.058*(1-y)),y,z];
      const tip=[0,tail,depth];
      both(s=>{
        const hem=tab(s,tail+.134,depth-.01), top=tab(s,1,.536);
        triangle(dark,top,hem,tip);triangle(dark,tip,[0,1,.548],top);
        path(trim,[top,hem,tip],.017);
        rod(brass,[s*.042,tail+.17,depth+.01],[s*.132,tail+.26,depth-.014],.024,.008,4);
      });
      gem(trim,0,tail+.27,depth-.028,.046,.128);
      loft(leather,[[.944,w+.05,.504],[1.14,w+.04,.491]],14);
      plate(patina,0,1.052,.55,[[-.18,.104],[.18,.104],[.18,-.104],[-.18,-.104]],.07,0);
      path(gold,[[-.161,.968,.567],[-.161,1.13,.567],[.161,1.13,.567],[.161,.968,.567],[-.161,.968,.567]],.022);
      rod(gilt,[-.044,1.05,.57],[.174,1.05,.57],.019);
      both(s=>{for(let i=0;i<3;i++)stud(s*(.23+i*.099),1.05,.47-.048*i,.031);});
      if(heavy||assassin)loft(heavy?(dwarf?'84747c':'52627b'):dark,[[1.15,w-.04,.46],[1.57,w+.09,.53],[1.73,w,.5]]);
      for(let i=0;i<(heavy?3:1);i++){
        const h=1.15+i*.116;
        loft(heavy?iron:dark,[[h,w-.014,.497],[h+.104,w+.044,.535]],14);
        loft(heavy?steel:brass,[[h,w,.522],[h+.023,w+.01,.524]],14);
      }
      both(s=>{
        rod(heavy?trim:leather,[s*.52,1.62,.307],[0,1.23,.537],.079,.06,5);
        stud(s*.287,1.451,.495,.041);
      });
      badge(0,1.41,.541,.21);
      const scarf=id==='dancer'?'ef2938':faction==='veil'||id==='ashmed'?ice:bright;
      loft(scarf,[[1.63,.53,.52],[1.78,.72,.62],[1.96,.58,.52]]);
      if(assassin) loft(cloth,[[1.57,.5,.5],[1.71,.7,.61]]);
      both(s=>{
        joint=s<0?2:3;
        const elbow=[s*.83,1.26,.025];
        rod(dark,[s*.56,1.66,0],elbow,.26,.23);
        rod(leather,elbow,[s*.86,1.15,.55],.23,.19);
        rod(trim,[s*.85,1.17,.29],[s*.86,1.16,.43],.235,.236);
        const a=heavy ? 0.39 : .29;
        const x=s*.74, enamel=heavy?(dwarf?brass:iron):cloth;
        for(let i=0;i<2;i++) {
          const h=1.36+i*.139, r=a+.014*i;
          loft(i?enamel:dark,[[h,r,r,x],[h+.104,r*.951,r*.96,x],[h+.229,r*.59,r*.64,x],[h+.299,r*.23,r*.25,x]],12);
          loft(i?trim:patina,[[h-.025,r+.012,r+.01,x],[h+.022,r+.024,r+.027,x],[h+.056,r,r,x]],12);
        }
        for(let i=-1;i<=1;i++)stud(x+i*a*.54,1.595,a*(i ? .825 : .976),.043);
        gem(trim,x,1.686,a*.84,.067,.13);
        for(let i=0;i<3;i++) rod(i===1?leather:brass,[s*.855,1.16,.133+i*.088],[s*.86,1.15,.191+i*.088],.249,.242,9);
        orb(mystic?skin:iron,s*.86,1.15,.55,.21,.216,.21,8);
        for(let i=-1;i<=1;i++)rod(mystic?leather:iron,[s*.78,1.145+i*.083,.715],[s*.975,1.145+i*.083,.711],.059,.054,6);
      });
    }
    function head() {
      joint=1;
      const visor=heavy&&id!=='stoneguard', covered=assassin||visor||id==='stonehex';
      const bearded=['grove','void','stonemed','stoneguard'].includes(id);
      const hair = {mistbow:ice,dancer:ice,tidesage:ivory,ranger:'a1321a',stoneguard:'c4521e',crusher:'b34115',tidebow:'392039'}[id]|| (bearded?ivory:'f8ac3c');
      const hood=assassin||['ranger','thorn','mistbow','seer','ashmed','grove','stonehex','stonemed'].includes(id);
      const shell=visor?(id==='warden'?brass:id==='sentinel'?steel:iron):hood?cloth:id==='stoneguard'?'756975':hair;
      // 外壳、内衬和面部
      loft(shell,[[1.84,.6,.55],[2.01,.83,.78],[2.69,.89,.84],[2.9,.81,.777],[3.08,.67,.66],[3.22,.43,.48],[3.26,.22,.26]],16);
      if(visor||id==='stoneguard'){
        loft(patina,[[2.657,.91,.861],[2.798,.886,.848]],18);
        loft(trim,[[2.69,.922,.878],[2.747,.91,.875]],18);
        for(let j=0;j<16;j++){
          const a=j*PI/8;
          gem(gilt,.914*sin(a),2.713,.862*cos(a),.045,.056);
        }
        both(s=>{
          path(trim,[[s*.78,2.59,.4],[s*.724,2.987,.223],[s*.471,3.197,.087],[0,3.268,0]],.041);
          plate(iron,s*.763,2.206,.588,[[-.147,.279],[.126,.316],[.134,-.143],[0,-.341],[-.129,-.194]],.33,.051);
          for(let j=0;j<3;j++)stud(s*.77,2.34-j*.14,.648,.042);
        });
      }
      if(hood) {
        const bend=id==='shade'||id==='stonehex'?-.63:-.29;
        loft(cloth,[[2.79,.86,.81],[3.13,.65,.63,bend*.25,-.08],[3.39,.36,.4,bend*.65,-.25],[3.52,.012,.02,bend,-.6]],14);
        both(s=>{
          path(dark,[[s*.4,2.928,.799],[s*.693,2.848,.56],[s*.852,2.594,.269],[s*.824,2.105,.059]],.045);
          path(bright,[[s*.542,2.915,.63],[s*.747,2.819,.469],[s*.869,2.577,.21]],.039);
          rod(cloth,[s*.74,2.219,.432],[s*.556,1.867,.588],.163,.153);
        });
      }
      orb(covered?night:hair,0,2.355,.38,.745,.64,.55,12);
      orb(covered?'19182d':skin,0,2.328,.512,.665,.555,.49,12);
      if(hood||visor||id==='stoneguard') {
        const edging=(id==='mistbow'||id==='dancer')?ice:(assassin?dark:trim);
        both(s=>{
          const top=[0,2.994,.86],temple=[s*.57,2.73,.908];
          rod(edging,top,temple,.078,.08);
          rod(edging,temple,[s*.72,2.26,.694],.08,.066);
          path(assassin?brass:gilt,[[0,3.034,.935],[s*.588,2.756,.965],[s*.742,2.266,.751]],.017);
          for(let j=1;j<6;j++)stud(s*j*.091,2.992-j*.042,.941+j*.008,.023,assassin?trim:patina);
          stud(s*.604,2.74,.971,.069,trim);
          rod(shell,[s*.75,2.5,.51],[s*.68,1.9,.53],.129,.17);
          if(hood)rod(bright,[s*.64,2.8,.65],[s*.02,3.075,.72],.123,.096);
        });
        if(id==='shade') plate('!fdbbff',0,3.086,.935,[[.133,.241],[-.14,-.016],[0,-.014],[-.088,-.209],[.159,.05],[.032,.05]]);
        else if(assassin||id==='stonehex') badge(0,3.085,.862,.155);
      }
      both(s=>{
        const x=.287*s;
        if(covered) {
          plate('!'+(assassin?'fffabc':glow),x,2.455,1.012,[[-s*.155,-.015],[s*.155,.085],[s*.118,-.066],[-s*.095,-.085]],.095,.014);
        } else {
          orb('301e1c',x,2.378,.971,.098,.12,.043);
          orb(dark,x,2.378,1.009,.066,.081,.017);
          orb('!fff5d8',x-.022,2.415,1.025,.029,.031,.011);
          rod('402021',[x-.105*s,2.444,1.001],[x+.136*s,2.483,.989],.017,.028);
          rod(leather,[x-s*.11,2.545,.984],[x+s*.12,2.595,.931],.034,.049);
          for(let j=0;j<3;j++)stud(s*(.361+j*.051),2.242+.032*sin(j*2),.935-.019*j,.016,'ad6546');
          for(let j=0;j<3;j++)rod(hair,[s*(.38+.12*j),2.827,.738],[s*(.533+j*.064),2.431-j*.155,.851-j*.055],.139,.015);
          stud(s*.597,2.19,.831,.068,trim);
        }
        if (['dancer','cinder','crusher','oracle','mistbow','tidesage','seer','frost','ranger','ashmed'].includes(id)) {
          const length=id==='cinder'||id==='crusher'?3:4;
          for(let i=0;i<length;i++) {
            const x=s*(.64+.071*sin(i)),y=2.16-i*.203;
            orb(hair,x,y,.56,.133,.163,.122,7);
            rod(i===length-1?gold:hair,[x-.11*s,y+.082,.644],[x+.094*s,y-.071,.692],.047,.029,5);
          }
          gem(trim,s*.66,2.2-length*.2,.58,.087,.14);
        }
      });
      if(assassin||visor) {
        const mask=visor?shell:id==='dancer'?cloth:'302039';
        plate(mask,0,2.108,1.022,[[-.59,.135],[0,.235],[.59,.135],[.48,-.129],[0,-.298],[-.48,-.129]],.325,.135);
        if(visor) {
          for(let j=-3;j<=3;j++)rod(night,[j*.129,2.21,1.155-Math.abs(j)*.029],[j*.102,1.99,1.14-Math.abs(j)*.026],.032,.019);
          gem(trim,0,2.587,1.022,.099,.261);
          both(s=>{
            path(trim,[[0,2.335,1.065],[s*.512,2.256,1.054],[s*.586,2.191,1.036]],.029);
            path(iron,[[0,2.586,1.06],[s*.35,2.639,1.047],[s*.644,2.567,.92]],.081);
            stud(s*.493,2.137,1.071,.052);
          });
        }else{
          both(s=>{
            for(let i=0;i<3;i++)path(i===2?trim:dark,[[0,2.242-i*.142,1.155-i*.027],[s*.252,2.287-i*.121,1.105],[s*.548,2.216-i*.052,1.049]],i===2 ? .02 : .039);
          });
        }
      } else if(bearded) {
        both(s=>{
          rod(hair,[s*.3,2.12,.865],[s*.19,1.49,.757],.285,.05);
          rod(hair,[0,2.18,1.006],[s*.47,2.075,.97],.136,.056);
        });
        for(let j=-2;j<=2;j++)rod(hair,[j*.109,2.01,.99],[j*.096,1.25+Math.abs(j)*.079,.933],.135,.021,6);
        rod(brass,[0,1.515,.944],[0,1.575,.953],.201,.213,10);
        stud(0,1.546,1.15);
        orb(skin,0,2.218,1.035,.151,.103,.134);
      } else if(!covered) {
        orb(skin,0,2.246,.978,.062,.063,.076);
        path('893236',[[-.09,2.14,.963],[0,2.129,.969],[.09,role==='healer'?2.183:2.145,.962]],.016);
        if(!hood)both(s=>rod(hair,[.09,2.855,.775],[s*.57,2.613,.904],.206,.052));
      }
      switch(id) {
        case 'briar':
          both(s=>{
            // 交叠枝叉与红果环绕兜帽。
            const fork=[s*.98,3.17,.32];
            rod(wood,[s*.58,2.74,.64],fork,.125,.092);
            rod(wood,fork,[s*.87,3.76,.18],.103,.006);
            rod(brass,fork,[s*1.35,3.47,.19],.089,.008);
            rod(gilt,[s*.76,3.02,.46],[s*.6,3.41,.56],.065,.004);
            for(let i=0;i<3;i++){
              const x=s*(.56+.126*i),y=2.86-i*.159;
              plate(i%2?cloth:bright,x,y,.67,[[0,-.1],[.27*s,-.02],[.55*s,.31],[.13*s,.18]],.048,.058);
              gem('cc2533',x,y,.771,.085);
            }
          });
          break;
        case 'reef':
          both(s=>{
            for(let i=0;i<3;i++){
              const y=2.23+i*.24,tip=[s*(1.39-i*.07),y+.34+i*.23,.06];
              plate(i===1?dark:bright,s*.72,y,.28,[[0,-.13],[s*.4,0],[tip[0]-s*.72,tip[1]-y],[.08*s,.32]],.11,.04);
              rod(ice,[s*.69,y+.18,.38],tip,.06,.009);
            }
            path(trim,[[0,3.06,.931],[s*.45,3.08,.672],[s*.72,2.8,.61]],.049);
            gem(ivory,s*.72,2.36,.733,.087,.143);
          });
          gem('!84ffdc',0,3.19,.85,.119,.228);
          break;
        case 'saboteur': case 'tinker':
          both(s=>{
            // 绿皮长耳、铜环和机械镜片。
            plate(skin,s*.934,2.487,.306,[[-.32*s,.18],[.06*s,.218],[.681*s,.536],[.372*s,-.025],[.06*s,-.215],[-.24*s,-.266]],.177,.132);
            plate('63772a',s*1.027,2.503,.423,[[-.162*s,.07],[.392*s,.342],[.16*s,-.025],[-.151*s,-.12]],.073,.022);
            path(gold,Array.from({length:11},(_,i)=>[s*1.096+.081*sin(i*PI/5),2.313+.139*cos(i*PI/5),.396]),.023);
          });
          if(assassin) {
            cog(-.624,2.81,.93,.233);
            path(brass,[[.196,3.026,.85],[.537,3.397,.543],[.775,3.419,.486]],.051);
            star('!ffab32',.776,3.412,.494,.183,6);
            both(s=>rod(ivory,[s*.295,2.016,1.102],[s*.347,2.223,1.162],.069,.005));
          } else {
            loft(leather,[[2.601,.927,.921],[2.839,.966,.927],[3.153,.793,.74],[3.346,.416,.487],[3.381,.178,.198]],14);
            loft(gold,[[2.678,.946,.961],[2.743,.973,.976]],14);
            both(s=>{
              const x=s*.319;
              rod(brass,[x,2.418,.782],[x,2.418,1.064],.279,.299,14);
              rod(gilt,[x,2.418,1.064],[x,2.418,1.103],.295,.266,14);
              orb('124345',x,2.418,1.11,.24,.24,.089,14);
              orb('!bafadc',x-.081,2.517,1.187,.051,.06,.013);
              rod(ivory,[s*.212,2.079,.977],[s*.189,2.211,1.052],.059,.005);
            });
            rod(skin,[0,2.27,1.012],[0,2.193,1.34],.141,.062);
            cog(0,3.026,.854,.239);
            rod(brass,[0,3.274,0],[0,3.589,0],.128,.071);
            rod(wood,[-.746,3.523,0],[.735,3.655,0],.086,.097);
            gem(trim,0,3.61,0,.118,.139);
          }
          break;
        case 'smith':
          both(s=>{
            rod(patina,[s*.73,2.48,.399],[s*.964,2.83,.33],.164,.106);
            rod(brass,[s*.964,2.83,.33],[s*1.075,3.15,.238],.121,.012);
            path(gold,[[s*.705,2.113,.755],[s*.659,2.236,.815],[s*.642,2.391,.853]],.033);
          });
          break;
        case 'warden':
          rod(brass,[0,3,0],[0,3.45,.12],.236,.16);
          for(let i=0;i<7;i++){
            const bend=[-.44-.062*i,3.493+.13*sin(i*.54),-.342+i*.067];
            rod(i%2?cloth:bright,[0,3.371,.129],bend,.134,.135);
            rod(i%2?cloth:bright,bend,[-.75-i*.082,2.54+i*.086,-.668],.138,.006);
          }
          break;
        case 'ranger': feather(-.55,2.84,.22,-1,steel); break;
        case 'dancer':
          rod(trim,[0,3.02,-.45],[-.39,3.49,-.36],.215,.18);
          for(let i=0;i<5;i++){
            const bend=[-.861-i*.084,3.415+.217*sin(i*.81),-.53-i*.073];
            rod(i%2?ice:ivory,[-.39,3.51,-.36],bend,.119,.152);
            rod(i%2?ice:ivory,bend,[-1.091-i*.144,2.446+i*.172,-.83],.158,.009);
          }
          break;
        case 'frost': case 'void':
          loft(dark,[[2.951,1.19,1.2],[3.054,1.195,1.21]]);
          loft(trim,[[3.053,1.212,1.219],[3.115,1.127,1.127]]);
          loft(cloth,[[3.1,.86,.898],[3.45,.61,.61],[3.796,.345,.42,-.252,-.06],[3.855,.213,.21,-.547,-.125],[3.64,.003,.004,-1.01,-.152]]);
          loft(trim,[[3.144,.84,.876],[3.256,.754,.799]]);
          badge(0,3.344,.79,.24);
          if(id==='void')star('!ffdb75',-.923,3.516,-.1,.186);
          break;
        case 'sentinel': case 'stoneguard':
          both(s=>horn(s,.68*s,2.84,0,id==='sentinel'?1.24:.68));
          if(id==='sentinel')crystal(0,3.05,.67,.214);
          else loft(brass,[[2.87,.829,.81],[3.004,.76,.76]]);
          break;
        case 'thorn': case 'grove':
          both(s=>{
            const b=[s*.99,3.36,-.026];
            rod(wood,[s*.51,2.916,-.03],b,.14,.081);
            rod(wood,b,[s*.958,3.795,-.032],.09,.018);
            rod(wood,b,[s*1.339,3.566,-.04],.085,.016);
            rod(bright,[s*.68,2.81,.459],[s*1.05,3.135,.422],.162,.025,5);
          });
          if(id==='grove') orb('!fff3b5',.72,3.013,.511,.136);
          break;
        case 'cinder': crown(3.252,.751,7);gem('!ff5c29',0,3.37,.82,.099,.158);break;
        case 'oracle':
          crown(2.96,.76);
          for(let i=-4;i<=4;i++){
            const a=i*.34;
            rod(gold,[.73*sin(a),2.52+.73*cos(a),-.432],[1.317*sin(a),2.52+1.317*cos(a),-.432],.133,.007,5);
          }
          break;
        case 'seer':
          both(s=>horn(s,0,3.07,.77,.79,gold));
          gem('!ffaaff',0,2.985,.985,.144,.215);
          break;
        case 'stonehex':
          both(s=>rod(brass,[s*.63,2.83,.64],[s*.923,3.622,.111],.186,.02,5));
          break;
        case 'ashmed': case 'stonemed':
          both(s=>path(ivory,[[0,3.101,.789],[s*.49,3.02,.625],[s*.77,2.82,.429],[s*.799,2.24,.247]],.117));
          star(trim,0,3.131,.907,.274,8);
          gem(cloth,0,3.131,.961,.095,.163);
          break;
        case 'tidebow':
          loft(cloth,[[2.788,1.08,1.05],[2.94,1.145,1.07],[3.036,.796,.84],[3.35,.679,.633,-.081],[3.414,.565,.51,-.14]]);
          loft(gold,[[3.034,.814,.858],[3.13,.781,.797,-.02]]);
          feather(-.618,3.014,.19,-1,ivory);break;
        case 'lancer':case 'tideguard':
          both(s=>{
            for(let j=0;j<3;j++)rod(j===1?bright:trim,[s*.728,2.612+j*.065,.13],[s*(1.315-j*.18),2.795+j*.396,.049],.173,.006,5);
          });
          gem(trim,0,3.138,.653,.164,.41);
          break;
        case 'tidesage':
          crown(2.971,.768);both(s=>horn(s,.56*s,3.056,0,.86,'ff7259'));break;
        case 'mistbow': crystal(0,3.238,.653,.213);break;
        case 'crusher':
          both(s=>rod('52627b',[.71*s,2.61,.48],[1.042*s,3.197,.31],.182,.018,5));
          badge(-.607,2.759,.913,.24);break;
      }
    }
    function shield(){
      joint=3;
      const shape = id==='stoneguard'||id==='tideguard'
        ? Array.from({length:10},(_,i)=>[.657*sin(i*tau/10),.684*cos(i*tau/10)])
        : [[-.65,.522],[0,.813],[.65,.522],[.56,-.352],[0,-.925],[-.56,-.352]];
      plate(trim,.77,1.156,.971,shape,.195,.123);
      plate(dark,.77,1.156,1.017,shape.map(v=>v.map(n=>n*.88)),.058,.144);
      plate(id==='tideguard'?ivory:cloth,.77,1.156,1.06,shape.map(v=>v.map(n=>n*.766)),.054,.159);
      for(let i=0;i<shape.length;i++){
        const [a,b]=shape[i], [u,v]=shape[(i+1)%shape.length];
        for(let j=0;j<3;j++){
          stud(.77+.941*(a+(u-a)*j/3),1.156+.941*(b+(v-b)*j/3),.986,.034,patina);
        }
        rod(trim,[.77+.726*a,1.156+.726*b,1.076],[.77+.726*u,1.156+.726*v,1.076],.013,.013,4);
      }
      if(id==='tideguard'){
        for(let i=-2;i<=2;i++)rod('ebb185',[.77,.72,1.113],[.77+i*.19,1.64-Math.abs(i)*.077,1.142],.023,.051);
        orb('!'+glow,.77,.949,1.178,.183);
      }else {
        const rim=Array.from({length:17},(_,i)=>[.77+.336*sin(i*PI/8),1.156+.336*cos(i*PI/8),1.153]);
        path(brass,rim,.027);
        badge(.77,1.155,1.21,.419);
        gem(dark,.77,1.155,1.328,.099,.144);
        stud(.77,1.155,1.413,.048);
      }
      joint=2;
      if(id==='lancer'){
        rod(wood,[-1.237,.135,.396],[-1.237,3.14,.396],.071);
        gem(steel,-1.237,3.415,.396,.17,.46);
        plate(bright,-1.24,2.912,.417,[[0,0],[-.58,-.31],[-.336,-.383],[-.48,-.536],[0,-.343]]);
      }else{
        rod(leather,[-1.097,.73,.645],[-.944,1.515,.58],.082);
        if(id==='stoneguard')orb('8396ad',-1.103,1.69,.63,.406,.28,.302,6);
        else {
          rod(trim,[-1.35,1.364,.67],[-.7,1.364,.67],.067);
          plate(steel,-1.043,1.423,.715,[[.155,0],[-.112,0],[-.456,1.069],[-.31,1.385],[-.148,1.044]],.086,.091);
        }
      }
    }
    function knives(){
      both(s=>{
        joint=s<0?2:3;
        if(id==='reef'){
          rod(dark,[s*.76,.85,.77],[s*1.26,1.72,.83],.062);
          plate(steel,s*1.25,1.69,.85,[[0,.1],[s*.37,-.19],[s*.46,-.68],[s*.12,-1.23],[s*.22,-.59],[0,-.22]],.12,.065);
          path('!84ffdc',[[s*1.25,1.43,.925],[s*1.47,1.10,.93],[s*1.37,.46,.91]],.035);
          gem(gilt,s*1.25,1.69,.936,.1);
          return;
        }
        if(id==='briar'){
          for(let i=0;i<3;i++){
            const base=[s*(.88+i*.112),1.16,.876];
            const elbow=[s*(1.06+i*.19),.79,.99];
            rod(gold,base,elbow,.083,.107);
            rod(i===1?'!c2ff82':ice,elbow,[elbow[0]-s*.124,.35-.17*(i===1),1.07],.111,.006);
          }
          return;
        }
        if(id==='saboteur'){
          cog(s*.889,1.182,.906,.203);
          rod(brass,[s*.798,1.054,.745],[s*1.092,1.318,.771],.063);
        }
        const high=id==='cinder', x=.884*s, y=high?1.305:1.145;
        const profile=high?[[0,0],[.308,0],[.579,.683],[.412,1.109],[.291,.662]] :
          [[.036,.12],[.324,.004],[.57,-.294],[.652,-.873],[.392,-.471],[.156,-.284]];
        rod(gold,[x-.172*s,y-.126,.705],[x+.215*s,y+.174,.705],.067);
        plate(id==='crusher'?'51425a':id==='cinder'?gold:steel,x,y,.818,profile.map(([a,b])=>[a*s,b]),.127,.102);
        const edge=high?[[.26,.09],[.556,.682],[.412,1.109]]:[[.097,.107],[.34,0],[.576,-.29],[.652,-.87]];
        path(ice,edge.map(([u,v])=>[x+s*u,y+v,.837]),.034);
        path('!'+glow,edge.map(([u,v])=>[x+s*u*.92,y+v*.905,.865]),.013);
        rod(brass,[x-s*.104,y-.164,.862],[x+s*.206,y+.173,.862],.038,.061);
        gem('!'+glow,x,y,.826,.086,.133);
      });
    }
    function bow() {
      const col=id==='mistbow'?'6bcaff':id==='thorn'?'963e21':gold;
      joint=3;
      if(id==='tidebow'){
        rod(wood,[-1.15,1.028,.999],[1.36,1.362,.99],.116,.141);
        path(gold,[[.203,.54,1.16],[.717,1.31,1.16],[.083,1.937,1.16]],.09);
        rod(ice,[1.15,1.33,1.17],[1.63,1.39,1.17],.15,.009);
      }else{
        const knots=[[.666,.155,.63],[1.094,.505,.695],[1.245,1.216,.67],[1.124,1.865,.67],[.661,2.425,.626]];
        path(col,knots,.105);path(ivory,[knots[0],[-.081,1.32,.823],knots[4]],.023);
        rod(wood,[-.936,1.249,.834],[1.361,1.248,.85],.043);
        rod(trim,[1.28,1.25,.85],[1.62,1.25,.85],.145,.003,5);
        for(const p of [knots[1],knots[3]])gem(id==='ranger'?ivory:bright,...p,.144,.247);
      }
      joint=0;
      rod(wood,[-.398,1.071,-.417],[-.935,2.284,-.48],.245,.293);
      for(let i=0;i<3;i++)rod(trim,[-.866,2.12,-.44],[-1-i*.155,2.69-i*.133,-.44],.048,.09);
    }
    function magic(){
      joint=3;
      if(id==='tinker'){
        // 掌上黄铜机蜂与玻璃药囊。
        rod(brass,[.869,1.23,.744],[1.112,1.65,.804],.087,.064);
        orb(gold,1.102,1.786,.828,.292,.343,.24);
        loft(iron,[[1.67,.306,.264,1.102,.828],[1.78,.31,.27,1.102,.828]],12);
        both(s=>{
          plate(ice,1.102+s*.25,2.07,.82,[[-s*.21,-.26],[s*.016,.23],[s*.232,.357],[s*.327,.246],[s*.244,.04]],.036,.077);
          gem('!'+glow,1.102+s*.111,1.916,1.036,.076,.11);
        });
        crystal(1.105,1.547,1.012,.126);
      }else if(id==='ashmed'){
        orb('a91a28',.94,1.414,.82,.332,.37,.32,12);
        for(const y of [1.126,1.635])loft(brass,[[y,.239,.252,.94,.82],[y+.073,.289,.271,.94,.82]],12);
        rod(gold,[.94,1.649,.83],[.94,1.866,.83],.145);
        rod(wood,[.94,1.866,.83],[.94,1.957,.83],.104);
        both(s=>path(gold,[[.94,1.094,.88],[.94+.321*s,1.397,.945],[.94+s*.177,1.693,.926]],.027));
        star('!fff496',.94,1.458,1.139,.166);
      }else if(id==='stonehex'){
        const slab=[[-.436,-.666],[.436,-.666],[.434,.532],[0,.81],[-.436,.532]];
        plate(stone,.759,1.227,1.063,slab,.325,.041);
        path(gold,[...slab,slab[0]].map(([x,y])=>[.759+x*.89,1.227+y*.89,1.086]),.029);
        for(let i=-1;i<=1;i++)path(brass,[[.759+i*.194,.765,1.103],[.759+i*.194,.888,1.112],[.821+i*.194,.928,1.109]],.019);
        badge(.759,1.296,1.131,.372);
        both(s=>orb('!ffb336',.759+s*.269,.78,1.092,.056));
      }else if(id==='seer'){
        rod(gold,[1,1.217,.577],[1.14,2.323,.577],.049);
        gem(gold,1.128,1.712,.671,.446,.579);
        crystal(1.128,1.712,.835,.366);
      }else{
        const x=1.17;
        rod(id==='grove'?wood:brass,[.937,.09,.524],[x,2.518,.498],.071,.086);
        for(let i=0;i<5;i++){
          const k=.581+i*.061;
          rod(i%2?leather:gilt,[.937+.233*k,.09+2.428*k,.51],[.94+.233*k,.151+2.428*k,.51],.106,.093,9);
        }
        rod(gold,[x,2.267,.51],[x,2.551,.499],.141,.19);
        if(id==='tidesage'){
          for (let i=-1;i<=1;i++) {
            rod(gold,[x,2.421,.514],[x+i*.325,2.62,.515],.068);
            rod(gold,[x+i*.325,2.599,.515],[x+i*.325,3.19-Math.abs(i)*.196,.523],.105,.009);
          }
        }else if(id==='grove'){
          both(s=>rod(bright,[x,2.473,.47],[x+s*.49,2.981,.49],.211,.013,6));
          orb('!efff9f',x,2.937,.537,.211);
        }else if(id==='oracle'){
          rod(gold,[x,2.507,.507],[x,2.833,.501],.101,.43);
          orb('!fff47f',x,2.845,.527,.292);
        }else if(id==='void'){
          const ring=Array.from({length:13},(_,i)=>[x+.433*sin(i*PI/6),2.725+.433*cos(i*PI/6),.591]);
          path(gold,ring,.045);star('!ff89fa',x,2.734,.709,.407);
        }else crystal(x,2.881,.523,.343);
      }
      joint=2;
      if(role==='healer') {
        const cover=[[-.291,.362],[.291,.362],[.291,-.362],[-.291,-.362]];
        plate(leather,-.866,1.252,.748,cover,.127,0);
        plate(ivory,-.866,1.252,.867,cover.map(([x,y])=>[x*.935,y*.913]),.119,0);
        plate(dark,-.866,1.252,.919,cover,.056,.019);
        rod(patina,[-1.119,.916,.86],[-1.119,1.581,.86],.09);
        cover.forEach(([x,y])=>stud(-.866+x*.835,1.252+y*.856,.923));
        star(gold,-.866,1.252,.944,.211,6);
        gem('!fff4bf',-.866,1.252,.994,.059,.119);
      }else if(id==='seer')star(gold,-.894,1.782,.75,.254);
      else gem('!'+glow,-.858,1.595,.69,.156,.262);
    }
    function golem(){
      loft(stone,[[.78,.794,.615],[1.28,1.06,.77],[1.89,1.14,.811],[2.34,.839,.616]],8);
      orb(dark,0,1.565,0,1.097,1.021,.786,7);
      orb(cloth,0,1.74,.341,.93,.828,.652,7);
      star(gold,0,1.731,.99,.596);
      crystal(0,1.731,1.055,.216);
      joint=1;
      orb(dark,0,2.689,0,.684,.587,.575,7);
      gem(bright,0,3.112,0,.355,.467);
      gem(gold,0,2.94,.537,.11,.234);
      both(s=>{
        path(gold,[[s*.02,2.858,.572],[s*.37,2.923,.523],[s*.613,2.744,.251]],.052);
        for(let j=0;j<3;j++)rod(iron,[s*.074,2.47-j*.079,.562],[s*(.496-j*.057),2.536-j*.079,.454],.043);
        plate('!fabfff',.266*s,2.672,.556,[[-s*.17,-.017],[s*.179,.113],[s*.15,-.07],[-s*.086,-.093]]);
        joint=s<0?2:3;
        for(let k=0;k<3;k++)gem(k===1?stone:gold,s*(.821+.241*k),2.479-k*.116,-.037,.264,.621);
        orb(cloth,s*1.012,2.19,.054,.646,.503,.646,6);
        loft(stone,[[1.933,.646,.62,s*1.012,.054],[2.158,.71,.716,s*1.012,.054],[2.51,.514,.547,s*1.012,.054]],8);
        loft(gold,[[2.025,.698,.679,s*1.012,.054],[2.096,.721,.704,s*1.012,.054]],8);
        star(gold,s*1.059,2.206,.658,.444);
        orb('422467',s*1.235,1.411,.31,.43,.611,.557,7);
        rod(gold,[s*1.217,1.2,.38],[s*1.217,1.323,.38],.49);
        orb(cloth,s*1.219,.951,.498,.552,.505,.566,6);
        for(let i=-1;i<=1;i++)gem('9972e0',s*1.196+i*.196,.915,1,.13,.267);
        joint=s<0?4:5;
        rod(dark,[s*.593,.189,0],[s*.455,1.044,0],.411,.344);
        orb('684096',s*.631,.251,.159,.504,.26,.569,6);
        for(let j=-1;j<=1;j++)gem(stone,s*.631+j*.243,.24,.604,.185,.212);
        joint=1;
      });
    }
    if(id==='golem') golem();
    else {
      body();head();
      if(heavy) shield();
      else if(assassin) knives();
      else if(role==='hunter') bow();
      else magic();
    }
    const result = new Float32Array(vertices);
    cache.set(key, result);
    return result;
  }
  return { build };
})();
