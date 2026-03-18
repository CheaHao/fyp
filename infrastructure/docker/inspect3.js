const fs = require('fs');
const html = JSON.parse(fs.readFileSync('/app/.cache/scraper/034a1f154b68b8fc.json','utf8'));
const idx = html.indexOf('product-layout');
if (idx > -1) {
  const block = html.slice(idx, idx + 2500);
  console.log(block.replace(/\r\n/g, '\n').slice(0, 2000));
} else {
  console.log('No product-layout found at all');
}
