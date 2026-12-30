const test=require('node:test'),assert=require('node:assert/strict'),S=require('../shared/hwpx-slim.js');
test('그림의 크기와 해상도, 돌림 표시를 읽는다',()=>{
 const png=Buffer.alloc(90);Buffer.from([0x89,0x50,0x4e,0x47,13,10,26,10]).copy(png);png.writeUInt32BE(13,8);png.write('IHDR',12);png.writeUInt32BE(3000,16);png.writeUInt32BE(2000,20);png[25]=2;png.writeUInt32BE(9,33);png.write('pHYs',37);png.writeUInt32BE(11811,41);png.writeUInt32BE(11811,45);png[49]=1;
 let i=S.info(png);assert.deepEqual([i.type,i.w,i.h,Math.round(i.dpi),i.alpha],['png',3000,2000,300,false]);
 const jpg=Buffer.from([0xff,0xd8,0xff,0xe0,0,16,0x4a,0x46,0x49,0x46,0,1,1,1,0,150,0,150,0,0,0xff,0xc0,0,17,8,0x03,0x20,0x04,0xb0,3,1,0x22,0,2,0x11,1,3,0x11,1,0,0,0,0]);
 i=S.info(jpg);assert.deepEqual([i.type,i.w,i.h,i.dpi,i.turn],['jpg',1200,800,150,1]);assert.equal(S.density(jpg,72),true);assert.equal(S.info(jpg).dpi,72);
 const bmp=Buffer.alloc(60);bmp.write('BM');bmp.writeInt32LE(640,18);bmp.writeInt32LE(-480,22);i=S.info(bmp);assert.deepEqual([i.type,i.w,i.h,i.dpi],['bmp',640,480,96]);
 const exif=Buffer.concat([Buffer.from([0xff,0xd8,0xff,0xe1,0,34]),Buffer.from('Exif\0\0'),Buffer.from([0x4d,0x4d,0,42,0,0,0,8,0,1,1,0x12,0,3,0,0,0,1,0,6,0,0,0,0,0,0]),Buffer.from([0xff,0xc0,0,17,8,0x03,0x20,0x04,0xb0,3,1,0x22,0,2,0x11,1,3,0x11,1,0,0])]);assert.equal(S.info(exif).turn,6);
 assert.equal(S.info(Buffer.from('아무것도 아님')),null);
});
test('줄인 뒤에도 종이에 놓인 크기가 같다',()=>{
 for(const [w,h,dpi] of [[4000,3000,300],[2400,1800,96],[5000,700,72],[1601,900,96],[3024,4032,72]]){const t=S.fit({w,h,dpi});assert.ok(Math.max(t.w,t.h)<=1600);assert.ok(Number.isInteger(t.dpi));assert.ok(Math.abs(t.w/t.dpi-w/dpi)/(w/dpi)<.002,'가로');assert.ok(Math.abs(t.h/t.dpi-h/dpi)/(h/dpi)<.003,'세로');}
 assert.deepEqual(S.fit({w:800,h:600,dpi:96}),{w:800,h:600,dpi:96});
});
