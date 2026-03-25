import { formatPrice } from './utils';
import type { CategoryBreakdown, SpendingTrend } from '@/types';

/* ── Types ──────────────────────────────────────────────────────────────── */

export interface SupermarketGroup {
  supermarketName: string;
  total: number;
  transactionCount: number;
  percentage: number;
}

/* ── Category Insights ──────────────────────────────────────────────────── */

export function generateCategoryInsights(
  categories: CategoryBreakdown[],
  monthLabel: string,
): string[] {
  if (categories.length === 0) return [`No category breakdown available for ${monthLabel}.`];

  const top = categories[0];
  const insights: string[] = [];

  // 1. Concentration warning — top category dominates
  if (top.percentage > 50) {
    insights.push(
      `${top.categoryName} accounts for ${top.percentage.toFixed(0)}% of your spending in ${monthLabel} — that's quite concentrated.`,
    );
  }

  // 2. Top-3 dominance when there are enough categories
  if (categories.length >= 3) {
    const top3 = categories.slice(0, 3);
    const top3Pct = top3.reduce((s, c) => s + c.percentage, 0);
    const names = top3.map((c) => c.categoryName).join(', ');
    insights.push(
      `Your top 3 categories (${names}) make up ${top3Pct.toFixed(0)}% of spending in ${monthLabel}.`,
    );
  }

  // 3. Small-category accumulation
  const smallCats = categories.filter((c) => c.percentage < 5 && c.percentage > 0);
  if (smallCats.length >= 3) {
    const smallTotal = smallCats.reduce((s, c) => s + c.total, 0);
    insights.push(
      `${smallCats.length} categories are each below 5%, but together they add up to ${formatPrice(smallTotal)}.`,
    );
  }

  // 4. Fallback — always push top + runner-up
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
  const totals = weeklyTrend.map((w) => w.total);
  const avg = totals.reduce((s, t) => s + t, 0) / totals.length;

  // Find peak week
  let peakIdx = 0;
  for (let i = 1; i < totals.length; i++) {
    if (totals[i] > totals[peakIdx]) peakIdx = i;
  }
  const peakDeviation = avg > 0 ? ((totals[peakIdx] - avg) / avg) * 100 : 0;

  // 1. Peak vs average (only when deviation is significant)
  if (peakDeviation > 20) {
    insights.push(
      `Week ${peakIdx + 1} was your highest at ${formatPrice(totals[peakIdx])}, ${peakDeviation.toFixed(0)}% above your weekly average of ${formatPrice(avg)}.`,
    );
  } else {
    insights.push(
      `Your spending peaked at Week ${peakIdx + 1} with ${formatPrice(totals[peakIdx])}. Your weekly average was ${formatPrice(avg)}.`,
    );
  }

  // 2. Trend direction — simple linear comparison of first half vs second half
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

  // 3. Volatility
  const max = Math.max(...totals);
  const min = Math.min(...totals.filter((t) => t > 0));
  if (min > 0 && max / min > 2) {
    insights.push(
      `Spending varied significantly — from ${formatPrice(min)} to ${formatPrice(max)} across weeks.`,
    );
  }

  // 4. Transaction frequency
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

/* ── Supermarket Insights ───────────────────────────────────────────────── */

export function generateSupermarketInsights(
  supermarketGroups: SupermarketGroup[],
  monthLabel: string,
): string[] {
  if (supermarketGroups.length === 0) return ['No supermarket data available for this month.'];

  const top = supermarketGroups[0];
  const insights: string[] = [];

  // 1. Single-store warning
  if (supermarketGroups.length === 1) {
    insights.push(
      `You only shopped at ${top.supermarketName} in ${monthLabel}. Comparing prices across supermarkets could reveal savings.`,
    );
    return insights;
  }

  // 2. Share dominance
  if (top.percentage > 60) {
    insights.push(
      `${top.percentage.toFixed(0)}% of your spending went to ${top.supermarketName}. Comparing prices at other stores could help save.`,
    );
  }

  // 3. Basket size comparison
  const second = supermarketGroups[1];
  const topAvg = top.transactionCount > 0 ? top.total / top.transactionCount : 0;
  const secondAvg = second.transactionCount > 0 ? second.total / second.transactionCount : 0;
  if (topAvg > 0 && secondAvg > 0) {
    insights.push(
      `Average basket at ${top.supermarketName} is ${formatPrice(topAvg)} vs ${formatPrice(secondAvg)} at ${second.supermarketName}.`,
    );
  }

  // 4. Visit frequency
  if (top.transactionCount > 1 || second.transactionCount > 1) {
    insights.push(
      `You visited ${top.supermarketName} ${top.transactionCount} time${top.transactionCount !== 1 ? 's' : ''} and ${second.supermarketName} ${second.transactionCount} time${second.transactionCount !== 1 ? 's' : ''} in ${monthLabel}.`,
    );
  }

  // 5. Fallback
  insights.push(
    `You spent the most at ${top.supermarketName} (${top.percentage.toFixed(0)}%), followed by ${second.supermarketName} (${second.percentage.toFixed(0)}%).`,
  );

  return pickBest(insights, 2);
}

/* ── Helpers ────────────────────────────────────────────────────────────── */

/**
 * Pick the first `n` insights (they're already ordered by priority/specificity
 * in each generator — earlier = more interesting pattern detected).
 */
function pickBest(insights: string[], n: number): string[] {
  return insights.slice(0, n);
}
