import { chromium } from 'playwright-core';
import { access } from 'node:fs/promises';

const executablePath = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
await access(executablePath);
const browser = await chromium.launch({
  executablePath,
  headless: true,
  args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--disable-extensions']
});
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
const errors = [];
page.on('pageerror', error => errors.push(`pageerror: ${error.message}`));
page.on('response', response => { if (response.status() >= 400) errors.push(`response: ${response.status()} ${response.url()}`); });
page.on('console', message => { if (message.type() === 'error' && !message.text().includes('Failed to load resource')) errors.push(`console: ${message.text()}`); });
const response = await page.goto('http://127.0.0.1:8765/', { waitUntil: 'networkidle' });
if (!response?.ok()) errors.push(`HTTP status ${response?.status()}`);
await page.waitForSelector('#menu.show');
await page.waitForSelector('#new-game');
const title = await page.title();
const menuTitle = await page.locator('.brand h1').innerText();
await page.screenshot({ path: 'runtime-smoke.png', fullPage: true });
await page.click('#new-game');
await page.waitForSelector('#hud:not(.hidden)');
await page.waitForFunction(() => document.querySelector('#game').dataset.playerPosition);
const beforeMove = (await page.locator('#game').getAttribute('data-player-position')).split(',').map(Number);
await page.keyboard.down('KeyW');
await page.waitForTimeout(700);
await page.keyboard.up('KeyW');
const afterMove = (await page.locator('#game').getAttribute('data-player-position')).split(',').map(Number);
const displacement = Math.hypot(afterMove[0]-beforeMove[0], afterMove[2]-beforeMove[2]);
if (displacement < 0.25) throw new Error(`Movement regression: displacement was ${displacement.toFixed(3)}m`);
await page.reload({ waitUntil: 'domcontentloaded' });
await page.evaluate(() => {
  localStorage.setItem('neuralEscape.v1', JSON.stringify({
    unlocked: 1, completed: [], completedByDifficulty: { initiate: [] }, selectedDifficulty: 'initiate',
    secrets: [], achievements: [], choices: { memory: 'preserve' }, stats: {},
    currentRun: { level: 1, stage: 3, powerRestored: true, variantSolved: true, secret: false, hints: 0, failures: 0, elapsed: 60, position: [0, 1.65, -18.1], inventory: [], objective: 'Cross the escape iris' }
  }));
});
await page.reload({ waitUntil: 'domcontentloaded' });
await page.click('#continue');
await page.waitForSelector('#complete.show', { timeout: 5000 });
const irisCompletionVerified = await page.locator('#stats').innerText();
if (!irisCompletionVerified.includes('SECTOR')) throw new Error('Visible glowing escape iris did not produce completion statistics');
await page.reload({ waitUntil: 'domcontentloaded' });
const loadedSectors = [];
for (let level = 1; level <= 20; level++) {
  await page.evaluate(() => {
    localStorage.setItem('neuralEscape.v1', JSON.stringify({ unlocked: 21, completed: [], completedByDifficulty: { initiate: [] }, selectedDifficulty: 'initiate', secrets: [], achievements: [], choices: {}, stats: {} }));
  });
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.evaluate(({ level }) => {
    document.querySelector('[data-open="levels"]').click();
    document.querySelector(`[data-level="${level}"]`).click();
  }, { level });
  await page.waitForTimeout(80);
  loadedSectors.push(await page.locator('#level-name').innerText());
  await page.reload({ waitUntil: 'domcontentloaded' });
}
for (const mode of ['operative', 'architect', 'singularity']) {
  await page.evaluate(mode => {
    localStorage.setItem('neuralEscape.v1', JSON.stringify({ unlocked: 21, completed: [], completedByDifficulty: { initiate: Array.from({length:20},(_,i)=>i+1), operative: [], architect: [] }, selectedDifficulty: mode, secrets: [], achievements: [], choices: {}, stats: {} }));
  }, mode);
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.evaluate(() => {
    document.querySelector('[data-open="levels"]').click();
    document.querySelector('[data-level="12"]').click();
  });
  await page.waitForTimeout(100);
  await page.reload({ waitUntil: 'domcontentloaded' });
}
await browser.close();
if (errors.length) throw new Error(errors.join('\n'));
if (loadedSectors.length !== 20 || new Set(loadedSectors).size !== 20) throw new Error(`Campaign load coverage invalid: ${loadedSectors.join(', ')}`);
console.log(JSON.stringify({ title, menuTitle: menuTitle.replace(/\s+/g, ' '), movementDisplacement: +displacement.toFixed(3), escapeIrisCompletion: true, sectorsLoaded: loadedSectors.length, difficultyVariantsLoaded: 3, runtimeErrors: 0 }));
