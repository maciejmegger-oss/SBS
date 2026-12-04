const { chromium } = require('playwright');
const path = require('path');
(async () => {
  const b = await chromium.launch();
  let p = await b.newPage();
  await p.goto('file://' + path.resolve('List_Motywacyjny_PL.html'));
  await p.pdf({ path: 'Cover_Letter_Maciej_Megger_PL.pdf', format: 'A4', printBackground: true, preferCSSPageSize: true });
  p = await b.newPage();
  await p.goto('file://' + path.resolve('Scout-Base-System_pitch-deck_PL.html'));
  await p.pdf({ path: 'Scout-Base-System_pitch-deck_PL.pdf', width: '1280px', height: '720px', printBackground: true, preferCSSPageSize: true });
  await b.close();
})();
