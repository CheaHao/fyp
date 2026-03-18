const fs = require('fs');
const html = JSON.parse(fs.readFileSync('/app/.cache/scraper/034a1f154b68b8fc.json','utf8'));
// Find the first <div class="product-layout
const idx = html.indexOf('<div class="product-layout');
if (idx > -1) {
  const block = html.slice(idx, idx + 3000);
  console.log(block.replace(/\r\n/g, '\n'));
} else {
  console.log('No <div class="product-layout found');
}
