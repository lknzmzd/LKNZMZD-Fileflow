import {test,expect} from '@playwright/test';
test('application boots without JavaScript exceptions',async({page})=>{
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto('/');await expect(page.locator('#tool')).toBeVisible();
 await expect(page.locator('#rail button').first()).toBeVisible();
 expect(errors).toEqual([]);
});
test('all tools render options without uncaught errors',async({page})=>{
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto('/');
 const tools=await page.locator('#tool option').evaluateAll(nodes=>nodes.map(n=>n.value));
 expect(tools).toHaveLength(27);
 for(const tool of tools){await page.locator('#tool').selectOption(tool);await expect(page.locator('#tool')).toHaveValue(tool)}
 expect(errors).toEqual([]);
});
test('workflow editor creates and validates a step',async({page})=>{
 await page.goto('/?tool=pipeline');
 await expect(page.locator('#flowSteps')).toBeAttached();
 await expect(page.locator('#workPanel')).toBeVisible();
 await expect(page.locator('#flowAdd')).toBeVisible();
 await page.locator('#flowType').selectOption('rotate');
 await page.locator('#flowAdd').click();
 await expect(page.locator('#flowSteps .page')).toHaveCount(1);
 await page.locator('#flowName').fill('Browser test');
 await page.locator('#flowSave').click();
 await expect(page.locator('#flowTemplates option')).toHaveCount(1);
});
test('annotation editor shows controls and prevents empty processing',async({page})=>{
 await page.goto('/?tool=annotate');
 await expect(page.locator('#annLayer')).toBeAttached();
 await page.locator('#run').click();
 await expect(page.locator('#status')).toContainText('Choose files first');
});
test('file selection updates workspace and clearing resets it',async({page})=>{
 await page.goto('/?tool=metadata');
 await page.locator('#pick').setInputFiles({name:'sample.txt',mimeType:'text/plain',buffer:Buffer.from('fixture')});
 await expect(page.locator('#statFiles')).toHaveText('1');
 await page.locator('#clear').click();
 await expect(page.locator('#statFiles')).toHaveText('0');
});

test('merge exports a valid combined PDF with correct page count',async({page})=>{
 const {PDFDocument}=await import('pdf-lib');
 const make=async(count)=>{const pdf=await PDFDocument.create();for(let i=0;i<count;i++)pdf.addPage([300,400]);return Buffer.from(await pdf.save())};
 await page.goto('/?tool=merge');
 await page.locator('#pick').setInputFiles([
  {name:'first.pdf',mimeType:'application/pdf',buffer:await make(2)},
  {name:'second.pdf',mimeType:'application/pdf',buffer:await make(3)}
 ]);
 const downloadPromise=page.waitForEvent('download');
 await page.locator('#run').click();
 const download=await downloadPromise;
 expect(download.suggestedFilename()).toBe('fileflow.pdf');
 const data=await download.createReadStream();const chunks=[];for await(const chunk of data)chunks.push(chunk);
 const result=await PDFDocument.load(Buffer.concat(chunks));
 expect(result.getPageCount()).toBe(5);
 await expect(page.locator('#status')).toContainText('Finished');
});
test('extract page range exports selected pages only',async({page})=>{
 const {PDFDocument}=await import('pdf-lib');const input=await PDFDocument.create();
 for(let i=0;i<4;i++)input.addPage([300+i*10,400]);
 await page.goto('/?tool=split');
 await page.locator('#pick').setInputFiles({name:'input.pdf',mimeType:'application/pdf',buffer:Buffer.from(await input.save())});
 await page.locator('#pages').fill('2,4');
 const pending=page.waitForEvent('download');await page.locator('#run').click();
 const dl=await pending;const chunks=[];for await(const chunk of await dl.createReadStream())chunks.push(chunk);
 const output=await PDFDocument.load(Buffer.concat(chunks));
 expect(output.getPageCount()).toBe(2);
 expect(output.getPages().map(p=>p.getWidth())).toEqual([310,330]);
});
test('rejects invalid PDF content without downloading',async({page})=>{
 await page.goto('/?tool=merge');
 await page.locator('#pick').setInputFiles({name:'fake.pdf',mimeType:'application/pdf',buffer:Buffer.from('not a pdf')});
 await page.locator('#run').click();
 await expect(page.locator('#status')).toContainText('Invalid PDF header');
 await expect(page.locator('#outputShelf')).toBeHidden();
});

