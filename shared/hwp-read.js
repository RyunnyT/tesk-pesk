/* 옛 한글 파일(.hwp, 한글 5.0 형식)에서 글과 표를 읽습니다. 읽기만 하고 고치지는 않습니다(양식을 채워 새 파일로 쓰는 것은 hwp-form.js).
   .hwp 는 작은 파일 여러 개를 담은 묶음(CFB)이고, BodyText/Section0… 에 글이 압축되어 있습니다.
   read(ArrayBuffer) → {text, tables:[{title, rows:[[글자,…],…]}]}
   표 모양은 TeskHwpx.readTables 와 같습니다: 합친 칸은 차지하는 자리마다 같은 글자, title 은 앞 표와 이 표 사이의 문단들.
   saved(ArrayBuffer) → 마지막으로 저장한 때(Date) 또는 null
   암호가 걸린 파일과 배포용 문서는 읽을 수 없어 오류로 알립니다. */
(function(root,factory){if(typeof module==='object'&&module.exports)module.exports=factory();else root.HwpRead=factory();})(typeof window!=='undefined'?window:globalThis,function(){
'use strict';
const LIMIT=80*1024*1024,END=0xFFFFFFFE;
const BAD='한글 파일을 읽지 못했어요. 한글에서 「다른 이름으로 저장 → HWPX」로 바꿔 올려 주세요.';
/* ── 묶음 파일(CFB) ── */
function openCfb(buffer){
 const v=new DataView(buffer),u8=new Uint8Array(buffer);
 if(u8.length<512||v.getUint32(0,true)!==0xE011CFD0||v.getUint32(4,true)!==0xE11AB1A1)throw new Error('한글 5.0(HWP) 파일이 아니에요.');
 const size=1<<v.getUint16(30,true),mini=1<<v.getUint16(32,true),cutoff=v.getUint32(56,true),per=size/4,at=s=>(s+1)*size;
 const max=Math.ceil(u8.length/size)+1,fatSectors=[];
 for(let i=0;i<109;i++){const s=v.getUint32(76+i*4,true);if(s<END-1)fatSectors.push(s);}
 for(let s=v.getUint32(68,true),n=0;s<END-1&&n<max;n++){for(let i=0;i<per-1;i++){const x=v.getUint32(at(s)+i*4,true);if(x<END-1)fatSectors.push(x);}s=v.getUint32(at(s)+(per-1)*4,true);}
 const fat=[];fatSectors.forEach(s=>{for(let i=0;i<per;i++){const o=at(s)+i*4;fat.push(o+4<=u8.length?v.getUint32(o,true):END);}});
 const chain=(start,table)=>{const out=[];for(let s=start;s<END-1&&out.length<=table.length;s=table[s]??END)out.push(s);return out;};
 const join=(parts,len)=>{const n=parts.reduce((a,p)=>a+p.length,0),out=new Uint8Array(n);let o=0;parts.forEach(p=>{out.set(p,o);o+=p.length;});return len==null?out:out.subarray(0,len);};
 const big=(start,len)=>join(chain(start,fat).map(s=>u8.subarray(at(s),at(s)+size)),len);
 const dir=big(v.getUint32(48,true)),dv=new DataView(dir.buffer,dir.byteOffset,dir.length),ents=[];
 for(let o=0;o+128<=dir.length;o+=128){
  const n=Math.max(0,dv.getUint16(o+64,true)/2-1);let name='';for(let i=0;i<Math.min(n,31);i++)name+=String.fromCharCode(dv.getUint16(o+i*2,true));
  ents.push({name,type:dir[o+66],left:dv.getUint32(o+68,true),right:dv.getUint32(o+72,true),child:dv.getUint32(o+76,true),start:dv.getUint32(o+116,true),size:dv.getUint32(o+120,true)});
 }
 const miniFat=(()=>{const b=big(v.getUint32(60,true)),d=new DataView(b.buffer,b.byteOffset,b.length),t=[];for(let i=0;i+4<=b.length;i+=4)t.push(d.getUint32(i,true));return t;})();
 const miniData=ents[0]?big(ents[0].start,ents[0].size):new Uint8Array();
 const bytesOf=e=>e.size<cutoff?join(chain(e.start,miniFat).map(s=>miniData.subarray(s*mini,(s+1)*mini)),e.size):big(e.start,e.size);
 const files=new Map(),seen=new Set();
 (function walk(i,path){
  if(i>=ents.length||seen.has(i))return;seen.add(i);const e=ents[i];
  walk(e.left,path);walk(e.right,path);
  if(e.type===1)walk(e.child,path+e.name+'/');
  else if(e.type===2){e.path=path+e.name;files.set(e.path,()=>bytesOf(e));}
 })(ents[0]?.child??END,'');
 files.raw={head:u8.subarray(0,512),dir,ents,read:i=>bytesOf(ents[i])};   // 다시 쓸 때(hwp-form.js) 쓰는 이름표
 return files;
}
/* 압축 풀기(deflate). 브라우저의 DecompressionStream 은 압축 뒤에 글자가 더 붙은 한글 파일에서
   이미 푼 내용까지 버리기 때문에 직접 푼다. 끝 표시를 만나면 멈추고 뒤에 남은 것은 보지 않는다 */
const LEN=[3,4,5,6,7,8,9,10,11,13,15,17,19,23,27,31,35,43,51,59,67,83,99,115,131,163,195,227,258],LX=[0,0,0,0,0,0,0,0,1,1,1,1,2,2,2,2,3,3,3,3,4,4,4,4,5,5,5,5,0];
const DIST=[1,2,3,4,5,7,9,13,17,25,33,49,65,97,129,193,257,385,513,769,1025,1537,2049,3073,4097,6145,8193,12289,16385,24577],DX=[0,0,0,0,1,1,2,2,3,3,4,4,5,5,6,6,7,7,8,8,9,9,10,10,11,11,12,12,13,13];
const ORDER=[16,17,18,0,8,7,9,6,10,5,11,4,12,3,13,2,14,1,15];
function tree(lens){
 const count=new Uint16Array(16),off=new Uint16Array(16),sym=new Uint16Array(lens.length);
 lens.forEach(l=>count[l]++);count[0]=0;for(let i=1;i<16;i++)off[i]=off[i-1]+count[i-1];
 lens.forEach((l,i)=>{if(l)sym[off[l]++]=i;});return {count,sym};
}
function inflate(src){
 let pos=0,bit=0,n=0,out=new Uint8Array(Math.max(4096,src.length*4));
 const bits=k=>{let v=0;for(let i=0;i<k;i++){if(pos>=src.length)throw new Error(BAD);v|=((src[pos]>>bit)&1)<<i;if(++bit===8){bit=0;pos++;}}return v;};
 const next=t=>{let code=0,first=0,index=0;for(let l=1;l<16;l++){code|=bits(1);const c=t.count[l];if(code-c<first)return t.sym[index+code-first];index+=c;first=(first+c)<<1;code<<=1;}throw new Error(BAD);};
 const room=k=>{if(n+k<=out.length)return;if(n+k>LIMIT)throw new Error('본문이 너무 커서 처리할 수 없어요. 파일을 나눠 주세요.');const o=new Uint8Array(Math.max(n+k,out.length*2));o.set(out.subarray(0,n));out=o;};
 let last=0,fixed=null;
 while(!last){
  last=bits(1);const type=bits(2);
  if(type===0){
   if(bit){bit=0;pos++;}const len=src[pos]|(src[pos+1]<<8);pos+=4;if(!(pos+len<=src.length))throw new Error(BAD);
   room(len);out.set(src.subarray(pos,pos+len),n);n+=len;pos+=len;continue;
  }
  if(type===3)throw new Error(BAD);
  let lit,dist;
  if(type===1){fixed||=[tree(Array.from({length:288},(_,i)=>i<144?8:i<256?9:i<280?7:8)),tree(Array(30).fill(5))];[lit,dist]=fixed;}
  else{
   const hl=bits(5)+257,hd=bits(5)+1,hc=bits(4)+4,cl=Array(19).fill(0);for(let i=0;i<hc;i++)cl[ORDER[i]]=bits(3);
   const ct=tree(cl),lens=[];
   while(lens.length<hl+hd){const s=next(ct);if(s<16)lens.push(s);else{const v=s===16?lens[lens.length-1]:0;if(v===undefined)throw new Error(BAD);let k=s===16?3+bits(2):s===17?3+bits(3):11+bits(7);while(k--)lens.push(v);}}
   lit=tree(lens.slice(0,hl));dist=tree(lens.slice(hl,hl+hd));
  }
  for(;;){
   const s=next(lit);if(s===256)break;
   if(s<256){room(1);out[n++]=s;continue;}
   if(s>285)throw new Error(BAD);
   const len=LEN[s-257]+bits(LX[s-257]),d=next(dist);if(d>29)throw new Error(BAD);const back=DIST[d]+bits(DX[d]);if(back>n)throw new Error(BAD);
   room(len);for(let i=0;i<len;i++,n++)out[n]=out[n-back];
  }
 }
 return out.subarray(0,n);
}
/* ── 본문 기록 ── */
const TAG={PARA:66,TEXT:67,CTRL:71,LIST:72,TABLE:77};
function records(b){
 const v=new DataView(b.buffer,b.byteOffset,b.length),out=[];let o=0;
 while(o+4<=b.length){
  const h=v.getUint32(o,true);o+=4;let size=h>>>20;
  if(size===0xFFF){if(o+4>b.length)throw new Error(BAD);size=v.getUint32(o,true);o+=4;}
  if(o+size>b.length)throw new Error(BAD);
  out.push({tag:h&0x3FF,level:(h>>>10)&0x3FF,o,size});o+=size;
 }
 return {v,out};
}
const ONE=new Set([0,10,13,24,25,26,27,28,29,30,31]);                                 // 한 글자짜리 조절 문자. 나머지 0~31 은 여덟 글자를 차지한다
function paraText(v,o,size){
 let s='';
 for(let i=0;i+2<=size;i+=2){
  const c=v.getUint16(o+i,true);
  if(c>31){s+=String.fromCharCode(c);continue;}
  if(c===10)s+='\n';else if(c===9)s+='\t';else if(c===24)s+='-';else if(c===30||c===31)s+=' ';
  if(!ONE.has(c))i+=14;
 }
 return s;
}
function section(b){
 const {v,out}=records(b),tables=[],lines=[],stack=[];let before=[];
 const top=()=>stack[stack.length-1];
 for(const r of out){
  while(stack.length&&r.level<=top().level)stack.pop();
  const cur=top();
  if(r.tag===TAG.CTRL){
   const id=r.size>=4?v.getUint32(r.o,true):0;                                         // 'tbl ' = 0x74626C20
   if(id===0x74626C20){const t={title:'',rows:[]};if(!stack.length){t.title=before.join('\n');before=[];}tables.push(t);stack.push({level:r.level,t,ready:false,cell:null});}
   else stack.push({level:r.level,t:null});
  }else if(r.tag===TAG.TABLE&&cur?.t)cur.ready=true;
  else if(r.tag===TAG.LIST&&cur?.t&&cur.ready&&r.size>=16){                            // 표 기록보다 앞에 나오는 것은 표 제목(캡션)
   const col=v.getUint16(r.o+8,true),row=v.getUint16(r.o+10,true),cs=v.getUint16(r.o+12,true)||1,rs=v.getUint16(r.o+14,true)||1;
   if(row+rs>5000||col+cs>500)throw new Error(BAD);
   cur.cell={text:[]};
   for(let i=row;i<row+rs;i++)for(let j=col;j<col+cs;j++)(cur.t.rows[i]||=[])[j]=cur.cell;
  }else if(r.tag===TAG.TEXT){
   const s=paraText(v,r.o,r.size).trim();if(!s)continue;
   lines.push(s);
   if(cur?.t&&cur.cell)cur.cell.text.push(s);
   else if(!stack.length)before=[...before.slice(-3),s];
  }
 }
 tables.forEach(t=>{t.rows=Array.from(t.rows,x=>Array.from(x||[],c=>c?c.text.join('\n'):''));});
 return {tables,lines};
}
async function read(buffer){
 const files=openCfb(buffer),head=files.get('FileHeader')?.();
 if(!head||head.length<40||String.fromCharCode(...head.subarray(0,17))!=='HWP Document File')throw new Error('한글 5.0(HWP) 파일이 아니에요.');
 const flags=new DataView(head.buffer,head.byteOffset).getUint32(36,true);
 if(flags&2)throw new Error('암호가 걸린 한글 파일이에요. 암호를 풀고 저장한 뒤 올려 주세요.');
 if(flags&4)throw new Error('배포용으로 잠근 한글 파일이라 읽을 수 없어요. 원본 파일을 올려 주세요.');
 const names=[...files.keys()].filter(n=>/^BodyText\/Section\d+$/.test(n)).sort((a,b)=>a.localeCompare(b,undefined,{numeric:true}));
 if(!names.length)throw new Error(BAD);
 const tables=[],lines=[];
 for(const n of names){const raw=files.get(n)(),r=section(flags&1?inflate(raw):raw);tables.push(...r.tables);lines.push(...r.lines);}
 return {text:lines.join('\n'),tables};
}
/* 파일 안에 적힌 「마지막으로 저장한 때」(없으면 만든 때). 한글(.hwp)과 옛 엑셀·워드·파워포인트가 같은 모양으로 적어 둔다. 폴더를 옮겨도 바뀌지 않는다 */
function saved(buffer){
 try{
  const f=openCfb(buffer),k=[...f.keys()].find(n=>/^\x05(HwpSummaryInformation|SummaryInformation)$/.test(n));if(!k)return null;
  const b=f.get(k)(),v=new DataView(b.buffer,b.byteOffset,b.length),at=v.getUint32(44,true),n=Math.min(64,v.getUint32(at+4,true)),t={};
  for(let i=0;i<n;i++){const id=v.getUint32(at+8+i*8,true),o=at+v.getUint32(at+12+i*8,true);if((id===12||id===13)&&v.getUint32(o,true)===64)t[id]=(v.getUint32(o+8,true)*4294967296+v.getUint32(o+4,true))/10000-11644473600000;}
  const ms=t[13]>0?t[13]:t[12]>0?t[12]:0;return ms?new Date(ms):null;
 }catch(_e){return null;}
}
return {read,inflate,saved,openCfb};
});
