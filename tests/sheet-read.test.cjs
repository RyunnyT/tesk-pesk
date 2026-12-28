// 엑셀과 워드의 표 읽기 (shared/sheet-read.js)
const test=require('node:test'),assert=require('node:assert/strict'),S=require('../shared/sheet-read.js'),X=require('../shared/tesk-xlsx.js');
const book=(sheetXml,{shared='',styles='',more={}}={})=>{const f={'xl/workbook.xml':'<workbook><sheets><sheet name="학사일정" sheetId="1" r:id="rId1"/></sheets></workbook>','xl/_rels/workbook.xml.rels':'<Relationships><Relationship Id="rId1" Target="worksheets/sheet1.xml"/></Relationships>','xl/worksheets/sheet1.xml':sheetXml,'xl/sharedStrings.xml':shared,'xl/styles.xml':styles,...more};return S.xlsx(Object.keys(f),async n=>f[n]||'');};
test('엑셀: 글자, 숫자로 담긴 날짜, 합친 칸',async()=>{
 const t=await book('<worksheet><sheetData><row r="1"><c r="A1" t="s"><v>0</v></c><c r="C1" t="inlineStr"><is><t>행사 &amp; 내용</t></is></c></row><row r="3"><c r="A3" s="1"><v>46448</v></c><c r="B3" s="0"><v>46448</v></c><c r="C3" t="s"><v>1</v></c></row></sheetData><mergeCells count="1"><mergeCell ref="A1:B1"/></mergeCells></worksheet>',
  {shared:'<sst><si><t>날짜</t></si><si><r><t>개학</t></r><r><t>식</t></r><rPh sb="0"><t>안 보임</t></rPh></si></sst>',styles:'<styleSheet><cellXfs count="2"><xf numFmtId="0"/><xf numFmtId="14"/></cellXfs></styleSheet>'});
 assert.equal(t[0].title,'학사일정');assert.deepEqual(t[0].rows,[['날짜','날짜','행사 & 내용'],['2027-03-02','46448','개학식']]);
});
test('엑셀: 직접 만든 날짜 모양과 시간 모양을 가른다',()=>{
 assert.deepEqual(S.dateStyles('<numFmts><numFmt numFmtId="180" formatCode="m&quot;월&quot; d&quot;일&quot;"/><numFmt numFmtId="181" formatCode="h:mm"/><numFmt numFmtId="182" formatCode="#,##0"/></numFmts><cellXfs><xf numFmtId="180"/><xf numFmtId="181"/><xf numFmtId="182"/></cellXfs>'),[true,false,false]);
 assert.equal(S.serial(46448),'2027-03-02');assert.equal(S.serial(46448-1462,true),'2027-03-02');
});
test('엑셀: 테스크가 만든 표도 다시 읽는다',async()=>{const t=await book(X.sheetXml({headers:['월','일','행사'],rows:[['3','2','개학식']]}));assert.deepEqual(t[0].rows,[['월','일','행사'],['3','2','개학식']]);});
test('워드: 합친 칸과 표 앞 제목',()=>{
 const p=s=>'<w:p><w:r><w:t>'+s+'</w:t></w:r></w:p>',t=S.docx('<w:body>'+p('학사일정')+'<w:tbl><w:tr><w:tc><w:tcPr><w:gridSpan w:val="2"/></w:tcPr>'+p('3월')+'</w:tc></w:tr><w:tr><w:tc><w:tcPr><w:vMerge w:val="restart"/></w:tcPr>'+p('2')+'</w:tc><w:tc>'+p('개학식')+p('입학식')+'</w:tc></w:tr><w:tr><w:tc><w:tcPr><w:vMerge/></w:tcPr><w:p/></w:tc><w:tc>'+p('급식')+'</w:tc></w:tr></w:tbl></w:body>');
 assert.deepEqual(t,[{title:'학사일정',rows:[['3월','3월'],['2','개학식\n입학식'],['2','급식']]}]);
});
