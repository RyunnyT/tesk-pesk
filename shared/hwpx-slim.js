/* 보관할 HWPX 의 크기 줄이기: 큰 사진만 가로세로 1600 이하 JPEG 로 다시 그리고, 미리보기 그림을 뺀다.
   글·표·모양(section, header)은 한 글자도 건드리지 않는다. 사진이 어느 파일인지는 content.hpf 의 item 에만 적혀 있어 그 한 줄만 고친다.
   한글은 사진의 원래 크기(HWPUNIT = 1/7200인치)로 자르기를 계산하므로, 줄인 사진의 해상도(JFIF 밀도)를 함께 낮춰 원래 크기가 같게 한다.
   하나라도 이상하면 null 을 돌려주고, 부른 쪽은 원본을 그대로 보관한다. 컴퓨터에 있는 원본은 읽기만 한다. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;root.HwpxSlim=api;})(typeof self!=='undefined'?self:this,function(){
'use strict';
const MAX=1600,Q=.78,SMALL=60*1024;
const u16=(b,i)=>b[i]<<8|b[i+1],u32=(b,i)=>((b[i]<<24)>>>0)+(b[i+1]<<16)+(b[i+2]<<8)+b[i+3],le=(b,i)=>b[i]+(b[i+1]<<8)+(b[i+2]<<16)+((b[i+3]<<24)>>>0);
/* 그림의 종류, 크기, 해상도(dpi), 사진 돌림(EXIF) */
function info(b){
 if(b[0]===0x89&&b[1]===0x50){let i=8,dpi=96,alpha=[4,6].includes(b[25]);while(i<b.length-12){const n=u32(b,i),t=String.fromCharCode(...b.subarray(i+4,i+8));if(t==='pHYs'&&b[i+16]===1)dpi=u32(b,i+8)*.0254;if(t==='tRNS')alpha=true;if(t==='IDAT')break;i+=n+12;}return {type:'png',w:u32(b,16),h:u32(b,20),dpi,alpha,turn:1};}
 if(b[0]===0x42&&b[1]===0x4d){const p=le(b,38);return {type:'bmp',w:le(b,18),h:Math.abs(le(b,22)|0),dpi:p?p*.0254:96,alpha:false,turn:1};}
 if(b[0]===0xff&&b[1]===0xd8){
  let i=2,dpi=96,turn=1;
  while(i<b.length-9){if(b[i]!==0xff){i++;continue;}const m=b[i+1];if(m===0xff||m===0||m>=0xd0&&m<=0xd9){i+=m===0xff?1:2;continue;}
   const n=u16(b,i+2);
   if(m===0xe0&&b[i+4]===0x4a){const d=u16(b,i+12);if(b[i+11]===1&&d>1)dpi=d;else if(b[i+11]===2&&d>1)dpi=d*2.54;}
   if(m===0xe1&&b[i+4]===0x45&&b[i+5]===0x78){const s=i+10,L=b[s]===0x49,r2=k=>L?b[k]|b[k+1]<<8:u16(b,k),r4=k=>L?le(b,k):u32(b,k),d=s+r4(s+4);for(let k=0;k<r2(d);k++)if(r2(d+2+k*12)===0x112)turn=r2(d+10+k*12)||1;}
   if([0xc0,0xc1,0xc2].includes(m))return {type:'jpg',w:u16(b,i+7),h:u16(b,i+5),dpi,alpha:false,turn};
   if(m===0xda)break;i+=n+2;}
 }
 return null;
}
/* 줄인 JPEG 에 해상도를 적는다 (canvas 가 만든 JPEG 는 늘 JFIF 로 시작한다) */
function density(b,dpi){const d=Math.max(1,Math.min(65535,Math.round(dpi)));if(!(b[2]===0xff&&b[3]===0xe0&&b[6]===0x4a))return false;b[13]=1;b[14]=d>>8;b[15]=d&255;b[16]=d>>8;b[17]=d&255;return true;}
/* 줄일 크기. 줄인 뒤의 해상도가 정수가 되도록 맞춰 원래 크기가 어긋나지 않게 한다 */
function fit(i,max=MAX){
 const k=Math.min(1,max/Math.max(i.w,i.h)),dpi=Math.max(1,Math.floor(i.dpi*k)),r=k===1?1:dpi/i.dpi;
 return k===1?{w:i.w,h:i.h,dpi:Math.round(i.dpi)}:{w:Math.max(1,Math.round(i.w*r)),h:Math.max(1,Math.round(i.h*r)),dpi};
}
async function draw(b,i,to){
 const bmp=await createImageBitmap(new Blob([b]),{imageOrientation:'none'});if(bmp.width!==i.w||bmp.height!==i.h){bmp.close();return null;}   // 돌림 표시를 따라 돌아갔으면 손대지 않는다
 const c=document.createElement('canvas');c.width=to.w;c.height=to.h;const x=c.getContext('2d',{willReadFrequently:i.alpha});x.imageSmoothingQuality='high';x.drawImage(bmp,0,0,to.w,to.h);bmp.close();
 if(i.alpha){const d=x.getImageData(0,0,to.w,to.h).data;for(let k=3;k<d.length;k+=4)if(d[k]<250)return null;}   // 투명한 데가 있으면 그대로 둔다
 const out=await new Promise(ok=>c.toBlob(ok,'image/jpeg',Q));return out&&new Uint8Array(await out.arrayBuffer());
}
/* JSZip 은 부르는 쪽에서 준비한다. 돌려주는 값: {blob, photos} 또는 null(줄일 것이 없거나 줄이면 안 됨) */
async function slim(file,JSZip,paint=draw){
 const zip=await JSZip.loadAsync(await file.arrayBuffer()),get=async n=>zip.file(n)?zip.file(n).async('string'):'';
 if((await get('mimetype')).trim()!=='application/hwp+zip'||/encryption-data|EncryptedData/i.test(await get('META-INF/manifest.xml')))return null;
 const hpf=await get('Contents/content.hpf');if(!hpf)return null;
 const rest=(await get('META-INF/container.xml'))+(await get('META-INF/container.rdf'))+(await get('META-INF/manifest.xml'))+hpf,swap=new Map();let next=hpf,cut=0;
 for(const n of Object.keys(zip.files).filter(n=>/^BinData\/[^/]+\.(png|bmp|jpe?g)$/i.test(n))){
  const b=await zip.file(n).async('uint8array');if(b.length<SMALL)continue;const i=info(b);if(!i||!i.w||!i.h||i.turn!==1)continue;   // 돌림 표시가 있는 사진은 그대로 둔다
  const to=n.replace(/\.[^.]+$/,'.jpg'),tags=next.match(/<opf:item\b[^>]*>/g)?.filter(t=>t.includes(`href="${n}"`))||[];if(tags.length!==1||to!==n&&zip.file(to))continue;
  const o=await paint(b,i,fit(i)).catch(()=>null);if(!o||o.length>b.length*.85||!density(o,fit(i).dpi))continue;
  next=next.replace(tags[0],tags[0].replace(`href="${n}"`,`href="${to}"`).replace(/media-type="[^"]*"/,'media-type="image/jpg"'));swap.set(n,{to,o});cut+=b.length-o.length;
 }
 const thumb=[...(rest.includes('PrvImage')?[]:['Preview/PrvImage.png'])].filter(n=>zip.file(n));
 if(!swap.size&&!thumb.length)return null;
 const out=new JSZip();out.file('mimetype','application/hwp+zip',{compression:'STORE'});
 for(const [n,f] of Object.entries(zip.files)){if(f.dir||n==='mimetype'||thumb.includes(n))continue;const s=swap.get(n);if(s)out.file(s.to,s.o,{compression:'STORE'});else if(n==='Contents/content.hpf')out.file(n,next);else out.file(n,await f.async('uint8array'));}
 const blob=await out.generateAsync({type:'blob',compression:'DEFLATE',compressionOptions:{level:9}});
 return blob.size<file.size*.97?{blob,photos:swap.size}:null;
}
return {slim,info,fit,density,MAX};
});
