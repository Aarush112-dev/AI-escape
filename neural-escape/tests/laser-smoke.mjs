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
  await page.evaluate(() => localStorage.setItem('neuralEscape.v1', JSON.stringify({ unlocked: 5, completed: [1,2,3,4], completedByDifficulty: { initiate: [1,2,3,4] }, selectedDifficulty: 'initiate', secrets: [], achievements: [], choices: {}, stats: {} })));
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.click('[data-open="levels"]');
  await page.click('[data-level="5"]');
  await page.waitForFunction(() => Number(document.querySelector('#game').dataset.laserSegments) >= 2);
  const segments = Number(await page.locator('#game').getAttribute('data-laser-segments'));
  if (errors.length) throw new Error(errors.join('\n'));
  console.log(JSON.stringify({ sector: 5, initialBeamSegments: segments, reflectedRayPresent: segments >= 2 }));
} finally {
  await browser.close();
}