test('scanner exports real multi-page PDF from generated images',async({page})=>{
 const {PDFDocument}=await import('pdf-lib');
 await page.goto('/?tool=scanner');
 const png=await page.evaluate(()=>{const c=document.createElement('canvas');c.width=80;c.height=120;const ctx=c.getContext('2d');ctx.fillStyle='white';ctx.fillRect(0,0,80,120);ctx.fillStyle='black';ctx.fillRect(10,10,50,40);return c.toDataURL('image/png').split(',')[1]});
 const buffer=Buffer.from(png,'base64');
 await page.locator('#pick').setInputFiles([
  {name:'scan-one.png',mimeType:'image/png',buffer},
  {name:'scan-two.png',mimeType:'image/png',buffer}
 ]);
 await expect(page.locator('#statFiles')).toHaveText('2');
 await page.locator('#scanRotation').selectOption('90');
 await page.locator('#scanFilter').selectOption('gray');
 const pending=page.waitForEvent('download');await page.locator('#run').click();
 const dl=await pending;expect(dl.suggestedFilename()).toBe('scanned-document.pdf');
 const chunks=[];for await(const chunk of await dl.createReadStream())chunks.push(chunk);
 const output=await PDFDocument.load(Buffer.concat(chunks));
 expect(output.getPageCount()).toBe(2);
 expect(output.getPage(0).getWidth()).toBeGreaterThan(output.getPage(0).getHeight());
 expect(output.getPage(1).getHeight()).toBeGreaterThan(output.getPage(1).getWidth());
 await expect(page.locator('#status')).toContainText('Finished');
});
test('scanner ZIP export includes enhanced JPEG image',async({page})=>{
 const JSZip=(await import('jszip')).default;
 await page.goto('/?tool=scanner');
 const png=await page.evaluate(()=>{const c=document.createElement('canvas');c.width=50;c.height=70;c.getContext('2d').fillRect(5,5,20,20);return c.toDataURL('image/png').split(',')[1]});
 await page.locator('#pick').setInputFiles({name:'scan.png',mimeType:'image/png',buffer:Buffer.from(png,'base64')});
 await page.locator('#scanOutput').selectOption('zip');
 const pending=page.waitForEvent('download');await page.locator('#run').click();
 const dl=await pending;expect(dl.suggestedFilename()).toBe('enhanced-scans.zip');
 const chunks=[];for await(const chunk of await dl.createReadStream())chunks.push(chunk);
 const zip=await JSZip.loadAsync(Buffer.concat(chunks));
 expect(Object.keys(zip.files)).toEqual(['scan-001.jpg']);
 const jpg=await zip.file('scan-001.jpg').async('uint8array');
 expect(Array.from(jpg.slice(0,3))).toEqual([255,216,255]);
});

test('annotation text export creates a valid PDF with an image overlay',async({page})=>{
 const {PDFDocument,PDFName}=await import('pdf-lib');
 const source=await PDFDocument.create();source.addPage([300,400]);
 await page.goto('/?tool=annotate');
 await page.locator('#pick').setInputFiles({name:'annotation-input.pdf',mimeType:'application/pdf',buffer:Buffer.from(await source.save())});
 await page.locator('#annLoad').click();
 await expect(page.locator('#annInfo')).toContainText('Page 1 / 1',{timeout:20000});
 await page.waitForFunction(()=>!loading);
 await page.locator('#annMode').selectOption('text');
 await page.locator('#annText').fill('REVIEWED');
 const layer=page.locator('#annLayer');
 const bounds=await layer.boundingBox();expect(bounds).not.toBeNull();
 await expect(layer).toBeVisible();
 await layer.click({position:{x:bounds.width*.25,y:bounds.height*.3}});
 await expect.poll(()=>page.evaluate(()=>annotationState().pages[0]?.ops.length)).toBe(1);
 const pending=page.waitForEvent('download');await page.locator('#run').click();
 const dl=await pending;expect(dl.suggestedFilename()).toBe('annotated.pdf');
 const chunks=[];for await(const chunk of await dl.createReadStream())chunks.push(chunk);
 const output=await PDFDocument.load(Buffer.concat(chunks));
 expect(output.getPageCount()).toBe(1);
 const resources=output.getPage(0).node.Resources();
 expect(resources).toBeDefined();
 const xobjects=resources.lookup(PDFName.of('XObject'));
 expect(xobjects).toBeDefined();
 expect(xobjects.keys().length).toBeGreaterThan(0);
 await expect(page.locator('#status')).toContainText('Finished');
});

