const { chromium } = require('playwright');
const path = require('path');
(async () => {
  const b = await chromium.launch();
  for (const l of ['EN','PL']) {
    const p = await b.newPage();
    await p.goto('file://' + path.resolve(`Portfolio_Maciej_Megger_${l}.html`));
    await p.waitForLoadState('networkidle');
    await p.pdf({ path: `Portfolio_Maciej_Megger_${l}.pdf`, width:'210mm', height:'297mm', printBackground:true, preferCSSPageSize:true });
  }
  await b.close();
})();
