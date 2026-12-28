// 업무 자료 규칙 시험(모의 시험만): 모든 조회를 지어낸 값으로 바꾸므로 실제 자료를 읽거나 쓰지 않고, 규칙을 배포하지도 않는다.
const fs=require('node:fs'),assert=require('node:assert/strict');
const base='C:/Users/Choiseungryun/AppData/Roaming/npm/node_modules/firebase-tools/lib/';
const auth=require(base+'auth.js'),{Client}=require(base+'apiv2.js');
(async()=>{
 auth.setActiveAccount({},auth.getGlobalDefaultAccount());
 const api=new Client({urlPrefix:'https://firebaserules.googleapis.com',apiVersion:'v1'}),cases=[];
 const master={email:require('../functions/teacher-access').MASTER_EMAILS[0],email_verified:true};
 // [이름, 로그인한 사람, 자료 주인, 역할, 승인, 토큰, 되는가]
 for(const [label,uid,owner,role,approved,token,allowed] of [['로그인 안 함',null,'teacher','student',false,{},false],['학생','student','teacher','student',false,{},false],['학생이 자기 자리에','student','student','student',false,{},false],['다른 선생님','other','teacher','teacher',true,{},false],
  ['승인 전 선생님','teacher','teacher','teacher',false,{},false],['본인','teacher','teacher','teacher',true,{},true],['관리자가 남의 자료','admin','teacher','master',true,master,false],['관리자 본인','admin','admin','master',true,master,true]])
  for(const col of ['work/jobs','workText/f1','workFile/f1'])for(const method of ['get','list','create','update','delete'])
   cases.push({label:label+' '+col+' '+method,expectation:allowed?'ALLOW':'DENY',request:{path:`/databases/(default)/documents/users/${owner}/${col}`,method,auth:uid?{uid,token}:null,resource:{data:{t:'지어낸 글'}}},resource:{data:{t:'지어낸 글'}},functionMocks:[
    {function:'exists',args:[{anyValue:{}}],result:{value:true}},{function:'get',args:[{anyValue:{}}],result:{value:{data:{ownerUid:'teacher',role,approved}}}}]});
 const res=await api.post('/projects/tesk-pesk:test',{source:{files:[{name:'firestore.rules',content:fs.readFileSync('firestore.rules','utf8')}]},testSuite:{testCases:cases.map(({label,...c})=>c)}},{skipLog:{body:true,resBody:true}});
 const issues=(res.body.issues||[]).filter(i=>i.severity==='ERROR'),out=(res.body.testResults||[]).map((r,i)=>({label:cases[i].label,state:r.state})),bad=out.filter(r=>r.state!=='SUCCESS');
 console.log('오류',issues.length,'/ 맞음',out.length-bad.length,'/',cases.length,bad.slice(0,20));
 assert.equal(issues.length,0);assert.equal(out.length,cases.length);assert.equal(bad.length,0);
})().catch(e=>{console.error(e.message);process.exitCode=1;});
