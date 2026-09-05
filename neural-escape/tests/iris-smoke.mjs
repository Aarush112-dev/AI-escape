import { chromium } from 'playwright-core';

const browser = await chromium.launch({
  executablePath: 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
  headless: true,
  args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--disable-extensions']
});
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto('http://127.0.0.1:8765/', { waitUntil: 'domcontentloaded' });
  await page.evaluate(() => localStorage.setItem('neuralEscape.v1', JSON.stringify({
    unlocked: 1, completed: [], completedByDifficulty: { initiate: [] }, selectedDifficulty: 'initiate',
    secrets: [], achievements: [], choices: { memory: 'preserve' }, stats: {},
    currentRun: { level: 1, stage: 3, powerRestored: true, variantSolved: true, secret: false, hints: 0, failures: 0, elapsed: 60, position: [0, 1.65, -18.1], inventory: [], objective: 'Cross the escape iris' }
  })));
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.click('#continue');
  await page.waitForSelector('#complete.show', { timeout: 5000 });
  if (errors.length) throw new Error(errors.join('\n'));
  console.log(JSON.stringify({ glowingIrisPosition: [0, 1.65, -18.1], completionVisible: true }));
} finally {
  await browser.close();
}
