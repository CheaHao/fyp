const SUPERMARKET_LOGOS = {
  aeon: '/supermarkets/aeon.jpg',
  jayaGrocer: '/supermarkets/jayagrocer.png',
  lotus: '/supermarkets/lotus.png',
  midasMart: '/supermarkets/midasmart.png',
  mydin: '/supermarkets/mydin.png',
} as const;

export function getSupermarketLogoUrl(supermarketName: string | null | undefined): string | null {
  const normalizedName = supermarketName?.trim().toLowerCase();
  if (!normalizedName) return null;
  if (normalizedName.includes('aeon')) return SUPERMARKET_LOGOS.aeon;
  if (normalizedName.includes('jaya') && normalizedName.includes('grocer')) {
    return SUPERMARKET_LOGOS.jayaGrocer;
  }
  if (normalizedName.includes('lotus')) return SUPERMARKET_LOGOS.lotus;
  if (normalizedName.includes('midas')) return SUPERMARKET_LOGOS.midasMart;
  if (normalizedName.includes('mydin')) return SUPERMARKET_LOGOS.mydin;
  return null;
}
