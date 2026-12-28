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
