// 시험용 .hwp 만들기: 문단과 표 하나가 든 가장 작은 한글 5.0 파일. 실제 문서는 저장소에 넣지 않는다.
const zlib=require('node:zlib');
const rec=(tag,level,body)=>{const b=Buffer.isBuffer(body)?body:Buffer.from(body),big=b.length>=0xFFF,h=Buffer.alloc(big?8:4);h.writeUInt32LE((tag|(level<<10)|((big?0xFFF:b.length)<<20))>>>0,0);if(big)h.writeUInt32LE(b.length,4);return Buffer.concat([h,b]);};
const utf=s=>Buffer.from(s,'utf16le');
const para=(level,text,pre=Buffer.alloc(0))=>Buffer.concat([rec(66,level,Buffer.alloc(22)),rec(67,level+1,Buffer.concat([pre,utf(text+'\r')]))]);
// cells: [행,열,글자,rowSpan,colSpan]
function table(cells){
  const ctrl=Buffer.alloc(16);utf('\u000b\u6c20\u7462').copy(ctrl);ctrl.writeUInt16LE(11,14);                      // 여덟 글자를 차지하는 표 조절 문자
  const R=Math.max(...cells.map(c=>c[0]+(c[3]||1))),C=Math.max(...cells.map(c=>c[1]+(c[4]||1))),size=Buffer.alloc(18+R*2);size.writeUInt16LE(R,4);size.writeUInt16LE(C,6);for(let r=0;r<R;r++)size.writeUInt16LE(cells.filter(c=>c[0]===r).length,18+r*2);
  const out=[rec(66,0,Buffer.alloc(22)),rec(67,1,Buffer.concat([ctrl,utf('\r')])),rec(71,1,Buffer.concat([Buffer.from(' lbt'),Buffer.alloc(40)])),rec(77,2,size)];
  for(const [r,c,t,rs=1,cs=1] of cells){const l=Buffer.alloc(34);l.writeUInt16LE(1,0);[c,r,cs,rs].forEach((v,i)=>l.writeUInt16LE(v,8+i*2));out.push(rec(72,2,l));t.split('\n').forEach(x=>out.push(para(2,x)));}
  return Buffer.concat(out);
}
function hwp(section,{flags=1,tail=Buffer.alloc(0)}={}){
  const head=Buffer.alloc(256);head.write('HWP Document File','latin1');head.writeUInt32LE(0x05000300,32);head.writeUInt32LE(flags,36);
  const body=Buffer.concat([flags&1?zlib.deflateRawSync(section):section,tail]);
  // 작은 흐름은 64바이트 조각(미니), 4096 이상은 512바이트 조각에 담긴다
  const S=512,pad=(b,n)=>Buffer.concat([b,Buffer.alloc((n-b.length%n)%n)]),big=body.length>=4096;
  const mini=Buffer.concat([pad(head,64),big?Buffer.alloc(0):pad(body,64)]),miniN=mini.length/64,headN=4;
  const sectors=[],fat=[],put=b=>{const start=sectors.length,p=pad(b,S);for(let i=0;i<p.length;i+=S){sectors.push(p.subarray(i,i+S));fat.push(sectors.length);}fat[fat.length-1]=0xFFFFFFFE;return start;};
  const mf=Buffer.alloc(miniN*4);for(let i=0;i<miniN;i++)mf.writeUInt32LE(i===headN-1||i===miniN-1?0xFFFFFFFE:i+1,i*4);
  const mfAt=put(Buffer.concat([mf,Buffer.alloc((S-mf.length%S)%S,255)])),miniAt=put(mini),bodyAt=big?put(body):headN;
  const N=0xFFFFFFFF,ent=(name,type,l,r,c,start,size)=>{const b=Buffer.alloc(128);utf(name).copy(b);b.writeUInt16LE((name.length+1)*2,64);b[66]=type;b[67]=1;b.writeUInt32LE(l,68);b.writeUInt32LE(r,72);b.writeUInt32LE(c,76);b.writeUInt32LE(start,116);b.writeUInt32LE(size,120);return b;};
  const dirAt=put(Buffer.concat([ent('Root Entry',5,N,N,1,miniAt,mini.length),ent('FileHeader',2,2,N,N,0,256),ent('BodyText',1,N,N,3,0,0),ent('Section0',2,N,N,N,bodyAt,body.length)]));
  const fatAt=sectors.length;fat.push(0xFFFFFFFD);const fb=Buffer.alloc(S,255);fat.forEach((v,i)=>fb.writeUInt32LE(v,i*4));sectors.push(fb);
  const h=Buffer.alloc(S);Buffer.from('d0cf11e0a1b11ae1','hex').copy(h);h.writeUInt16LE(3,26);h.writeUInt16LE(0xFFFE,28);h.writeUInt16LE(9,30);h.writeUInt16LE(6,32);h.writeUInt32LE(1,44);h.writeUInt32LE(dirAt,48);h.writeUInt32LE(4096,56);h.writeUInt32LE(mfAt,60);h.writeUInt32LE(1,64);h.writeUInt32LE(0xFFFFFFFE,68);
  for(let i=0;i<109;i++)h.writeUInt32LE(i?N:fatAt,76+i*4);
  return Buffer.concat([h,...sectors]);
}
module.exports={hwp,table,para};
