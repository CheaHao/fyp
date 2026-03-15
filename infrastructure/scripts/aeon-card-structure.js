/**
 * AEON — Extract product card HTML structure for building CSS selectors
 */
const { chromium } = require('d:/dev/valuetrack/apps/api/node_modules/playwright');
const path = require('path');
const fs = require('fs');

async function main() {
  const userDataDir = path.join(process.env.TEMP || '/tmp', 'aeon-persistent-profile');
  const context = await chromium.launchPersistentContext(userDataDir, {
    headless: false,
    channel: 'chrome',
    args: ['--disable-blink-features=AutomationControlled'],
    viewport: { width: 1366, height: 768 },
    locale: 'en-MY',
  });

  await context.addInitScript(() => {
    Object.defineProperty(navigator, 'webdriver', { get: () => undefined });
  });

  const page = context.pages()[0] || await context.newPage();

  // Navigate to a category page
  await page.goto('https://myaeon2go.com/products/category/6236298/vegetable', {
    waitUntil: 'networkidle', timeout: 60000,
  });
  await page.waitForTimeout(5000);

  // 1. Get outer HTML of first few product link containers
  console.log('=== Product Link Elements ===');
  const productLinks = await page.evaluate(() => {
    const links = [...document.querySelectorAll('a[href*="/product/"]')];
    // Get the parent containers to find the "card" level
    return links.slice(0, 3).map(link => {
      // Walk up to find the card-level container
      let card = link;
      for (let i = 0; i < 5; i++) {
        if (card.parentElement) card = card.parentElement;
        // Stop at a "card-like" container that has product info
        if (card.querySelector('img') && card.textContent.includes('RM')) break;
      }
      return {
        linkHref: link.getAttribute('href'),
        linkOuterHTML: link.outerHTML.substring(0, 200),
        cardTag: card.tagName,
        cardClass: card.className,
        cardDataAttrs: [...card.attributes].filter(a => a.name.startsWith('data-')).map(a => `${a.name}="${a.value}"`),
        cardOuterHTML: card.outerHTML.substring(0, 500),
        cardChildren: [...card.children].map(c => `${c.tagName}.${c.className?.substring(0, 40)}`),
      };
    });
  });
  productLinks.forEach((p, i) => {
    console.log(`\n--- Product ${i + 1} ---`);
    console.log(`Link: ${p.linkHref}`);
    console.log(`Card tag: ${p.cardTag}`);
    console.log(`Card class: ${p.cardClass}`);
    console.log(`Card data attrs: ${p.cardDataAttrs.join(', ')}`);
    console.log(`Card children: ${p.cardChildren.join(' | ')}`);
    console.log(`Card HTML (first 500): ${p.cardOuterHTML}`);
  });

  // 2. Find a product card container and dump its full structure
  console.log('\n\n=== Full Product Card Structure ===');
  const cardDetails = await page.evaluate(() => {
    const links = [...document.querySelectorAll('a[href*="/product/"]')];
    if (links.length === 0) return null;

    // Find the first product link that's inside a product grid
    const firstLink = links.find(l => l.closest('[class*="grid"], [class*="Grid"], [class*="list"], [class*="List"], section'));
    if (!firstLink) return { note: 'No product found in grid' };

    // Walk up to the card level
    let el = firstLink;
    while (el.parentElement) {
      const parent = el.parentElement;
      // A card usually has multiple siblings (other cards)
      if (parent.children.length >= 5 && parent.querySelector('a[href*="/product/"]')) {
        // Found the grid container — the current el is the card
        break;
      }
      el = parent;
    }

    // Serialize the full card structure
    function serialize(node, depth = 0) {
      if (depth > 8) return '...';
      const tag = node.tagName?.toLowerCase();
      if (!tag) return node.textContent?.trim().substring(0, 80) || '';
      
      const attrs = {};
      if (node.className) attrs.class = node.className.substring(0, 60);
      if (node.getAttribute('href')) attrs.href = node.getAttribute('href').substring(0, 80);
      if (node.getAttribute('src')) attrs.src = node.getAttribute('src').substring(0, 80);
      if (node.getAttribute('alt')) attrs.alt = node.getAttribute('alt').substring(0, 80);
      if (node.getAttribute('data-testid')) attrs['data-testid'] = node.getAttribute('data-testid');
      
      const children = [...node.children].map(c => serialize(c, depth + 1));
      const text = node.children.length === 0 ? node.textContent?.trim().substring(0, 80) : undefined;
      
      return { tag, ...attrs, text, children: children.length > 0 ? children : undefined };
    }

    return {
      card: serialize(el),
      cardOuterHTML: el.outerHTML.substring(0, 2000),
      siblingCount: el.parentElement?.children.length,
      parentClass: el.parentElement?.className?.substring(0, 80),
    };
  });

  console.log('Sibling count:', cardDetails?.siblingCount);
  console.log('Parent class:', cardDetails?.parentClass);
  console.log('\nCard tree:');
  console.log(JSON.stringify(cardDetails?.card, null, 2)?.substring(0, 5000));
  console.log('\nCard outerHTML (2000 chars):');
  console.log(cardDetails?.cardOuterHTML);

  // 3. Get the product grid itself
  console.log('\n\n=== Product Grid / Container ===');
  const gridInfo = await page.evaluate(() => {
    // Find parent of product cards
    const links = [...document.querySelectorAll('a[href*="/product/"]')];
    const parents = new Map();
    links.forEach(l => {
      let el = l;
      for (let i = 0; i < 5; i++) {
        if (el.parentElement) el = el.parentElement;
      }
      const key = el.className || el.tagName;
      if (!parents.has(key)) parents.set(key, { count: 0, el });
      parents.get(key).count++;
    });

    // Find the parent with the most product links
    let bestParent = null;
    let bestCount = 0;
    for (const [key, val] of parents) {
      if (val.count > bestCount) {
        bestCount = val.count;
        bestParent = val.el;
      }
    }

    if (!bestParent) return null;

    return {
      tag: bestParent.tagName,
      class: bestParent.className?.substring(0, 120),
      childCount: bestParent.children.length,
      directChildTags: [...bestParent.children].slice(0, 3).map(c => ({
        tag: c.tagName,
        class: c.className?.substring(0, 60),
        hasProductLink: !!c.querySelector('a[href*="/product/"]'),
      })),
    };
  });
  console.log(JSON.stringify(gridInfo, null, 2));

  // 4. Extract data from first 5 products using the visible text
  console.log('\n\n=== First 5 Products (Raw Extraction) ===');
  const products = await page.evaluate(() => {
    const results = [];
    const links = document.querySelectorAll('a[href*="/product/"]');
    const seen = new Set();

    for (const link of links) {
      const href = link.getAttribute('href');
      if (!href || seen.has(href)) continue;
      seen.add(href);

      // Find card container (walk up until we find one with price text)
      let card = link;
      for (let i = 0; i < 8; i++) {
        if (card.parentElement) card = card.parentElement;
        if (card.textContent?.includes('RM') && card.querySelector('img')) break;
      }

      // Extract name — usually the first text content that matches the alt text
      const img = card.querySelector('img[alt]');
      const altText = img?.getAttribute('alt') || '';
      
      // Find price elements
      const allText = card.innerText || '';
      const priceMatch = allText.match(/RM\s*([\d.]+)/g);
      
      results.push({
        href,
        altText,
        imgSrc: img?.getAttribute('src')?.substring(0, 100),
        prices: priceMatch,
        innerText: allText.substring(0, 300),
      });

      if (results.length >= 5) break;
    }
    return results;
  });

  products.forEach((p, i) => {
    console.log(`\n--- Product ${i + 1} ---`);
    console.log(`  href: ${p.href}`);
    console.log(`  alt: ${p.altText}`);
    console.log(`  img: ${p.imgSrc}`);
    console.log(`  prices: ${JSON.stringify(p.prices)}`);
    console.log(`  text: ${p.innerText?.substring(0, 200)}`);
  });

  // 5. Count total visible products
  const totalProducts = await page.evaluate(() => {
    const links = document.querySelectorAll('a[href*="/product/"]');
    const unique = new Set([...links].map(l => l.getAttribute('href')));
    return unique.size;
  });
  console.log(`\n\nTotal unique product links: ${totalProducts}`);

  // 6. Check for "Load More" or pagination
  console.log('\n=== Pagination / Load More ===');
  const pagination = await page.evaluate(() => {
    const buttons = [...document.querySelectorAll('button')];
    const loadMore = buttons.filter(b => b.textContent.trim().match(/load more|show more|see more|view more/i));
    
    const pagLinks = document.querySelectorAll('[class*="paginat"], [class*="Paginat"], nav[aria-label*="page"]');
    
    // Check for infinite scroll sentinel
    const sentinels = document.querySelectorAll('[class*="sentinel"], [class*="observer"], [class*="infinite"]');
    
    // Check for scroll event listeners / intersection observers
    return {
      loadMoreButtons: loadMore.map(b => ({ text: b.textContent.trim(), class: b.className?.substring(0, 60), visible: b.offsetHeight > 0 })),
      paginationElements: pagLinks.length,
      scrollSentinels: sentinels.length,
      allButtonTexts: buttons.filter(b => b.offsetHeight > 0).map(b => b.textContent.trim().substring(0, 40)),
    };
  });
  console.log(JSON.stringify(pagination, null, 2));

  // 7. Scroll to bottom to trigger lazy load
  console.log('\n=== Scrolling to load more ===');
  const initialCount = await page.evaluate(() => new Set([...document.querySelectorAll('a[href*="/product/"]')].map(l => l.getAttribute('href'))).size);
  console.log(`Before scroll: ${initialCount} unique products`);
  
  for (let i = 0; i < 10; i++) {
    await page.evaluate(() => window.scrollBy(0, 1000));
    await page.waitForTimeout(1500);
  }

  const afterScrollCount = await page.evaluate(() => new Set([...document.querySelectorAll('a[href*="/product/"]')].map(l => l.getAttribute('href'))).size);
  console.log(`After scrolling: ${afterScrollCount} unique products`);

  await context.close();
  console.log('\nDone.');
}

main().catch(console.error);