test('annotation undo redo and clear prevent exporting an empty document',async({page})=>{
 const {PDFDocument}=await import('pdf-lib');
 const source=await PDFDocument.create();source.addPage([300,400]);
 await page.goto('/?tool=annotate');
 await page.locator('#pick').setInputFiles({name:'undo.pdf',mimeType:'application/pdf',buffer:Buffer.from(await source.save())});
 await page.locator('#annLoad').click();
 await expect(page.locator('#annInfo')).toContainText('Page 1 / 1',{timeout:20000});
 await page.waitForFunction(()=>!loading);
 await page.locator('#annMode').selectOption('text');
 await page.locator('#annText').fill('FIRST');
 await page.locator('#annLayer').click({position:{x:50,y:50}});
 const counts=()=>page.evaluate(()=>{const p=annotationState().pages[0];return [p.ops.length,p.redo.length]});
 await expect.poll(counts).toEqual([1,0]);
 await page.locator('#annUndo').click();
 await expect.poll(counts).toEqual([0,1]);
 await page.locator('#annRedo').click();
 await expect.poll(counts).toEqual([1,0]);
 await page.locator('#annUndo').click();
 await page.locator('#annText').fill('REPLACEMENT');
 await page.locator('#annLayer').click({position:{x:65,y:65}});
 await expect.poll(counts).toEqual([1,0]);
 page.once('dialog',dialog=>dialog.accept());
 await page.locator('#annClear').click();
 await expect.poll(counts).toEqual([0,0]);
 await page.locator('#run').click();
 await expect(page.locator('#status')).toContainText('Load a PDF and add annotations first');
});

test('OCR review exports corrected text while preserving original word geometry',async({page})=>{
 await page.goto('/?tool=ocrstudio');
 await page.evaluate(()=>{
  const canvas=document.createElement('canvas');canvas.width=80;canvas.height=40;
  canvas.getContext('2d').fillRect(5,5,20,10);
  canvas.toBlob(image=>{
   ocrState().pages=[{text:'Original text',confidence:82,words:[{text:'Original',confidence:82,bbox:{x0:5,y0:5,x1:50,y1:25}}],width:80,height:40,image}];
   drawOCRReview();
  },'image/jpeg');
 });
 await expect(page.locator('#ocrReview textarea')).toHaveValue('Original text');
 await expect(page.locator('#ocrReview')).toContainText('Corrections apply to TXT, JSON and searchable PDF exports.');
 await page.locator('#ocrReview textarea').fill('Corrected text');
 await page.locator('#ocrFind').fill('corrected');
 await expect(page.locator('#ocrMatches')).toContainText('1 matching pages');
 const pending=page.waitForEvent('download');await page.locator('#ocrTxt').click();
 const dl=await pending;expect(dl.suggestedFilename()).toBe('reviewed-ocr.txt');
 const chunks=[];for await(const chunk of await dl.createReadStream())chunks.push(chunk);
 expect(Buffer.concat(chunks).toString('utf8')).toContain('Corrected text');
 const jsonPending=page.waitForEvent('download');await page.locator('#ocrJson').click();
 const jsonDownload=await jsonPending;const jsonChunks=[];for await(const chunk of await jsonDownload.createReadStream())jsonChunks.push(chunk);
 const parsed=JSON.parse(Buffer.concat(jsonChunks).toString('utf8'));
 expect(parsed[0].text).toBe('Corrected text');
 expect(parsed[0].words[0].text).toBe('Original');
 expect(parsed[0]).not.toHaveProperty('image');
 const pdfPending=page.waitForEvent('download');await page.locator('#ocrPdf').click();
 const pdfDownload=await pdfPending;expect(pdfDownload.suggestedFilename()).toBe('searchable-scan.pdf');
 const pdfChunks=[];for await(const chunk of await pdfDownload.createReadStream())pdfChunks.push(chunk);
 const {PDFDocument}=await import('pdf-lib');
 const pdf=await PDFDocument.load(Buffer.concat(pdfChunks));
 expect(pdf.getPageCount()).toBe(1);
 const content=pdf.getPage(0).node.Contents();
 expect(content).toBeDefined();
 await expect(page.locator('#status')).toContainText('1 corrected pages');
});

test('OCR searchable export rejects oversized corrected text instead of silently truncating',async({page})=>{
 await page.goto('/?tool=ocrstudio');
 await page.evaluate(()=>{
  const canvas=document.createElement('canvas');canvas.width=80;canvas.height=40;
  canvas.toBlob(image=>{ocrState().pages=[{text:'Original',confidence:90,words:[{text:'Original',confidence:90,bbox:{x0:1,y0:1,x1:50,y1:20}}],width:80,height:40,image}];drawOCRReview()},'image/jpeg');
 });
 await expect(page.locator('#ocrPdf')).toBeEnabled();
 await page.locator('#ocrReview textarea').fill('corrected '.repeat(4000));
 let downloaded=false;page.on('download',()=>downloaded=true);
 await page.locator('#ocrPdf').click();
 await expect(page.locator('#status')).toContainText('exceeds searchable layer capacity on page 1');
 expect(downloaded).toBe(false);
});
