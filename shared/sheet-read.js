/* 엑셀(.xlsx)과 워드(.docx)에서 표를 읽습니다. 읽기만 하고 고치지 않습니다.
   압축을 푼 글(XML)만 받는 순수 계산이라 화면이 없어도 시험할 수 있습니다.
   돌려주는 모양은 HwpRead·TeskHwpx.readTables 와 같습니다: [{title, rows:[[글자,…],…]}], 합친 칸은 차지하는 자리마다 같은 글자.
   엑셀은 날짜를 숫자(46087)로 담아 두므로 칸 모양을 보고 '2026-03-05' 로 바꿉니다. */
(function(root,factory){if(typeof module==='object'&&module.exports)module.exports=factory();else root.SheetRead=factory();})(typeof window!=='undefined'?window:globalThis,function(){
'use strict';
const plain=s=>String(s).replace(/<[^>]+>/g,'').replace(/&#x([0-9a-f]+);/gi,(_,x)=>String.fromCodePoint(parseInt(x,16))).replace(/&#(\d+);/g,(_,x)=>String.fromCodePoint(+x)).replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&quot;/g,'"').replace(/&apos;/g,"'").replace(/&amp;/g,'&');
const attr=(tag,k)=>(tag.match(new RegExp('(?:^|\\s)'+k+'="([^"]*)"'))||[])[1];
const blocks=(xml,n)=>[...String(xml||'').matchAll(new RegExp('<'+n+'(\\s[^>]*?)?(?:/>|>([\\s\\S]*?)</'+n+'>)','g'))].map(m=>({a:m[1]||'',in:m[2]||''}));
const runs=xml=>plain([...String(xml).replace(/<rPh[\s\S]*?<\/rPh>/g,'').matchAll(/<t(?:\s[^>]*)?>([\s\S]*?)<\/t>/g)].map(m=>m[1]).join(''));
const MAX_ROW=3000,MAX_COL=80;

/* ── 엑셀 ── */
const DATE_IDS=new Set([14,15,16,17,22,27,28,29,30,31,34,35,36,50,51,52,53,54,55,56,57,58]);
/* 칸 모양마다 날짜인가 */
function dateStyles(xml){
 const own=new Map(blocks((String(xml||'').match(/<numFmts[\s\S]*?<\/numFmts>/)||[''])[0],'numFmt').map(f=>[+attr(f.a,'numFmtId'),plain(attr(f.a,'formatCode')||'')]));
 return blocks((String(xml||'').match(/<cellXfs[\s\S]*?<\/cellXfs>/)||[''])[0],'xf').map(x=>{const id=+attr(x.a,'numFmtId')||0,code=(own.get(id)||'').replace(/"[^"]*"|\\.|\[[^\]]*\]/g,'');
  return DATE_IDS.has(id)||/[yd]/i.test(code)||/m/i.test(code)&&!/[hs]/i.test(code);});
}
const serial=(n,mac)=>new Date(Date.UTC(1899,11,30)+(Math.floor(n)+(mac?1462:0))*86400000).toISOString().slice(0,10);
const at=ref=>{const m=String(ref||'').match(/^([A-Z]+)(\d+)$/);if(!m)return null;let c=0;for(const x of m[1])c=c*26+x.charCodeAt(0)-64;return [+m[2]-1,c-1];};
function sheet(xml,shared,styles,mac){
 const rows=[];let auto=0;
 for(const r of blocks((String(xml).match(/<sheetData[\s\S]*?<\/sheetData>/)||[''])[0],'row')){
  const ri=attr(r.a,'r')?+attr(r.a,'r')-1:auto;auto=ri+1;if(ri>=MAX_ROW)break;let ci=0;
  for(const c of blocks(r.in,'c')){
   const p=at(attr(c.a,'r')),col=p?p[1]:ci;ci=col+1;if(col>=MAX_COL)continue;
   const t=attr(c.a,'t'),v=plain((c.in.match(/<v[^>]*>([\s\S]*?)<\/v>/)||[])[1]??'');
   let s=t==='s'?shared[+v]??'':t==='inlineStr'?runs(c.in):v;
   if((!t||t==='n')&&v!==''&&styles[+attr(c.a,'s')||0]&&+v>=1&&+v<200000)s=serial(+v,mac);
   if(s!=='')(rows[ri]||=[])[col]=String(s).trim();
  }
 }
 // 합친 칸
 for(const m of blocks(xml,'mergeCell')){
  const [a,b]=(attr(m.a,'ref')||'').split(':').map(at);if(!a||!b)continue;const v=rows[a[0]]?.[a[1]];if(!v)continue;
  for(let i=a[0];i<=Math.min(b[0],MAX_ROW-1);i++)for(let j=a[1];j<=Math.min(b[1],MAX_COL-1);j++)(rows[i]||=[])[j]=v;
 }
 const wide=rows.reduce((n,r)=>Math.max(n,r?r.length:0),0);
 return Array.from(rows,r=>Array.from({length:wide},(_,i)=>r?.[i]??'')).filter(r=>r.some(Boolean));
}
/* get(이름) → 그 파일의 글(없으면 ''), names = 압축 안의 파일 이름들 */
async function xlsx(names,get){
 const book=await get('xl/workbook.xml'),shared=blocks(await get('xl/sharedStrings.xml'),'si').map(s=>runs(s.in)),styles=dateStyles(await get('xl/styles.xml')),mac=/date1904="(1|true)"/.test(book);
 const rel=new Map(blocks(await get('xl/_rels/workbook.xml.rels'),'Relationship').map(r=>[attr(r.a,'Id'),String(attr(r.a,'Target')||'').replace(/^\/?(xl\/)?/,'xl/')]));
 let list=blocks(book,'sheet').filter(s=>!attr(s.a,'state')||attr(s.a,'state')==='visible').map(s=>({title:plain(attr(s.a,'name')||''),path:rel.get(attr(s.a,'r:id'))})).filter(s=>s.path&&names.includes(s.path));
 if(!list.length)list=names.filter(n=>/^xl\/worksheets\/sheet\d+\.xml$/.test(n)).sort((a,b)=>a.localeCompare(b,undefined,{numeric:true})).map(path=>({title:'',path}));
 const out=[];for(const s of list.slice(0,30)){const rows=sheet(await get(s.path),shared,styles,mac);if(rows.length)out.push({title:s.title,rows});}
 return out;
}

/* ── 워드 ── 표 안에 든 표는 바깥 칸의 글로 본다 */
function docx(xml){
 const out=[],stack=[];let para='',before=[],m;const re=/<(\/?)w:(tbl|tr|tc|p|t|tab|br|gridSpan|vMerge)(\s[^>]*?)?(\/?)>([^<]*)/g;
 while((m=re.exec(String(xml||'')))){
  const [,close,tag,a='',self,rest]=m,top=stack[0];
  if(tag==='t'&&!close&&!self)para+=plain(rest);else if((tag==='tab'||tag==='br')&&!close)para+=' ';
  else if(tag==='p'&&close){const s=para.trim();para='';if(!s)continue;if(top?.cell)top.cell.text.push(s);else if(!top)before=[...before.slice(-3),s];}
  else if(tag==='tbl'){if(!close){stack.push({title:stack.length?'':before.join('\n'),rows:[],cell:null});if(stack.length===1)before=[];}else{const t=stack.pop();if(!stack.length&&t)out.push({title:t.title,rows:t.rows.map(r=>r.map(c=>c.text.join('\n')))});}}
  else if(stack.length===1&&!self){
   if(tag==='tr'&&!close)top.rows.push([]);
   else if(tag==='tc'&&!close){top.cell={text:[],span:1,merge:''};}
   else if(tag==='tc'&&close&&top.cell){const row=top.rows[top.rows.length-1],up=top.rows[top.rows.length-2]?.[row.length],c=top.cell.merge==='continue'&&up?up:top.cell;for(let i=0;i<top.cell.span;i++)row.push(c);top.cell=null;}
  }else if(stack.length===1&&self&&top.cell){if(tag==='gridSpan')top.cell.span=Math.min(MAX_COL,+attr(a,'w:val')||1);if(tag==='vMerge')top.cell.merge=attr(a,'w:val')||'continue';}
 }
 return out.filter(t=>t.rows.length);
}
return {xlsx,docx,dateStyles,serial};
});
