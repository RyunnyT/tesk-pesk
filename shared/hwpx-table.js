/* 표가 있는 한글 파일(HWPX)을 처음부터 만든다: 시수표, 진도표, 주간학습안내.
   양식에 채우는 일은 hwpx-form.js, 여기는 양식 없이 새로 만드는 일만 한다.
   doc = {title, landscape, blocks:[{p:'글', size, bold, align, gap} | {cols:[너비 비율], head:머리줄 수, rows:[[칸]]} | {br:true}]}
   칸 = '글' 또는 {t:'글', bold, fill:'gray'|'blue'|'', align:'left'|'center', cs:가로 합치기, rs:세로 합치기, size, h:높이(mm)}. 합쳐져 가려지는 칸은 적지 않는다. */
(function(root,factory){if(typeof module==='object'&&module.exports)module.exports=factory();else root.HwpxTable=factory();})(typeof window!=='undefined'?window:globalThis,function(){
'use strict';
const esc=s=>String(s??'').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\r]/g,'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
const MM=283.465,FILL={'':'none',gray:'#EDEFEA',blue:'#E3EEF8'},PAGE=[59528,84186],MARGIN=4252;
/* 글자 모양·문단 모양·테두리는 기본 틀의 것을 베껴 필요한 것만 더한다 */
function styles(header){
 let xml=header;
 const pick=(tag,id)=>{const m=xml.match(new RegExp(`<hh:${tag} id="${id}"[\\s\\S]*?</hh:${tag}>`));if(!m)throw new Error('기본 틀에서 '+tag+'을 찾지 못했어요.');return m[0];};
 const next=tag=>Math.max(...[...xml.matchAll(new RegExp(`<hh:${tag} id="(\\d+)"`,'g'))].map(m=>+m[1]))+1;
 const add=(group,tag,node)=>{xml=xml.replace(new RegExp(`(<hh:${group} itemCnt=")(\\d+)("[\\s\\S]*?)(\\s*</hh:${group}>)`),(_,a,n,b,c)=>a+(+n+1)+b+node+c);};
 const made={},make=(key,group,tag,base,change)=>made[key]??=(()=>{const id=next(tag);add(group,tag,change(pick(tag,base)).replace(/ id="\d+"/,` id="${id}"`));return id;})();
 const side=(s,w)=>`<hh:${s}Border type="SOLID" width="${w}" color="#000000"/>`;
 return {
  char:(size,bold)=>make('c'+size+(bold?'b':''),'charProperties','charPr',0,x=>x.replace(/ height="\d+"/,` height="${size*100}"`).replace(/(<hh:fontRef )[^>]*>/,'$1hangul="0" latin="0" hanja="0" japanese="0" other="0" symbol="0" user="0"/>').replace(/(<hh:offset [^>]*>)/,bold?'$1<hh:bold/>':'$1')),
  para:(align,tight)=>make('p'+align+(tight?'t':''),'paraProperties','paraPr',0,x=>x.replace(/(<hh:align horizontal=")[A-Z]+/,'$1'+align.toUpperCase()).replace(/(<hh:lineSpacing type="PERCENT" value=")\d+/g,'$1'+(tight?130:160))),
  fill:f=>make('f'+f,'borderFills','borderFill',1,x=>x.replace(/<hh:(left|right|top|bottom)Border [^>]*>/g,(_,s)=>side(s,'0.12 mm')).replace('</hh:borderFill>',FILL[f]&&FILL[f]!=='none'?`<hc:fillBrush><hc:winBrush faceColor="${FILL[f]}" hatchColor="#999999" alpha="0"/></hc:fillBrush></hh:borderFill>`:'</hh:borderFill>')),
  xml:()=>xml
 };
}
function section(doc,S,base){
 const width=(doc.landscape?PAGE[1]:PAGE[0])-MARGIN*2;let id=1000000001,tid=1500000001;
 const para=(text,{size=10,bold=false,align='left',tight=false,br=false}={})=>String(text??'').split('\n').map((t,i)=>`<hp:p id="${id++}" paraPrIDRef="${S.para(align,tight)}" styleIDRef="0" pageBreak="${br&&!i?1:0}" columnBreak="0" merged="0"><hp:run charPrIDRef="${S.char(size,bold)}"><hp:t>${esc(t)}</hp:t></hp:run></hp:p>`).join('');
 const table=b=>{
  const all=b.cols.reduce((x,y)=>x+y,0),W=b.cols.map(c=>Math.floor(c/all*width)),n=b.cols.length,taken=new Set(),size=b.size||9;W[n-1]+=width-W.reduce((x,y)=>x+y,0);
  const rows=b.rows.map((r,ri)=>{let ci=0,out='';r.forEach(v=>{const c=typeof v==='object'&&v?v:{t:v};while(taken.has(ri+'|'+ci))ci++;const cs=c.cs||1,rs=c.rs||1;if(ci+cs>n)throw new Error('표의 칸 수가 맞지 않아요.');for(let y=0;y<rs;y++)for(let x=0;x<cs;x++)taken.add((ri+y)+'|'+(ci+x));
    const head=ri<(b.head||0),h=Math.round((c.h||b.h||7)*MM);
    out+=`<hp:tc name="" header="${head?1:0}" hasMargin="0" protect="0" editable="0" dirty="0" borderFillIDRef="${S.fill(c.fill??(head?'gray':''))}"><hp:subList id="" textDirection="HORIZONTAL" lineWrap="BREAK" vertAlign="CENTER" linkListIDRef="0" linkListNextIDRef="0" textWidth="0" textHeight="0" hasTextRef="0" hasNumRef="0">${(c.lines||[{t:c.t}]).map(l=>para(l.t,{size:l.size||c.size||size,bold:l.bold??c.bold??head,align:c.align||(head?'center':b.align||'center'),tight:true})).join('')}</hp:subList><hp:cellAddr colAddr="${ci}" rowAddr="${ri}"/><hp:cellSpan colSpan="${cs}" rowSpan="${rs}"/><hp:cellSz width="${W.slice(ci,ci+cs).reduce((x,y)=>x+y,0)}" height="${h}"/><hp:cellMargin left="283" right="283" top="141" bottom="141"/></hp:tc>`;ci+=cs;});
   while(taken.has(ri+'|'+ci))ci++;if(ci!==n)throw new Error('표의 칸 수가 맞지 않아요.');return `<hp:tr>${out}</hp:tr>`;});
  const high=b.rows.length*Math.round((b.h||7)*MM);
  return `<hp:p id="${id++}" paraPrIDRef="${S.para('left',true)}" styleIDRef="0" pageBreak="0" columnBreak="0" merged="0"><hp:run charPrIDRef="${S.char(size,false)}"><hp:tbl id="${tid}" zOrder="${tid++-1500000001}" numberingType="TABLE" textWrap="TOP_AND_BOTTOM" textFlow="BOTH_SIDES" lock="0" dropcapstyle="None" pageBreak="CELL" repeatHeader="1" rowCnt="${b.rows.length}" colCnt="${n}" cellSpacing="0" borderFillIDRef="${S.fill('')}" noAdjust="0"><hp:sz width="${width}" widthRelTo="ABSOLUTE" height="${high}" heightRelTo="ABSOLUTE" protect="0"/><hp:pos treatAsChar="0" affectLSpacing="0" flowWithText="1" allowOverlap="0" holdAnchorAndSO="0" vertRelTo="PARA" horzRelTo="COLUMN" vertAlign="TOP" horzAlign="LEFT" vertOffset="0" horzOffset="0"/><hp:outMargin left="0" right="0" top="0" bottom="0"/><hp:inMargin left="283" right="283" top="141" bottom="141"/>${rows.join('')}</hp:tbl><hp:t/></hp:run></hp:p>`;
 };
 // 쪽 설정은 기본 틀의 첫 문단에 들어 있다. 그 문단에 제목을 적는다
 const sec=base.match(/<hp:secPr[\s\S]*?<\/hp:secPr>/)?.[0];if(!sec)throw new Error('기본 틀에서 쪽 설정을 찾지 못했어요.');
 const pr=sec.replace(/<hp:pagePr [\s\S]*?<\/hp:pagePr>/,`<hp:pagePr landscape="${doc.landscape?'NARROWLY':'WIDELY'}" width="${PAGE[0]}" height="${PAGE[1]}" gutterType="LEFT_ONLY"><hp:margin header="1417" footer="1417" gutter="0" left="${MARGIN}" right="${MARGIN}" top="${MARGIN-1417}" bottom="${MARGIN-1417}"/></hp:pagePr>`);
 const open=base.match(/<hs:sec[^>]*>/)[0];let br=false;
 const body=doc.blocks.map(b=>{if(b.br){br=true;return '';}const was=br;br=false;if(b.cols)return (was?para('',{size:5,br:true}):'')+table(b);return para(b.p,{...b,br:was});}).join('');
 return `<?xml version="1.0" encoding="UTF-8" standalone="yes" ?>${open}<hp:p id="${id++}" paraPrIDRef="${S.para('center')}" styleIDRef="0" pageBreak="0" columnBreak="0" merged="0"><hp:run charPrIDRef="${S.char(16,true)}">${pr}<hp:ctrl><hp:colPr id="" type="NEWSPAPER" layout="LEFT" colCount="1" sameSz="1" sameGap="0"/></hp:ctrl></hp:run><hp:run charPrIDRef="${S.char(16,true)}"><hp:t>${esc(doc.title)}</hp:t></hp:run></hp:p>${body}</hs:sec>`;
}
const textOf=doc=>[doc.title,...doc.blocks.map(b=>b.cols?b.rows.map(r=>r.map(c=>c&&typeof c==='object'?c.lines?c.lines.map(l=>l.t).join(' '):c.t:c).join('\t')).join('\n'):b.p||'')].join('\n');
/* base = 기본 틀(base64), Zip = JSZip */
async function build(doc,{base,Zip,type='blob'}){
 const zip=await Zip.loadAsync(base,{base64:true}),S=styles(await zip.file('Contents/header.xml').async('string')),old=await zip.file('Contents/section0.xml').async('string');
 const sec=section(doc,S,old),hpf=await zip.file('Contents/content.hpf').async('string');
 zip.file('mimetype','application/hwp+zip',{compression:'STORE'});zip.file('Contents/section0.xml',sec);zip.file('Contents/header.xml',S.xml());
 zip.file('Contents/content.hpf',hpf.replace(/<opf:title>[\s\S]*?<\/opf:title>/,()=>'<opf:title>'+esc(doc.title)+'</opf:title>'));zip.file('Preview/PrvText.txt',textOf(doc).slice(0,10000));
 return zip.generateAsync({type,mimeType:'application/hwp+zip',compression:'DEFLATE'});
}
return {build,textOf};
});
