/* HWPX is a ZIP container. Only body paragraphs are editable; styles/media stay intact.
   Format reference: https://tech.hancom.com/hwpxformat/ */
(() => {
  'use strict';
  const HP='http://www.hancom.co.kr/hwpml/2011/paragraph';
  const LIMIT=80*1024*1024;
  const elements=(root,name)=>[...root.getElementsByTagNameNS(HP,name)];
  const ancestor=(node,name)=>{for(let p=node.parentElement;p;p=p.parentElement)if(p.namespaceURI===HP&&p.localName===name)return p;return null;};
  const own=(p,name)=>elements(p,name).filter(n=>ancestor(n,'p')===p);
  function parse(xml){
    if(/<!DOCTYPE|<!ENTITY/i.test(xml))throw new Error('외부 엔티티가 포함된 XML은 지원하지 않습니다.');
    const doc=new DOMParser().parseFromString(xml,'application/xml');
    if(doc.getElementsByTagName('parsererror').length)throw new Error('HWPX 내부 XML이 손상되어 읽을 수 없어요.');
    return doc;
  }
  function textOf(node){
    if(node.nodeType===3||node.nodeType===4)return node.nodeValue;
    if(node.localName==='lineBreak')return '\n';
    if(node.localName==='tab')return '\t';
    return [...node.childNodes].map(textOf).join('');
  }
  const paragraphText=p=>own(p,'t').map(textOf).join('');
  const labelPattern=/^(?:[○●·\d.()\s]*)(?:성명|이름|학교|학년|반|번호|제목|행사명|일시|날짜|기간|장소|대상|목적|내용|비고|주소|연락처|준비물|문의|담당자|금액|예산|사유|신청인|소속|직위|부서|작성자|참가자|활동명|추진계획|세부내용)\s*[:：]?$/;
  const placeholderPattern=/\{\{[^}]+\}\}|\[[^\]]*(?:작성|입력|내용|제목|일시|장소|대상)[^\]]*\]|_{3,}|＿{3,}|○{2,}|□{2,}|\b(?:OOO|XXX)\b|\(\s{2,}\)/;
  async function openPackage(input){
    if(!window.JSZip)throw new Error('HWPX 읽기 모듈을 불러오지 못했어요. 연결을 확인하고 다시 시도하세요.');
    if((input.size||input.byteLength||0)>30*1024*1024)throw new Error('파일은 30MB 이하로 올려주세요.');
    const zip=await JSZip.loadAsync(input instanceof Blob?await input.arrayBuffer():input);
    const all=Object.values(zip.files);
    if(all.length>5000||all.reduce((sum,f)=>sum+(f._data?.uncompressedSize||0),0)>LIMIT)throw new Error('압축을 푼 문서 크기가 너무 큽니다. 이미지 수를 줄여주세요.');
    if(!zip.file('mimetype')||(await zip.file('mimetype').async('string')).trim()!=='application/hwp+zip')throw new Error('올바른 HWPX 파일이 아니에요. 한글에서 HWPX로 다시 저장해주세요.');
    if(!zip.file('Contents/header.xml'))throw new Error('글꼴·서식 정보가 없는 HWPX 파일입니다.');
    const manifest=zip.file('META-INF/manifest.xml');
    if(manifest&&/encryption-data|EncryptedData/i.test(await manifest.async('string')))throw new Error('암호화된 HWPX는 먼저 한글에서 암호를 해제해주세요.');
    let paths=Object.keys(zip.files).filter(p=>/^Contents\/section\d+\.xml$/i.test(p)).sort((a,b)=>a.localeCompare(b,undefined,{numeric:true}));
    // Respect the package spine when present, rather than relying on filename order.
    if(zip.file('Contents/content.hpf')){
      const hpf=parse(await zip.file('Contents/content.hpf').async('string'));
      const items=new Map([...hpf.getElementsByTagNameNS('*','item')].map(n=>[n.getAttribute('id'),n.getAttribute('href')]));
      const spine=[...hpf.getElementsByTagNameNS('*','itemref')].map(n=>items.get(n.getAttribute('idref'))).filter(Boolean).map(p=>p.startsWith('Contents/')?p:'Contents/'+p.replace(/^\.\//,''));
      if(spine.length)paths=[...new Set([...spine.filter(p=>paths.includes(p)),...paths])];
    }
    if(!paths.length)throw new Error('HWPX 본문 구역을 찾지 못했어요.');
    return {zip,paths};
  }
  async function open(input){
    const {zip,paths}=await openPackage(input);
    const sections=[],fields=[];
    let length=0;
    for(const path of paths){
      const xml=await zip.file(path).async('string');length+=xml.length;
      if(length>LIMIT)throw new Error('본문이 너무 커서 처리할 수 없어요. 양식을 나눠주세요.');
      const doc=parse(xml), paragraphs=elements(doc,'p'),tables=elements(doc,'tbl');
      const section={path,xml,doc,paragraphs};sections.push(section);
      paragraphs.forEach((p,paragraphIndex)=>{
        const nodes=own(p,'t'),runs=own(p,'run');
        // Structural container paragraphs around a table/image must never be replaced.
        if(!nodes.length&&(elements(p,'p').length||own(p,'tbl').length||own(p,'pic').length))return;
        if(own(p,'fieldBegin').length||own(p,'fieldEnd').length)return;
        const text=paragraphText(p),cell=ancestor(p,'tc'),table=cell?ancestor(cell,'tbl'):null;
        let location=`${sections.length}구역 · 문단 ${paragraphIndex+1}`,label='';
        if(cell&&table){
          const addr=elements(cell,'cellAddr')[0],row=Number(addr?.getAttribute('rowAddr')||0),col=Number(addr?.getAttribute('colAddr')||0);
          location=`${sections.length}구역 · 표 ${tables.indexOf(table)+1} · ${row+1}행 ${col+1}열`;
          const cells=elements(table,'tc').filter(c=>ancestor(c,'tbl')===table);
          const before=cells.filter(c=>{const a=elements(c,'cellAddr')[0];return Number(a?.getAttribute('rowAddr'))===row&&Number(a?.getAttribute('colAddr'))<col;}).sort((a,b)=>Number(elements(b,'cellAddr')[0]?.getAttribute('colAddr'))-Number(elements(a,'cellAddr')[0]?.getAttribute('colAddr')))[0];
          if(before)label=elements(before,'p').map(paragraphText).join(' ').trim().slice(0,70);
        }
        const isLabel=labelPattern.test(text.trim());
        const candidate=!text.trim()||placeholderPattern.test(text)||/[:：]\s*$/.test(text)||!!label;
        fields.push({id:`s${sections.length-1}p${paragraphIndex}`,path,paragraphIndex,text,label:label||(text.trim().slice(0,65)||'빈 문단'),location,candidate:candidate&&!isLabel,locked:isLabel,hasMixedStyle:new Set(runs.map(r=>r.getAttribute('charPrIDRef'))).size>1});
      });
    }
    if(!fields.length)throw new Error('채울 수 있는 텍스트나 빈 문단이 없습니다. 이미지로 된 양식은 지원하지 않습니다.');
    const text=fields.map(f=>f.text).join('\n');
    return {zip,sections,fields,text};
  }
  function setText(t,text){
    t.replaceChildren();
    const prefix=t.prefix?t.prefix+':':'';
    String(text).replace(/\r\n?/g,'\n').split('\n').forEach((line,i)=>{
      if(i)t.appendChild(t.ownerDocument.createElementNS(HP,prefix+'lineBreak'));
      const parts=line.split('\t');
      parts.forEach((part,j)=>{if(j)t.appendChild(t.ownerDocument.createElementNS(HP,prefix+'tab'));t.appendChild(t.ownerDocument.createTextNode(part));});
    });
  }
  function replaceParagraph(p,value){
    const texts=own(p,'t');
    if(!texts.length){
      let run=own(p,'run')[0];
      const prefix=p.prefix?p.prefix+':':'';
      if(!run){run=p.ownerDocument.createElementNS(HP,prefix+'run');run.setAttribute('charPrIDRef','0');p.insertBefore(run,p.firstChild);}
      const t=p.ownerDocument.createElementNS(HP,prefix+'t');run.appendChild(t);setText(t,value);
    }else{
      const old=texts.map(textOf).join('');
      // Preserve unchanged text runs (e.g. a bold label before a normal placeholder).
      let first=0,last=0;
      while(first<old.length&&first<value.length&&old[first]===value[first])first++;
      while(last<old.length-first&&last<value.length-first&&old[old.length-last-1]===value[value.length-last-1])last++;
      const end=old.length-last,insert=value.slice(first,value.length-last);
      let offset=0,inserted=false;
      texts.forEach((t,i)=>{
        const text=textOf(t),start=offset;offset+=text.length;
        const overlap=offset>first&&start<end;
        const insertion=first===end&&!inserted&&first>=start&&(first<offset||i===texts.length-1);
        if(overlap||insertion){
          const left=text.slice(0,Math.max(0,first-start)),right=text.slice(Math.max(0,end-start));
          setText(t,left+(inserted?'':insert)+right);inserted=true;
        }
      });
      if(!inserted)setText(texts.at(-1),textOf(texts.at(-1))+insert);
    }
    // These are layout caches; the Hancom editor recalculates them on opening.
    own(p,'linesegarray').forEach(n=>n.remove());
  }
  function validatePatches(model,patches){
    if(!Array.isArray(patches))throw new Error('AI 결과에 항목 목록이 없습니다.');
    const fields=new Map(model.fields.map(f=>[f.id,f])),seen=new Set();
    return patches.map(p=>{
      if(!p||typeof p.id!=='string'||!fields.has(p.id)||seen.has(p.id))throw new Error('양식에 없는 항목 또는 중복 항목이 반환됐어요. 다시 분석해주세요.');
      if(typeof p.value!=='string'||p.value.length>12000||/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/.test(p.value))throw new Error('항목 값이 잘못되었거나 너무 길어요.');
      if(fields.get(p.id).locked&&p.value!==fields.get(p.id).text)throw new Error('양식의 항목 제목을 변경하려는 결과가 있어 적용하지 않았어요.');
      seen.add(p.id);return {id:p.id,value:p.value.replace(/\r\n?/g,'\n')};
    });
  }
  async function build(model,patches,type='blob'){
    const checked=validatePatches(model,patches),patchMap=new Map(checked.map(p=>[p.id,p.value]));
    const zip=new JSZip();
    zip.file('mimetype','application/hwp+zip',{compression:'STORE'});
    for(const [name,entry] of Object.entries(model.zip.files)){
      if(name==='mimetype')continue;
      if(entry.dir)zip.folder(name);else zip.file(name,await entry.async('uint8array'),{binary:true,compression:'DEFLATE'});
    }
    for(const section of model.sections){
      const changed=model.fields.filter(f=>f.path===section.path&&patchMap.has(f.id)&&patchMap.get(f.id)!==f.text);
      if(!changed.length)continue;
      const doc=parse(section.xml),paragraphs=elements(doc,'p');
      changed.forEach(f=>replaceParagraph(paragraphs[f.paragraphIndex],patchMap.get(f.id)));
      const xml=new XMLSerializer().serializeToString(doc);parse(xml);zip.file(section.path,xml);
    }
    zip.file('Preview/PrvText.txt',model.fields.map(f=>patchMap.has(f.id)?patchMap.get(f.id):f.text).join('\n'));
    return zip.generateAsync({type,mimeType:'application/hwp+zip',compression:'DEFLATE'});
  }
  /* ── 읽기 전용: 시험지 분석용 본문 ──
     open()은 양식 칸 편집용이라 수식·자동 번호·미주를 버린다. readText()는 화면에 보이는 순서대로 이들까지 글자로 옮긴다. */
  const EQ_WORDS={times:'×',div:'÷',cdot:'·',pm:'±',mp:'∓',leq:'≤',le:'≤',geq:'≥',ge:'≥',neq:'≠',ne:'≠',approx:'≈',sim:'∼',equiv:'≡',deg:'°',circ:'°',angle:'∠',triangle:'△',square:'□',bot:'⊥',perp:'⊥',parallel:'∥',therefore:'∴',because:'∵',cdots:'⋯',ldots:'…',dots:'…',inf:'∞',infty:'∞',sum:'∑',int:'∫',rarrow:'→',larrow:'←',rightarrow:'→',leftarrow:'←',pi:'π',alpha:'α',beta:'β',gamma:'γ',theta:'θ',prime:'′'};
  const EQ_SKIP=new Set(['left','right','rm','it','bold','rmbold','big','small','cases','matrix','pmatrix','bmatrix','dmatrix','pile','lpile','rpile','eqalign','of','bar','overline','underline','vec','hat','dot','acute','arch']);
  function equationText(script){
    const raw=String(script||'').trim();
    const tokens=raw.match(/"[^"]*"|\d+(?:[.,]\d+)*|[A-Za-z]+|<=|>=|!=|==|\+-|-\+|\s+|[^]/g)||[];
    const symbols={'<=':'≤','>=':'≥','!=':'≠','==':'≡','+-':'±','-+':'∓','`':' ','~':' ','#':', ','&':' '};
    let i=0;
    const wrap=s=>/[+\-×÷=<>\s/,]/.test(s)?'('+s+')':s;
    const skipSpace=()=>{while(/^\s+$/.test(tokens[i]||''))i++;};
    const word=()=>(tokens[i]||'').toLowerCase();
    function atom(depth){
      skipSpace();
      if(i>=tokens.length||tokens[i]==='}')return '';
      const token=tokens[i++],key=token.toLowerCase();
      if(token==='{'){const inner=sequence(depth+1);if(tokens[i]==='}')i++;return inner;}
      if(token[0]==='"')return token.slice(1,-1);
      if(symbols[token])return symbols[token];
      if(key==='left'||key==='right'){skipSpace();if(tokens[i]==='.'){i++;return '';}return i<tokens.length&&tokens[i]!=='}'?tokens[i++]:'';}
      if(key==='sqrt')return '√'+wrap(atom(depth+1));
      if(key==='root'){const n=atom(depth+1);skipSpace();if(word()==='of'){i++;return n+'√'+wrap(atom(depth+1));}return '√'+wrap(n);}
      if(key==='box'){const inner=atom(depth+1).trim();return inner?'['+inner+']':'□';}
      if(EQ_SKIP.has(key))return atom(depth+1);
      return Object.hasOwn(EQ_WORDS,key)?EQ_WORDS[key]:token;
    }
    function sequence(depth){
      if(depth>60)throw new Error('equation depth');
      const out=[];
      while(i<tokens.length&&tokens[i]!=='}'){
        if(/^\s+$/.test(tokens[i])){i++;continue;}
        if(word()==='over'||word()==='atop'){
          i++;const top=wrap((out.pop()||'').trim()),bottom=wrap(atom(depth+1).trim());
          // 대분수 2 1/3 이 21/3 으로 붙지 않게 띄운다
          if(/[\d)A-Za-z]$/.test(out.at(-1)||''))out.push(' ');
          out.push(top+'/'+bottom);
          skipSpace();if(/^[\d({A-Za-z]/.test(tokens[i]||''))out.push(' ');
          continue;
        }
        if(tokens[i]==='^'||tokens[i]==='_'){const mark=tokens[i++],value=atom(depth+1).trim();out.push(value==='°'||value==='′'?value:mark+wrap(value));continue;}
        const value=atom(depth+1);if(value)out.push(value);
      }
      return out.join('');
    }
    try{
      let text='';while(i<tokens.length){text+=sequence(0);if(tokens[i]==='}')i++;}
      return text.replace(/\s*([×÷=≤≥≠<>+])\s*/g,' $1 ').replace(/[ \t]+/g,' ').replace(/ \)/g,')').trim();
    }catch(_e){return raw;}
  }
  const pick=(chars,n)=>[...chars][n-1]||String(n);
  function roman(n){let s='';for(const [v,r] of [[1000,'M'],[900,'CM'],[500,'D'],[400,'CD'],[100,'C'],[90,'XC'],[50,'L'],[40,'XL'],[10,'X'],[9,'IX'],[5,'V'],[4,'IV'],[1,'I']])while(n>=v){s+=r;n-=v;}return s;}
  function numberText(n,format){
    switch(format){
      case 'CIRCLED_DIGIT':return n>=1&&n<=20?String.fromCharCode(0x2460+n-1):n>20&&n<=35?String.fromCharCode(0x3251+n-21):String(n);
      case 'HANGUL_SYLLABLE':return pick('가나다라마바사아자차카타파하',n);
      case 'CIRCLED_HANGUL_SYLLABLE':return pick('㉮㉯㉰㉱㉲㉳㉴㉵㉶㉷㉸㉹㉺㉻',n);
      case 'HANGUL_JAMO':return pick('ㄱㄴㄷㄹㅁㅂㅅㅇㅈㅊㅋㅌㅍㅎ',n);
      case 'CIRCLED_HANGUL_JAMO':return pick('㉠㉡㉢㉣㉤㉥㉦㉧㉨㉩㉪㉫㉬㉭',n);
      case 'LATIN_CAPITAL':return pick('ABCDEFGHIJKLMNOPQRSTUVWXYZ',n);
      case 'LATIN_SMALL':return pick('abcdefghijklmnopqrstuvwxyz',n);
      case 'CIRCLED_LATIN_SMALL':return pick('ⓐⓑⓒⓓⓔⓕⓖⓗⓘⓙⓚⓛⓜⓝⓞⓟⓠⓡⓢⓣⓤⓥⓦⓧⓨⓩ',n);
      case 'ROMAN_CAPITAL':return roman(n);
      case 'ROMAN_SMALL':return roman(n).toLowerCase();
      default:return String(n);
    }
  }
  function numberingOf(header){
    const all=name=>[...header.getElementsByTagNameNS('*',name)],kids=(n,name)=>[...n.children].filter(c=>c.localName===name);
    const lists=new Map(all('numbering').map(n=>[n.getAttribute('id'),new Map(kids(n,'paraHead').map(h=>[Number(h.getAttribute('level')),{start:Number(h.getAttribute('start')??1),format:h.getAttribute('numFormat'),pattern:h.textContent}]))]));
    const bullets=new Map(all('bullet').map(n=>[n.getAttribute('id'),n.getAttribute('char')||'']));
    const headings=new Map(all('paraPr').map(n=>[n.getAttribute('id'),kids(n,'heading')[0]]).filter(([,h])=>h&&h.getAttribute('type')!=='NONE'));
    const counters=new Map();
    return (p,outline)=>{
      const h=headings.get(p.getAttribute('paraPrIDRef'));if(!h)return '';
      const type=h.getAttribute('type'),ref=h.getAttribute('idRef');
      if(type==='BULLET'){const c=bullets.get(ref)||'';return /[\uE000-\uF8FF]/.test(c)||!c?'• ':c+' ';}
      const id=type==='OUTLINE'&&(!ref||ref==='0')?outline:ref,levels=lists.get(id),level=Number(h.getAttribute('level')||0)+1;
      if(!levels)return '';
      if(!counters.has(id))counters.set(id,[]);
      const count=counters.get(id),start=l=>levels.get(l)?.start??1;
      count[level]=count[level]==null?start(level):count[level]+1;count.length=level+1;
      const label=(levels.get(level)?.pattern||'').replace(/\^(\d+)/g,(_,l)=>numberText(count[l]??start(Number(l)),levels.get(Number(l))?.format)).trim();
      return label?label+' ':'';
    };
  }
  async function readText(input){
    const {zip,paths}=await openPackage(input);
    const numberOf=numberingOf(parse(await zip.file('Contents/header.xml').async('string')));
    const found={equations:0,images:0,tables:0},notes={};
    let outline='1',length=0;
    const kids=(n,name)=>[...n.children].filter(c=>c.localName===name);
    const list=n=>kids(n,'subList').flatMap(s=>kids(s,'p')).flatMap(paragraph);
    const inline=n=>kids(n,'pos')[0]?.getAttribute('treatAsChar')==='1';
    function tText(node){
      if(node.nodeType===3||node.nodeType===4)return node.nodeValue;
      if(node.localName==='lineBreak')return '\n';
      if(['tab','nbSpace','fwSpace'].includes(node.localName))return ' ';
      if(node.localName==='hyphen')return '-';
      return [...node.childNodes].map(tText).join('');
    }
    function tableLines(tbl){
      found.tables++;
      return kids(tbl,'tr').flatMap(tr=>{
        const cells=kids(tr,'tc').map(list);
        if(cells.every(c=>!c.length))return [];
        // 여러 줄이 든 칸은 배치용 표이므로 칸 순서대로 풀고, 한 줄짜리 칸들은 한 행으로 잇는다
        return cells.some(c=>c.length>1)?cells.flat():[cells.map(c=>c.join('')).join(' | ')];
      });
    }
    function shapeLines(node){
      const lines=[...node.children].flatMap(c=>c.localName==='drawText'?list(c):c.localName==='pic'?shapeLines(c):kids(c,'drawText').length||kids(c,'pic').length||c.localName==='container'?shapeLines(c):[]);
      if(node.localName==='pic'){found.images++;lines.unshift('[그림]');}
      return [...lines,...kids(node,'caption').flatMap(list)];
    }
    function paragraph(p){
      const out=[],after=[];let line=numberOf(p,outline);const label=line;
      const flush=()=>{if(line.trim())out.push(line);line='';};
      const block=(node,lines)=>{if(!lines.length)return;if(inline(node)){if(lines.length===1&&node.localName!=='tbl')line+=lines[0];else{flush();out.push(...lines);}}else after.push(...lines);};
      function walk(node){
        for(const n of node.children){
          switch(n.localName){
            case 't':line+=tText(n);break;
            case 'secPr':outline=n.getAttribute('outlineShapeIDRef')||outline;break;
            case 'equation':found.equations++;line+=' '+equationText(kids(n,'script')[0]?.textContent)+' ';break;
            case 'tbl':block(n,[...tableLines(n),...kids(n,'caption').flatMap(list)]);break;
            case 'compose':line+=n.getAttribute('composeText')||'';break;
            case 'dutmal':line+=kids(n,'mainText')[0]?.textContent||'';break;
            case 'footNote':case 'endNote':{
              // 수학 시험지는 문항 번호를 미주 번호로 달고 정답·풀이를 미주에 적는 경우가 많다
              const kind=n.localName,no=notes[kind]=Number(n.getAttribute('number'))||(notes[kind]||0)+1,lines=list(n);
              line+=no+') ';if(lines.length)after.push('['+(kind==='endNote'?'미주':'각주')+' '+no+'] '+lines.join('\n'));break;
            }
            case 'autoNum':if(!['PAGE','TOTAL_PAGE','FOOTNOTE','ENDNOTE'].includes(n.getAttribute('numType')))line+=n.getAttribute('num')||'';break;
            case 'run':case 'ctrl':walk(n);break;
            case 'switch':walk(kids(n,'default')[0]||kids(n,'case')[0]||n);break;
            // 머리말·꼬리말·메모·누름틀 설정은 문항이 아니다
            case 'header':case 'footer':case 'hiddenComment':case 'fieldBegin':case 'linesegarray':break;
            default:block(n,shapeLines(n));
          }
        }
      }
      walk(p);
      if(line===label&&!after.length)line='';   // 번호만 있는 빈 문단
      flush();
      return [...out,...after].flatMap(s=>s.split('\n')).map(s=>s.replace(/[ \t\u00a0\u3000]+/g,' ').trim()).filter(Boolean);
    }
    const lines=[];
    for(const path of paths){
      const xml=await zip.file(path).async('string');length+=xml.length;
      if(length>LIMIT)throw new Error('본문이 너무 커서 처리할 수 없어요. 파일을 나눠주세요.');
      lines.push(...kids(parse(xml).documentElement,'p').flatMap(paragraph));
    }
    return {text:lines.join('\n'),...found};
  }
  /* 표를 칸 배열로 읽는다: [{title, rows:[[글자,…],…]}]. 합친 칸은 차지하는 자리마다 같은 글자를 넣고, title 은 앞 표와 이 표 사이의 문단들이다.
     평가계획서 읽기(shared/eval-plan.js)에서 쓴다. 표 안의 표는 따로 한 표로 읽는다. */
  async function readTables(input){
    const {zip,paths}=await openPackage(input),out=[];let length=0;
    for(const path of paths){
      const xml=await zip.file(path).async('string');length+=xml.length;
      if(length>LIMIT)throw new Error('본문이 너무 커서 처리할 수 없어요. 파일을 나눠주세요.');
      const doc=parse(xml);let before=[];
      for(const p of elements(doc,'p')){
        const cell=ancestor(p,'tc');
        if(!cell){const text=paragraphText(p).trim();if(text)before=[...before.slice(-3),text];}
        for(const tbl of own(p,'tbl')){
          const cells=elements(tbl,'tc').filter(c=>ancestor(c,'tbl')===tbl),rows=[];
          for(const tc of cells){
            const pick=name=>elements(tc,name).find(n=>ancestor(n,'tc')===tc),addr=pick('cellAddr'),span=pick('cellSpan');
            const r=Number(addr?.getAttribute('rowAddr')||0),c=Number(addr?.getAttribute('colAddr')||0);
            const rs=Math.min(500,Number(span?.getAttribute('rowSpan'))||1),cs=Math.min(100,Number(span?.getAttribute('colSpan'))||1);
            const text=elements(tc,'p').filter(x=>ancestor(x,'tc')===tc).map(paragraphText).map(s=>s.trim()).filter(Boolean).join('\n');
            for(let i=r;i<r+rs;i++)for(let j=c;j<c+cs;j++)(rows[i]||=[])[j]=text;
          }
          out.push({title:cell?'':before.join('\n'),rows:Array.from(rows,x=>Array.from(x||[],v=>v??''))});
          if(!cell)before=[];
        }
      }
    }
    return out;
  }
  window.TeskHwpx={open,openPackage,readText,readTables,equationText,build,validatePatches,parse,paragraphText};
})();
