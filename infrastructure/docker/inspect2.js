const fs = require('fs');
const html = JSON.parse(fs.readFileSync('/app/.cache/scraper/034a1f154b68b8fc.json','utf8'));
// Find the first product-thumb block
const thumbMatch = html.match(/<div class="product-thumb">([\s\S]*?)<\/div>\s*<\/div>\s*<\/div>/);
if (thumbMatch) {
  // Extract just the structure (first 1500 chars)
  console.log(thumbMatch[0].slice(0, 1500));
} else {
  console.log('No product-thumb found');
  // Try finding a product-layout div
  const layoutMatch = html.match(/<div class="product-layout[^"]*">([\s\S]{0,2000})/);
  if (layoutMatch) console.log('Layout found:', layoutMatch[0].slice(0, 1500));
}
