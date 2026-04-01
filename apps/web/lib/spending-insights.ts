import { formatPrice } from './utils';
import type { CategoryBreakdown, SpendingTrend, StoreBreakdown } from '@/types';

/* ── Category Insights ──────────────────────────────────────────────────── */

export function generateCategoryInsights(
  categories: CategoryBreakdown[],
  monthLabel: string,
): string[] {
  if (categories.length === 0) return [`No category breakdown available for ${monthLabel}.`];

  const top = categories[0];
  const insights: string[] = [];

  if (top.percentage > 50) {
    insights.push(
      `${top.categoryName} accounts for ${top.percentage.toFixed(0)}% of your spending in ${monthLabel} — that's quite concentrated.`,
    );
  }

  if (categories.length >= 3) {
    const top3 = categories.slice(0, 3);
    const top3Pct = top3.reduce((s, c) => s + c.percentage, 0);
    const names = top3.map((c) => c.categoryName).join(', ');
    insights.push(
      `Your top 3 categories (${names}) make up ${top3Pct.toFixed(0)}% of spending in ${monthLabel}.`,
    );
  }

  const smallCats = categories.filter((c) => c.percentage < 5 && c.percentage > 0);
  if (smallCats.length >= 3) {
    const smallTotal = smallCats.reduce((s, c) => s + c.totalAmount, 0);
    insights.push(
      `${smallCats.length} categories are each below 5%, but together they add up to ${formatPrice(smallTotal)}.`,
    );
  }

  if (categories.length >= 2) {
    const second = categories[1];
    insights.push(
      `You spent the most on ${top.categoryName} (${top.percentage.toFixed(0)}%) in ${monthLabel}, followed by ${second.categoryName} (${second.percentage.toFixed(0)}%).`,
    );
  } else {
    insights.push(`You spent the most on ${top.categoryName} in ${monthLabel}.`);
  }

  return pickBest(insights, 2);
}

/* ── Trend Insights ─────────────────────────────────────────────────────── */

export function generateTrendInsights(weeklyTrend: SpendingTrend[], monthLabel: string): string[] {
  if (weeklyTrend.length === 0) return ['No weekly trend available for this month.'];

  const insights: string[] = [];
  const totals = weeklyTrend.map((w) => w.totalAmount);
  const avg = totals.reduce((s, t) => s + t, 0) / totals.length;

  let peakIdx = 0;
  for (let i = 1; i < totals.length; i++) {
    if (totals[i] > totals[peakIdx]) peakIdx = i;
  }
  const peakDeviation = avg > 0 ? ((totals[peakIdx] - avg) / avg) * 100 : 0;

  if (peakDeviation > 20) {
    insights.push(
      `Week ${peakIdx + 1} was your highest at ${formatPrice(totals[peakIdx])}, ${peakDeviation.toFixed(0)}% above your weekly average of ${formatPrice(avg)}.`,
    );
  } else {
    insights.push(
      `Your spending peaked at Week ${peakIdx + 1} with ${formatPrice(totals[peakIdx])}. Your weekly average was ${formatPrice(avg)}.`,
    );
  }

  if (totals.length >= 3) {
    const mid = Math.ceil(totals.length / 2);
    const firstHalf = totals.slice(0, mid).reduce((s, t) => s + t, 0) / mid;
    const secondHalf = totals.slice(mid).reduce((s, t) => s + t, 0) / (totals.length - mid);
    const shift = avg > 0 ? ((secondHalf - firstHalf) / avg) * 100 : 0;

    if (shift > 15) {
      insights.push(`Your spending trended upward through ${monthLabel}.`);
    } else if (shift < -15) {
      insights.push(`Your spending trended downward through ${monthLabel}.`);
    } else {
      insights.push(`Your weekly spending stayed relatively stable in ${monthLabel}.`);
    }
  }

  const max = Math.max(...totals);
  const min = Math.min(...totals.filter((t) => t > 0));
  if (min > 0 && max / min > 2) {
    insights.push(
      `Spending varied significantly — from ${formatPrice(min)} to ${formatPrice(max)} across weeks.`,
    );
  }

  const totalTxns = weeklyTrend.reduce((s, w) => s + w.transactionCount, 0);
  const avgTxns = totalTxns / weeklyTrend.length;
  const peakTxnWeek = weeklyTrend.reduce((best, w) =>
    w.transactionCount > best.transactionCount ? w : best,
  );
  if (avgTxns >= 1) {
    insights.push(
      `You averaged ${avgTxns.toFixed(1)} transactions per week, with ${peakTxnWeek.transactionCount} in your busiest week.`,
    );
  }

  return pickBest(insights, 2);
}

/* ── Store Insights ─────────────────────────────────────────────────────── */

export function generateStoreInsights(stores: StoreBreakdown[], monthLabel: string): string[] {
  if (stores.length === 0) return ['No store data available for this month.'];

  const top = stores[0];
  const insights: string[] = [];

  if (stores.length === 1) {
    insights.push(
      `You only shopped at ${top.supermarketName} in ${monthLabel}. Comparing prices across supermarkets could reveal savings.`,
    );
    return insights;
  }

  if (top.percentage > 60) {
    insights.push(
      `${top.percentage.toFixed(0)}% of your spending went to ${top.supermarketName}. Comparing prices at other stores could help save.`,
    );
  }

  const second = stores[1];
  insights.push(
    `You spent the most at ${top.supermarketName} (${top.percentage.toFixed(0)}%), followed by ${second.supermarketName} (${second.percentage.toFixed(0)}%).`,
  );

  return pickBest(insights, 2);
}

/* ── Helpers ────────────────────────────────────────────────────────────── */

function pickBest(insights: string[], n: number): string[] {
  return insights.slice(0, n);
}
