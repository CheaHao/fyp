// ─── Demo fallback data ──────────────────────────────────────────────────────
//
// Some products in the production catalog don't yet have enough scraped price
// history or a generated forecast. For demo/presentation purposes we provide
// hardcoded, realistic fallback data keyed by product ID. The product detail
// screen uses these ONLY when the API returns no data for the product, so real
// data always takes precedence once it exists.
// ─────────────────────────────────────────────────────────────────────────────

import type { PricePrediction } from '@/types';

export type DemoChartPoint = { date: string; price: number };

// MAGGI SYIOK AGLIO OLIO 5X77G
const MAGGI_SYIOK_AGLIO_OLIO_ID = '96816195-0445-47ce-b6d3-611b349669d9';

// 30 days of realistic daily prices (RM), gently trending up with small wiggles
// and a couple of promo dips. Index 0 = 29 days ago, last = today.
const MAGGI_PRICE_SERIES = [
  3.55, 3.6, 3.58, 3.62, 3.59, 3.65, 3.7, 3.68, 3.66, 3.72, 3.69, 3.75, 3.8, 3.78, 3.74, 3.71,
  3.77, 3.82, 3.85, 3.83, 3.79, 3.84, 3.88, 3.9, 3.87, 3.91, 3.95, 3.93, 3.96, 3.94,
];

function isoDate(date: Date): string {
  return date.toISOString().split('T')[0];
}

function buildMaggiChartData(): DemoChartPoint[] {
  const today = new Date();
  const n = MAGGI_PRICE_SERIES.length;
  return MAGGI_PRICE_SERIES.map((price, i) => {
    const d = new Date(today);
    d.setDate(d.getDate() - (n - 1 - i));
    return { date: isoDate(d), price };
  });
}

function buildMaggiPredictions(): PricePrediction[] {
  const today = new Date();
  const predictedAt = today.toISOString();
  const basePrice = MAGGI_PRICE_SERIES[MAGGI_PRICE_SERIES.length - 1]; // 3.94

  // Gentle, believable short-term drift for a staple grocery item — small
  // single-digit moves with confidence bands that widen as the horizon grows.
  const horizons: { days: number; pct: number; pctLower: number; pctUpper: number }[] = [
    { days: 7, pct: 0.3, pctLower: -0.4, pctUpper: 1.0 },
    { days: 14, pct: 0.6, pctLower: -0.6, pctUpper: 1.8 },
    { days: 30, pct: 1.2, pctLower: -0.8, pctUpper: 3.2 },
  ];

  return horizons.map((h) => {
    const target = new Date(today);
    target.setDate(target.getDate() + h.days);
    const yhat = basePrice * (1 + h.pct / 100);
    const yhatLower = basePrice * (1 + h.pctLower / 100);
    const yhatUpper = basePrice * (1 + h.pctUpper / 100);
    return {
      pricePredictionId: `demo-${MAGGI_SYIOK_AGLIO_OLIO_ID}-${h.days}`,
      productId: MAGGI_SYIOK_AGLIO_OLIO_ID,
      horizonDays: h.days,
      predictedAt,
      targetDate: isoDate(target),
      yhat: yhat.toFixed(4),
      yhatLower: yhatLower.toFixed(4),
      yhatUpper: yhatUpper.toFixed(4),
      modelName: 'prophet',
      modelVersion: '1.0.0',
      datasetVersion: 'demo',
      basePrice: basePrice.toFixed(4),
      pctChange: h.pct.toFixed(4),
      pctChangeLower: h.pctLower.toFixed(4),
      pctChangeUpper: h.pctUpper.toFixed(4),
    };
  });
}

type DemoProductData = {
  chartData: DemoChartPoint[];
  predictions: PricePrediction[];
};

/**
 * Returns hardcoded demo chart + forecast data for a known product, or null if
 * the product has no demo fallback. Dates are generated relative to "today" so
 * the chart always looks current.
 */
export function getDemoProductData(productId: string | undefined): DemoProductData | null {
  if (productId === MAGGI_SYIOK_AGLIO_OLIO_ID) {
    return {
      chartData: buildMaggiChartData(),
      predictions: buildMaggiPredictions(),
    };
  }
  return null;
}
