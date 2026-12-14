/* 原创低多边形棋子。Y 轴向上，正面朝 +Z。各组网格在绑定姿势下共享同一坐标系。 */
globalThis.MistFigures = (() => {
  const { sin, cos, PI } = Math;
  const tau = PI * 2;
  const gold = 'ffbe44', brass = 'c27328', steel = 'b8d5ef', ice = 'e1fbff', night = '19162b';
  const leather = '512839', ivory = 'fff1cd', wood = '8d462a', skin = 'ffa674';
  // 布料、亮面、暗面、魔力光、金属饰边
  const palettes = {
    ember: ['d51c24', 'ff5430', '78142c', 'ff9820', gold],
    wild: ['42852d', 'a2d843', '14462f', 'c0ff65', gold],
    astral: ['6131b1', 'aa60fb', '2b1756', 'ff8cff', gold],
    veil: ['286ac6', '75c9ff', '193978', '78faff', ice],
    stone: ['dd8119', 'ffbf2e', '554245', 'ffb136', 'f6d18c'],
    tide: ['029e99', '49e7c4', '0a4359', '71ffec', ivory],
  };
  const cache = new Map();
  const metallic = new Set([gold, brass, steel, ice, '52627b', '8396ad', 'f6d18c', 'ec8533', '9972e0']);
  const sub = (a, b) => a.map((v, i) => v - b[i]);
  const cross = ([a,b,c], [x,y,z]) => [b*z-c*y, c*x-a*z, a*y-b*x];
  const norm = v => { const d = Math.hypot(...v) || 1; return v.map(n => n / d); };

  function build(id) {
    if (cache.has(id)) return cache.get(id);
    const { role, faction } = MistData.units[id];
    const [cloth, bright, dark, glow, trim] = palettes[faction];
    const vertices = [];
    const heavy = role === 'guard';
    const assassin = role === 'blade';
    const dwarf = faction === 'stone';
    const mystic = ['mage','hex','healer'].includes(role);
    // 躯干、头、左右臂、左右腿、披风
    let joint = 0;
    const both = fn => { fn(-1); fn(1); };
    function triangle(c, a, b, d) {
      const n = norm(cross(sub(b,a), sub(d,a)));
      const color = parseInt(c.replace('!', ''), 16);
      const mat = c[0] === '!' ? 2 : c===skin ? 3 : metallic.has(c) ? 1 : 0;
      for (const v of [a,b,d]) vertices.push(...v, ...n, (color>>16)/255, ((color>>8)&255)/255, (color&255)/255, mat, joint);
    }
    function bridge(c, a, b) {
      for (let i=0; i<a.length; i++) {
        const k = (i+1)%a.length;
        triangle(c,a[i],a[k],b[k]);
        triangle(c,a[i],b[k],b[i]);
      }
    }
    function cap(c, ring, center) {
      ring.forEach((p,i) => triangle(c, center, p, ring[(i+1)%ring.length]));
    }
    // 截面依次为高度、横向半径、纵深半径、中心偏移。
    function loft(c, rows, sides=10) {
      let prev;
      for (const [y, w, d=w, x=0, z=0] of rows) {
        const ring = Array.from({length:sides}, (_,i) => {
          const a=(i+.5)*tau/sides;
          return [x+w*sin(a), y, z+d*cos(a)];
        });
        if (prev) bridge(c,prev,ring);
        if (!prev || y === rows[rows.length-1][0]) cap(c,ring,[x,y,z]);
        prev=ring;
      }
    }
    function orb(c,x,y,z,w,h=w,d=w,sides=9) {
      loft(c,[[-1,.32],[-.68,.82],[-.12,1],[.48,.93],[.86,.6],[1,.22]]
        .map(([a,b])=>[y+h*a,w*b,d*b,x,z]),sides);
    }
    function rod(c,a,b,r,end=r,sides=7) {
      const axis=norm(sub(b,a)), right=norm(cross(axis,Math.abs(axis[1])>.9?[1,0,0]:[0,1,0]));
      const up=cross(axis,right);
      const ring=(p,w)=>Array.from({length:sides},(_,i)=>p.map((v,k)=>v+w*(right[k]*cos(tau*i/sides)+up[k]*sin(tau*i/sides))));
      const start=ring(a,r), finish=ring(b,end);
      bridge(c,start,finish); cap(c,start,a);cap(c,finish,b);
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
    function badge(x,y,z,r) {
      if (faction==='wild') {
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
    function cape() {
      joint=6;
      const short=assassin||role==='hunter';
      loft(dark,[[short ? 0.55 : .22,.89,.24,-.11,-.83],[1,.75,.23,0,-.53],[1.86,.55,.2,0,-.32]]);
      loft(cloth,[[short ? 0.6 : .28,.91,.27,-.11,-.84],[1.04,.76,.253,0,-.55],[1.87,.58,.22,0,-.34]]);
      loft(trim,[[short ? 0.63 : .31,.88,.27,-.11,-.84],[short ? 0.7 : .38,.875,.27,-.1,-.8]]);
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
        if(heavy||assassin) orb(heavy?steel:dark,x,.33,z+.17,.26,.19,.22,7);
      });
      joint=0;
      const w=wide ? 0.65 : .53;
      loft(cloth,[[mystic ? 0.13 : .68,mystic ? 0.92 : w+.1,mystic ? 0.75 : .46],[1.09,w-.06,.4],[1.59,w,.46],[1.8,w-.08,.4]]);
      const hem=mystic ? 0.15 : .69;
      loft(trim,[[hem,mystic ? 0.93 : w+.11,mystic ? 0.76 : .47],[hem+.085,mystic ? 0.896 : w+.087,mystic ? 0.735 : .46]]);
      loft(leather,[[.94,w+.03,.47],[1.15,w+.02,.46]]);
      orb(gold,0,1.06,.475,.165,.135,.065);
      if(heavy||assassin)loft(heavy?(dwarf?'84747c':'52627b'):dark,[[1.15,w-.04,.46],[1.57,w+.09,.53],[1.73,w,.5]]);
      both(s=>rod(heavy?trim:leather,[s*.47,1.63,.3],[0,1.24,.48],.079,.06,5));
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
        orb(trim,s*.66,1.53,0,a,.19,a);
        orb(heavy?(dwarf?'766577':cloth):cloth,s*.66,1.64,0,a+.01,.235,a+.01,7);
        if(heavy) gem(trim,s*.67,1.64,.38,.086,.13);
        orb(mystic?skin:night,s*.86,1.15,.55,.21,.216,.21,8);
      });
    }
    function head() {
      joint=1;
      const visor=heavy&&id!=='stoneguard', covered=assassin||visor||id==='stonehex';
      const bearded=['grove','void','stonemed','stoneguard'].includes(id);
      const hair = {mistbow:ice,dancer:ice,tidesage:ivory,ranger:'a1321a',stoneguard:'c4521e',crusher:'b34115',tidebow:'392039'}[id]|| (bearded?ivory:'f8ac3c');
      const hood=assassin||['ranger','thorn','mistbow','seer','ashmed','grove','stonehex','stonemed'].includes(id);
      const shell=visor?(id==='warden'?'d37828':id==='sentinel'?steel:cloth):hood?cloth:id==='stoneguard'?'756975':hair;
      // 外壳、内衬和面部
      loft(shell,[[1.84,.6,.55],[2.01,.83,.78],[2.69,.89,.84],[3.02,.72,.7],[3.22,.43,.48],[3.26,.22,.26]],12);
      if(hood) {
        const bend=id==='shade'||id==='stonehex'?-.63:-.29;
        loft(cloth,[[2.79,.86,.81],[3.13,.65,.63,bend*.25,-.08],[3.39,.36,.4,bend*.65,-.25],[3.52,.012,.02,bend,-.6]]);
      }
      orb(covered?night:hair,0,2.355,.38,.745,.64,.55,12);
      orb(covered?'19182d':skin,0,2.328,.512,.665,.555,.49,12);
      if(hood||visor||id==='stoneguard') {
        const edging=(id==='mistbow'||id==='dancer')?ice:(assassin?dark:trim);
        both(s=>{
          const top=[0,2.994,.86],temple=[s*.57,2.73,.908];
          rod(edging,top,temple,.078,.08);
          rod(edging,temple,[s*.72,2.26,.694],.08,.066);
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
          orb('241724',x,2.378,.971,.085,.131,.043);
          orb('!ffffff',x-.017,2.422,1.016,.031,.036,.011);
          rod(leather,[x-s*.11,2.545,.984],[x+s*.12,2.595,.931],.034,.049);
          orb('f2825e',s*.42,2.22,.895,.09,.043,.028);
          rod(hair,[s*.585,2.8,.68],[s*.59,2.29,.8],.17,.05);
        }
        if (['dancer','cinder','crusher','oracle','mistbow','tidesage','seer','frost','ranger','ashmed'].includes(id)) {
          const length=id==='cinder'||id==='crusher'?3:4;
          for(let i=0;i<length;i++) orb(hair,s*(.64+.071*sin(i)),2.16-i*.203,.56,.133,.163,.122,7);
          gem(trim,s*.66,2.2-length*.2,.58,.087,.14);
        }
      });
      if(assassin||visor) {
        const mask=visor?shell:id==='dancer'?cloth:'302039';
        plate(mask,0,2.108,1.022,[[-.59,.135],[0,.235],[.59,.135],[.48,-.129],[0,-.298],[-.48,-.129]],.325,.135);
        if(visor) {
          for(let j=-2;j<=2;j++)rod(night,[j*.14,2.21,1.155-Math.abs(j)*.031],[j*.114,1.99,1.14-Math.abs(j)*.033],.036,.02);
          gem(trim,0,2.587,1.022,.099,.261);
        }
      } else if(bearded) {
        both(s=>{
          rod(hair,[s*.3,2.12,.865],[s*.19,1.49,.757],.285,.05);
          rod(hair,[0,2.18,1.006],[s*.47,2.075,.97],.136,.056);
        });
        rod(hair,[0,2.01,.93],[0,1.278,.809],.31,.02);
        orb(skin,0,2.218,1.035,.151,.103,.134);
      } else if(!covered) {
        path('893236',[[-.09,2.14,.963],[0,2.129,.969],[.09,role==='healer'?2.183:2.145,.962]],.016);
        if(!hood)both(s=>rod(hair,[.09,2.855,.775],[s*.57,2.613,.904],.206,.052));
      }
      switch(id) {
        case 'warden':
          loft(gold,[[2.745,.89,.87],[2.894,.846,.83]]);
          rod(brass,[0,3,0],[0,3.45,.12],.236,.16);
          rod('fa2a24',[0,3.45,.15],[-.55,3.53,-.29],.246,.29);
          rod(cloth,[-.54,3.53,-.29],[-1.02,2.764,-.65],.29,.02);
          break;
        case 'ranger': feather(-.55,2.84,.22,-1,steel); break;
        case 'dancer':
          rod(trim,[0,3.02,-.45],[-.39,3.49,-.36],.215,.18);
          rod(ice,[-.39,3.51,-.36],[-1.03,3.44,-.72],.236,.279);
          rod(ice,[-1.03,3.44,-.72],[-1.381,2.776,-.9],.28,.009);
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
          orb(ivory,0,3.116,.781,.328,.28,.117);
          rod(cloth,[-.178,3.14,.909],[.178,3.14,.909],.055);
          rod(cloth,[0,2.964,.909],[0,3.313,.909],.055);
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
      if(id==='tideguard'){
        for(let i=-2;i<=2;i++)rod('ebb185',[.77,.72,1.113],[.77+i*.19,1.64-Math.abs(i)*.077,1.142],.023,.051);
        orb('!'+glow,.77,.949,1.178,.183);
      }else badge(.77,1.155,1.21,.419);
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
        const high=id==='cinder', x=.884*s, y=high?1.305:1.145;
        const profile=high?[[0,0],[.308,0],[.579,.683],[.412,1.109],[.291,.662]] :
          [[.036,.12],[.324,.004],[.57,-.294],[.652,-.873],[.392,-.471],[.156,-.284]];
        rod(gold,[x-.172*s,y-.126,.705],[x+.215*s,y+.174,.705],.067);
        plate(id==='crusher'?'51425a':id==='cinder'?gold:steel,x,y,.818,profile.map(([a,b])=>[a*s,b]),.127,.102);
        const edge=high?[[.26,.09],[.556,.682],[.412,1.109]]:[[.097,.107],[.34,0],[.576,-.29],[.652,-.87]];
        path('!'+glow,edge.map(([u,v])=>[x+s*u,y+v,.837]),.052);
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
      if(id==='ashmed'){
        orb('e21934',.94,1.414,.82,.372,.373,.32);
        rod(gold,[.94,1.649,.83],[.94,1.926,.83],.145);
        star('!fff496',.94,1.458,1.139,.18);
      }else if(id==='stonehex'){
        plate('776477',.759,1.227,1.063,[[-.436,-.666],[.436,-.666],[.434,.532],[0,.81],[-.436,.532]],.325,.041);
        badge(.759,1.296,1.131,.372);
        both(s=>orb('!ffb336',.759+s*.269,.78,1.092,.056));
      }else if(id==='seer'){
        rod(gold,[1,1.217,.577],[1.14,2.323,.577],.049);
        gem(gold,1.128,1.712,.671,.446,.579);
        crystal(1.128,1.712,.835,.366);
      }else{
        const x=1.17;
        rod(id==='grove'?wood:brass,[.937,.09,.524],[x,2.518,.498],.071,.086);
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
        orb(dark,-.866,1.256,.75,.301,.326,.164);
        rod('!fff4bf',[-1.046,1.267,.917],[-.686,1.267,.917],.064);
        rod('!fff4bf',[-.866,1.084,.92],[-.866,1.449,.92],.064);
      }else if(id==='seer')star(gold,-.894,1.782,.75,.254);
      else gem('!'+glow,-.858,1.595,.69,.156,.262);
    }
    function golem(){
      orb(dark,0,1.565,0,1.097,1.021,.786,7);
      orb(cloth,0,1.74,.341,.93,.828,.652,7);
      star(gold,0,1.731,.99,.596);
      crystal(0,1.731,1.055,.216);
      joint=1;
      orb(dark,0,2.689,0,.684,.587,.575,7);
      gem(bright,0,3.112,0,.355,.467);
      both(s=>{
        plate('!fabfff',.266*s,2.672,.556,[[-s*.17,-.017],[s*.179,.113],[s*.15,-.07],[-s*.086,-.093]]);
        joint=s<0?2:3;
        orb(cloth,s*1.012,2.19,.054,.646,.503,.646,6);
        star(gold,s*1.059,2.206,.658,.444);
        orb('422467',s*1.235,1.411,.31,.43,.611,.557,7);
        rod(gold,[s*1.217,1.2,.38],[s*1.217,1.323,.38],.49);
        orb(cloth,s*1.219,.951,.498,.552,.505,.566,6);
        for(let i=-1;i<=1;i++)gem('9972e0',s*1.196+i*.196,.915,1,.13,.267);
        joint=s<0?4:5;
        rod(dark,[s*.593,.189,0],[s*.455,1.044,0],.411,.344);
        orb('684096',s*.631,.251,.159,.504,.26,.569,6);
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
    cache.set(id, result);
    return result;
  }
  return { build };
})();
