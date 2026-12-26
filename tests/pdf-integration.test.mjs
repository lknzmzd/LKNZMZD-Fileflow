import {test} from 'node:test';
import assert from 'node:assert/strict';
import {PDFDocument,degrees,StandardFonts,rgb} from 'pdf-lib';

test('generated PDF survives save/load and page extraction',async()=>{
 const input=await PDFDocument.create();for(let i=0;i<3;i++){const p=input.addPage([300,400]);p.drawText('Page '+(i+1),{x:20,y:350})}
 const bytes=await input.save();const loaded=await PDFDocument.load(bytes);
 assert.equal(loaded.getPageCount(),3);
 const output=await PDFDocument.create();const copied=await output.copyPages(loaded,[2,0]);copied.forEach(p=>output.addPage(p));
 const result=await PDFDocument.load(await output.save());assert.equal(result.getPageCount(),2);
 assert.deepEqual(result.getPages().map(p=>p.getSize()),[{width:300,height:400},{width:300,height:400}]);
});
test('rotation, numbering and watermark produce valid PDF',async()=>{
 const pdf=await PDFDocument.create(),p=pdf.addPage([400,600]);const font=await pdf.embedFont(StandardFonts.Helvetica);
 p.setRotation(degrees(90));p.drawText('1',{x:200,y:18,size:12,font,color:rgb(.25,.25,.25)});
 p.drawText('DRAFT',{x:140,y:300,size:40,font,color:rgb(.25,.25,.25),opacity:.2});
 const reloaded=await PDFDocument.load(await pdf.save({useObjectStreams:true}));
 assert.equal(reloaded.getPageCount(),1);assert.equal(reloaded.getPage(0).getRotation().angle,90);
});
test('metadata removal clears descriptive properties',async()=>{
 const pdf=await PDFDocument.create();pdf.addPage();pdf.setTitle('Secret title');pdf.setAuthor('Secret author');pdf.setSubject('Secret subject');pdf.setKeywords(['secret']);
 pdf.setTitle('');pdf.setAuthor('');pdf.setSubject('');pdf.setKeywords([]);pdf.setCreator('');pdf.setProducer('');
 const loaded=await PDFDocument.load(await pdf.save());
 assert.equal(loaded.getTitle(),'');assert.equal(loaded.getAuthor(),'');assert.equal(loaded.getSubject(),'');
});
