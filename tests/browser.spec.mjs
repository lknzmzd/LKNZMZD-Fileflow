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
