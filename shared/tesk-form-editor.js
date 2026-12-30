/* 올린 파일의 글 읽기(HWP, HWPX, PDF, TXT). 양식 채우기는 school-forms.js */
(() => {
  'use strict';
  async function ensureZip(){
    if(window.JSZip)return;
    await new Promise((resolve,reject)=>{const s=document.createElement('script');s.src='shared/tesk-jszip.min.js';s.onload=resolve;s.onerror=()=>reject(new Error('HWPX 읽기 모듈을 불러오지 못했어요. 새로고침해주세요.'));document.head.append(s);});
  }
  async function pdfText(file){
    if(!window.pdfjsLib){await new Promise((resolve,reject)=>{const s=document.createElement('script');s.src='https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js';s.onload=resolve;s.onerror=()=>reject(new Error('PDF 읽기 모듈을 불러오지 못했어요.'));document.head.append(s);});}
    pdfjsLib.GlobalWorkerOptions.workerSrc='https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
    const pdf=await pdfjsLib.getDocument({data:await file.arrayBuffer()}).promise;
    try{
      if(pdf.numPages>60)throw new Error('PDF는 60쪽 이하로 나누어 올려주세요.');
      const pages=[];
      for(let i=1;i<=pdf.numPages;i++){
        const page=await pdf.getPage(i),content=await page.getTextContent();let text='',lastY;
        content.items.forEach(item=>{const y=item.transform?.[5];if(lastY!==undefined&&Math.abs(y-lastY)>3)text+='\n';text+=item.str+(item.hasEOL?'\n':' ');lastY=y;});pages.push(text.trim());
      }
      const text=pages.join('\n\n');if(!text.trim())throw new Error('글자를 추출할 수 없는 이미지 PDF입니다. 텍스트가 있는 PDF 또는 HWPX를 올려주세요.');return text;
    }finally{await pdf.destroy();}
  }
  async function read(file){
    if(file.size>30*1024*1024)throw new Error('파일은 30MB 이하로 올려주세요.');
    const name=file.name.toLowerCase();
    if(name.endsWith('.hwpx')){await ensureZip();const model=await TeskHwpx.open(file);return {text:model.text,model};}
    if(name.endsWith('.pdf'))return {text:await pdfText(file),model:null};
    if(name.endsWith('.hwp'))return {text:(await HwpRead.read(await file.arrayBuffer())).text,model:null};
    if(name.endsWith('.txt'))return {text:await file.text(),model:null};
    throw new Error('한글(HWP·HWPX), PDF, TXT 파일만 읽을 수 있어요.');
  }
  window.TeskForm={read,pdfText,ensureZip};
})();
