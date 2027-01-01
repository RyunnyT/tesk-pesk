/* 친구 관계 한눈에: 지도 자리, 친한 무리, 살펴볼 아이와 그 까닭, 모둠 추천, 지난 조사와 달라진 점.
   셈만 한다(화면·저장 없음). 지명 계산은 peer-relations.js, 조사 답은 peer-survey.js.
   여기서 나온 말은 선생님 화면에만 쓴다. 학생 화면과 학생부 문장에는 쓰지 않는다. */
(function(root,factory){
 if(typeof module==='object'&&module.exports)module.exports=factory(require('./peer-survey.js'),require('./class-tools-core.js'));
 else root.PeerMap=factory(root.PeerSurvey,root.ClassToolsCore);
})(typeof window!=='undefined'?window:globalThis,function(S,T){
'use strict';
/* 또래 지위는 성격이 아니라 이번 조사에서 본 모습으로만 적는다 */
const NOW={popular:'함께하고 싶어 하는 친구가 많아요',average:'친구들과 고르게 지내고 있어요',neglected:'이 아이를 고른 친구가 적어요. 눈에 잘 띄지 않을 수 있어요',rejected:'불편한 일이 있었다고 답한 친구가 많은 때예요',controversial:'좋아하는 친구도, 불편했던 친구도 많아요',insufficient:'답한 친구가 적어서 아직 알 수 없어요'};
const QUICK=[['great','아주 잘 지냄'],['good','잘 지냄'],['fine','보통'],['watch','살펴봄'],['help','도움 필요']];
/* 불편한 일을 짧게 */
const SHORT=['놀림·나쁜 말','빼놓음','때리거나 밂','물건','놀이 규칙·약속','온라인','서먹함'];
const shortWhat=t=>(t?.what||[]).map(w=>SHORT[S.TROUBLE.indexOf(w)]).filter(Boolean);
const key=(a,b)=>a<b?a+'-'+b:b+'-'+a;
const mean=l=>l.length?l.reduce((a,b)=>a+b,0)/l.length:0;

/* ── 두 아이 사이 ── kind: both 서로 고름 · one 한쪽만 · bad 불편한 일 */
function links(res){
 const out=[];res.students.forEach(s=>s.relations.forEach(r=>{if(r.peer<=s.num)return;
  const pos=['study','play','support','leader','positive'],o=r.out.some(k=>pos.includes(k)),i=r.inc.some(k=>pos.includes(k)),bad=r.out.includes('discomfort')||r.inc.includes('discomfort');
  const l={a:s.num,b:r.peer,both:o&&i,close:r.out.some(k=>['play','support','positive'].includes(k))&&r.inc.some(k=>['play','support','positive'].includes(k)),one:o!==i,wish:r.out.includes('aspire')&&r.inc.includes('aspire'),bad};
  l.kind=bad?'bad':l.both?'both':'one';out.push(l);}));
 return out;
}
/* 겹치는 무리를 하나로: 합친 뒤에도 서로 고른 사이가 6할은 되어야 한다 */
function circles(res,L){
 const near=new Set(L.filter(l=>l.close).map(l=>key(l.a,l.b))),tight=g=>{let n=0,t=0;g.forEach((a,i)=>g.slice(i+1).forEach(b=>{t++;if(near.has(key(a,b)))n++;}));return t?n/t:0;};
 const list=res.groups.map(g=>[...g]);
 for(let again=true;again;){again=false;
  outer:for(let i=0;i<list.length;i++)for(let j=i+1;j<list.length;j++){const u=[...new Set([...list[i],...list[j]])];if(u.length-list[j].length<list[i].length&&tight(u)>=.6){list[i]=u;list.splice(j,1);again=true;break outer;}}
 }
 return list.map(g=>g.sort((a,b)=>a-b)).sort((a,b)=>b.length-a.length||a[0]-b[0]);
}
/* 지도 자리: 서로 고른 아이끼리 가까이. 같은 자료면 늘 같은 자리 */
function layout(nums,L,W=720,H=470,pad=[46,30]){
 const n=nums.length,p=new Map(nums.map((x,i)=>[x,{x:Math.cos(i/n*6.283)*200+(i%3)*7,y:Math.sin(i/n*6.283)*200+(i%2)*9}]));if(!n)return p;
 const pull=L.filter(l=>l.kind!=='bad'),k=95;
 for(let t=0;t<320;t++){const heat=26*(1-t/320)+.4,f=new Map(nums.map(x=>[x,{x:0,y:0}]));
  for(let i=0;i<n;i++)for(let j=i+1;j<n;j++){const a=p.get(nums[i]),b=p.get(nums[j]),dx=a.x-b.x,dy=a.y-b.y,d=Math.max(6,Math.hypot(dx,dy)),r=k*k/d/d;const A=f.get(nums[i]),B=f.get(nums[j]);A.x+=dx*r;A.y+=dy*r;B.x-=dx*r;B.y-=dy*r;}
  pull.forEach(l=>{const a=p.get(l.a),b=p.get(l.b),dx=a.x-b.x,dy=a.y-b.y,d=Math.max(1,Math.hypot(dx,dy)),r=d/k*(l.close?1:l.both?.5:.07),A=f.get(l.a),B=f.get(l.b);A.x-=dx*r;A.y-=dy*r;B.x+=dx*r;B.y+=dy*r;});
  nums.forEach(x=>{const a=p.get(x),v=f.get(x);v.x-=a.x*.16;v.y-=a.y*.2;const d=Math.max(1,Math.hypot(v.x,v.y)),m=Math.min(d,heat);a.x+=v.x/d*m;a.y+=v.y/d*m;});}
 const all=[...p.values()],x0=Math.min(...all.map(a=>a.x)),x1=Math.max(...all.map(a=>a.x)),y0=Math.min(...all.map(a=>a.y)),y1=Math.max(...all.map(a=>a.y));
 all.forEach(a=>{a.x=pad[0]+(x1>x0?(a.x-x0)/(x1-x0):.5)*(W-2*pad[0]);a.y=pad[1]+(y1>y0?(a.y-y0)/(y1-y0):.5)*(H-2*pad[1]);});
 // 이름이 겹치지 않게 조금씩 민다
 const gx=70,gy=44;for(let t=0;t<120;t++){let hit=false;for(let i=0;i<n;i++)for(let j=i+1;j<n;j++){const a=all[i],b=all[j],dx=b.x-a.x,dy=b.y-a.y,ox=gx-Math.abs(dx),oy=gy-Math.abs(dy);if(ox<=0||oy<=0)continue;hit=true;if(ox/gx<oy/gy){const m=ox/2*(dx<0?-1:1);a.x-=m;b.x+=m;}else{const m=oy/2*(dy<0?-1:1);a.y-=m;b.y+=m;}}
  all.forEach(a=>{a.x=Math.max(pad[0],Math.min(W-pad[0],a.x));a.y=Math.max(pad[1],Math.min(H-pad[1],a.y));});if(!hit)break;}
 return p;
}

/* ── 살펴볼 아이 ── c={res, rows, distance, obs(교사 관찰 짝), flags(번호)→[신호], quick(번호)→상태, today} */
const lonely=r=>r.leftOut>=3||r.belonging===1;
function gap(s,r){
 if(!s||s.posIn==null)return '';
 if(lonely(r)&&s.close.length)return '친구들이 서로 고른 아이인데, 스스로는 혼자라고 느낀다고 답했어요';
 if(s.submitted&&s.isolated&&r.belonging>=3&&!(r.leftOut>=2))return '이 아이를 고른 친구가 없는데, 스스로는 괜찮다고 답했어요';
 return '';
}
function overview(c){
 const L=links(c.res),row=new Map(c.rows.map(r=>[Number(r.studentNum),r])),care=[],first=[],asks=[],mixed=[],tense=[];
 const enough=c.res.reporters>=5;
 c.res.students.forEach(s=>{
  const raw=row.get(s.num),r=S.reflection(raw?.reflection),why=[];let w=0;const put=(n,t)=>{w+=n;why.push(t);};
  if(enough){
   if(s.isolated)put(3,'이 아이를 고른 친구가 없어요');
   else if(s.status==='neglected')put(2,'이 아이를 고른 친구가 적어요');
   else if(!s.close.length&&s.submitted&&s.posOut)put(1,'스스로 고른 친구는 있지만 서로 고른 친구가 없어요');
   if(s.status==='rejected')put(2,'불편한 일이 있었다고 답한 친구가 '+s.negIn+'명이에요');
   if(s.status==='controversial'||s.negIn>=2&&s.posIn>=Math.max(3,Math.ceil(c.res.means.pos)))mixed.push({num:s.num,pos:s.posIn,neg:s.negIn});
  }
  const g=gap(s,r);if(g)put(2,g);else{if(r.leftOut>=3)put(2,'혼자 남는 일이 잦다고 답했어요');if(r.belonging===1)put(2,'반의 한 사람으로 받아들여진다고 느끼지 못해요');}
  if(r.friendHelp===1&&r.adultHelp===1)put(2,'도움을 청할 친구도 어른도 없다고 답했어요');
  const d=c.distance?.students.get(s.num);if(d?.z!=null&&d.z<=-1.5&&d.receivedMean<2.8)put(1,'마음거리를 멀게 답한 친구가 많아요');
  const q=c.quick?.(s.num);if(q==='help')put(3,'선생님이 「도움 필요」로 표시했어요');else if(q==='watch')put(1,'선생님이 「살펴봄」으로 표시했어요');
  if(w>=2)care.push({num:s.num,weight:w,why});
  const T2=raw?.trouble||{},bad=Object.entries(T2).filter(([,t])=>S.urgent(t));
  bad.forEach(([n,t])=>first.push({num:s.num,peer:Number(n),text:[shortWhat(t).join(', '),t.often].filter(Boolean).join(' · ')}));
  (c.flags?.(s.num)||[]).forEach(f=>first.push({num:s.num,text:f.label}));
  const help=[r.request&&r.request!=='지금은 괜찮아요'?r.request:'',...Object.values(T2).map(t=>t.help&&t.help!==S.HELP[0]?t.help:'')].filter(Boolean);
  if(help.length)asks.push({num:s.num,text:[...new Set(help)]});
 });
 /* 불편한 사이: 아이가 답한 것과 선생님이 본 다툼을 짝으로 모은다 */
 const P=new Map(),pair=(a,b)=>P.get(key(a,b))||P.set(key(a,b),{a:Math.min(a,b),b:Math.max(a,b),from:[],why:[],seen:0,last:'',often:''}).get(key(a,b));
 c.rows.forEach(r=>(r.categories?.discomfort||[]).forEach(n=>{const a=Number(r.studentNum),b=Number(n);if(a===b||!c.res.students.has(a)||!c.res.students.has(b))return;const p=pair(a,b);if(!p.from.includes(a))p.from.push(a);const t=r.trouble?.[b];if(t){p.why.push(...shortWhat(t));if(S.urgent(t))p.urgent=true;if(S.OFTEN.indexOf(t.often)>S.OFTEN.indexOf(p.often))p.often=t.often;}}));
 (c.obs||[]).filter(o=>o.negative).forEach(o=>{if(!c.res.students.has(o.a)||!c.res.students.has(o.b))return;const p=pair(o.a,o.b);p.seen=o.negative;p.last=o.last;});
 const recent=d=>!!d&&!!c.today&&(Date.parse(c.today)-Date.parse(d))/864e5<=60;
 P.forEach(p=>{p.why=[...new Set(p.why)];p.level=p.urgent||p.from.length===2||recent(p.last)?3:p.from.length?2:1;tense.push(p);});
 tense.sort((a,b)=>b.level-a.level||b.seen-a.seen||a.a-b.a);
 return {links:L,circles:circles(c.res,L),care:care.sort((a,b)=>b.weight-a.weight||a.num-b.num),first,asks,mixed:mixed.sort((a,b)=>b.neg-a.neg),tense,enough};
}

/* ── 모둠 추천 ──
   1 불편한 사이는 다른 모둠  2 혼자인 아이 곁에 친하거나 서로 친해지고 싶은 친구 한 명  3 친한 무리가 한 모둠에 몰리지 않게  4 이끄는 아이는 고르게  5 지난 모둠과 다르게 */
function team(c,rnd=Math.random){
 const nums=[...c.nums],sz=T.sizes(nums.length,{mode:c.mode,value:c.value});if(!sz.length)return {groups:[],notes:[],clash:[]};
 const far=new Map((c.tense||[]).map(p=>[key(p.a,p.b),p.level]));(c.apart||[]).forEach(([a,b])=>far.set(key(a,b),3));
 const good=new Map();(c.links||[]).forEach(l=>{const k=key(l.a,l.b);if(far.has(k))return;if(l.close||l.both)good.set(k,'서로 고른 친구');else if(l.wish)good.set(k,'서로 친해지고 싶은 친구');});
 (c.warm||[]).forEach(([a,b])=>{const k=key(a,b);if(!far.has(k)&&!good.has(k))good.set(k,'함께하고 싶어 하는 친구');});
 const alone=new Set(c.alone||[]),lead=new Set(c.leaders||[]),seen=new Set(T.pairs((c.last||[]).map(g=>g.map(Number))).map(p=>p.replace('|','-')));
 const inC=(c.circles||[]).map(g=>new Set(g)),even=lead.size/sz.length;
 const cost=g=>{let s=0;for(let i=0;i<g.length;i++)for(let j=i+1;j<g.length;j++){const k=key(g[i],g[j]);s+=(far.get(k)||0)**2*400+(seen.has(k)?1:0);}
  g.forEach(n=>{if(alone.has(n)&&!g.some(m=>m!==n&&good.has(key(n,m))))s+=[...good.keys()].some(k=>k.split('-').map(Number).includes(n))?90:0;});
  inC.forEach(z=>{const k=g.filter(n=>z.has(n)).length;if(k>2)s+=(k-2)**2*22;});return s+(g.filter(n=>lead.has(n)).length-even)**2*12;};
 let best=null,low=Infinity;
 for(let t=0;t<14&&low>0;t++){const l=T.shuffle(nums,rnd);let i=0;const G=sz.map(k=>l.slice(i,i+=k)),C=G.map(cost);
  for(let s=0;s<1400;s++){const a=Math.floor(rnd()*G.length),b=Math.floor(rnd()*G.length);if(a===b)continue;const x=Math.floor(rnd()*G[a].length),y=Math.floor(rnd()*G[b].length),was=C[a]+C[b];[G[a][x],G[b][y]]=[G[b][y],G[a][x]];const ca=cost(G[a]),cb=cost(G[b]);if(ca+cb<=was){C[a]=ca;C[b]=cb;}else [G[a][x],G[b][y]]=[G[b][y],G[a][x]];}
  const sum=C.reduce((p,q)=>p+q,0);if(sum<low){low=sum;best=G.map(g=>[...g]);}}
 const groups=best.map(g=>g.sort((a,b)=>a-b));return {groups,...explain({...c,far,good},groups)};
}
/* 짠 모둠의 까닭. 손으로 바꾼 뒤에도 다시 부른다 */
function explain(c,groups){
 const far=c.far||new Map([...(c.tense||[]).map(p=>[key(p.a,p.b),p.level]),...(c.apart||[]).map(([a,b])=>[key(a,b),3])]),notes=[],clash=[];
 let good=c.good;if(!good){good=new Map();(c.links||[]).forEach(l=>{const k=key(l.a,l.b);if(far.has(k))return;if(l.close||l.both)good.set(k,'서로 고른 친구');else if(l.wish)good.set(k,'서로 친해지고 싶은 친구');});(c.warm||[]).forEach(([a,b])=>{const k=key(a,b);if(!far.has(k)&&!good.has(k))good.set(k,'함께하고 싶어 하는 친구');});}
 groups.forEach((g,i)=>{for(let x=0;x<g.length;x++)for(let y=x+1;y<g.length;y++)if(far.has(key(g[x],g[y])))clash.push({group:i,a:g[x],b:g[y]});
  g.filter(n=>(c.alone||[]).includes(n)).forEach(n=>{const m=g.find(m=>m!==n&&good.has(key(n,m)));if(m)notes.push({group:i,num:n,peer:m,why:good.get(key(n,m))});});});
 return {notes,clash};
}

/* ── 지난 조사와 달라진 점 ── now·was = {res,row} (한 아이). 좋아진 것과 더 볼 것을 쉬운 말로 */
const LINE={belonging:['반의 한 사람으로 받아들여진다고 느끼는 때가 늘었어요','반의 한 사람으로 받아들여진다고 느끼는 때가 줄었어요'],voice:['생각을 편하게 말하는 때가 늘었어요','생각을 편하게 말하는 때가 줄었어요'],friendHelp:['도움을 청할 친구가 있다고 느끼는 때가 늘었어요','도움을 청할 친구가 있다고 느끼는 때가 줄었어요'],adultHelp:['찾아갈 어른이 있다고 느끼는 때가 늘었어요','찾아갈 어른이 있다고 느끼는 때가 줄었어요'],boundaries:['싫다는 말을 존중받는 때가 늘었어요','싫다는 말을 존중받는 때가 줄었어요'],repair:['다툰 뒤 이야기로 푸는 때가 늘었어요','다툰 뒤 이야기로 푸는 때가 줄었어요'],leftOut:['혼자 남는 일이 줄었어요','혼자 남는 일이 늘었어요']};
function change(num,now,was,nameOf){
 const a=now.res.students.get(num),b=was.res.students.get(num),up=[],down=[],note=[];if(!a||!b)return {up,down,note};
 const sent=now.row&&was.row,names=l=>l.map(nameOf).join(', ');
 if(sent){
  const add=a.close.filter(n=>!b.close.includes(n)),gone=b.close.filter(n=>!a.close.includes(n)&&now.res.students.get(n)?.submitted);
  if(add.length)up.push('서로 고른 친구가 새로 생겼어요: '+names(add));if(gone.length)down.push('이번에는 서로 고르지 않은 친구: '+names(gone));
  const x=S.reflection(now.row.reflection),y=S.reflection(was.row.reflection);
  Object.entries(LINE).forEach(([k,[good,bad]])=>{if(x[k]==null||y[k]==null||x[k]===y[k])return;const better=(x[k]>y[k])!==(k==='leftOut');(better?up:down).push(better?good:bad);});
 }else note.push('두 조사 모두에 답하지 않아서 스스로 답한 것은 견주지 않았어요.');
 if(now.res.reporters>=5&&was.res.reporters>=5){
  /* 조사마다 고를 수 있는 수와 답한 사람이 달라서, 반 평균과의 차이로만 본다 */
  const r=(s,res)=>s.posIn-res.means.pos,d=r(a,now.res)-r(b,was.res);if(d>=1.5)up.push('함께하고 싶다고 고른 친구가 늘었어요');else if(d<=-1.5)down.push('함께하고 싶다고 고른 친구가 줄었어요');
  if(b.negIn>=2&&a.negIn<b.negIn-1)up.push('불편한 일이 있었다고 답한 친구가 줄었어요');else if(a.negIn>=2&&a.negIn>b.negIn+1)down.push('불편한 일이 있었다고 답한 친구가 늘었어요');
 }else note.push('답한 친구가 5명보다 적은 조사가 있어서 받은 수는 견주지 않았어요.');
 return {up,down,note};
}
return {NOW,QUICK,SHORT,shortWhat,links,circles,layout,overview,gap,team,explain,change,key,mean};
});
