// ─── TRANSLATION SERVICE ────────────────────────────────────────────────────
//
// Translates Malay (Bahasa Malaysia) product names to English using
// Google's Gemini LLM API via REST. Used by Step 2 of the OpenDOSM import
// pipeline to improve fuzzy matching accuracy — the products table contains
// English names from retailer catalogs, so translating Malay OpenDOSM names
// before pg_trgm matching significantly improves match quality.
//
// Free-tier rate limits for gemini-2.5-flash-lite:
//   - 15 requests per minute (RPM)
//   - 250,000 tokens per minute (TPM)
//   - 500 requests per day (RPD)
//
// The service handles chunking (50 items/request), rate limiting (5s delay
// between chunks), and retry with exponential backoff on 429 responses.
// On any unrecoverable failure, it gracefully degrades by returning the
// original Malay text — the pipeline continues with lower match quality.
// ─────────────────────────────────────────────────────────────────────────────

import { Injectable, Logger } from '@nestjs/common';

/** Gemini model ID — flash-lite variant, cheapest and fastest for translation tasks */
const GEMINI_MODEL = 'gemini-2.5-flash-lite';

/** Gemini REST API endpoint for content generation */
const GEMINI_API_URL = `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent`;

/**
 * Maximum items per single Gemini API request.
 * 50 product names × ~10 tokens each = ~500 input tokens + ~500 output tokens.
 * Well within the 250K TPM limit.
 */
const BATCH_CHUNK_SIZE = 50;

/** Maximum retry attempts for transient failures (429 rate limit, network errors) */
const MAX_RETRIES = 3;

/** Initial backoff delay in ms — doubles on each retry (2s → 4s → 8s) */
const INITIAL_BACKOFF_MS = 2000;

/**
 * Delay between chunk requests in ms. At 5s per request, we stay well under
 * the 15 RPM limit (12 requests/minute). Provides headroom for retries.
 */
const CHUNK_DELAY_MS = 5000;

@Injectable()
export class TranslationService {
  private readonly logger = new Logger(TranslationService.name);

  /**
   * Read API key from environment variable at runtime.
   * Getter is used instead of constructor injection so the service can be
   * instantiated even when the key is missing — callers check isAvailable().
   */
  private get apiKey(): string {
    return process.env.GEMINI_API_KEY ?? '';
  }

  /** Check if the Gemini API key is configured. Missing key = translation unavailable. */
  isAvailable(): boolean {
    return this.apiKey.length > 0;
  }

  /**
   * Translate an array of Malay product names to English.
   *
   * Splits texts into chunks of BATCH_CHUNK_SIZE (50), sends each chunk to
   * the Gemini API with a CHUNK_DELAY_MS (5s) pause between requests to
   * respect rate limits. Each chunk is independently retried on failure.
   *
   * @param texts  Array of Malay product names (e.g. ["Susu Tepung", "Gula Pasir"])
   * @returns      Array of English translations in the same order and length.
   *               On failure, original Malay texts are returned as fallback.
   */
  async translateBatch(texts: string[]): Promise<string[]> {
    if (texts.length === 0) return [];

    const results: string[] = [];

    for (let i = 0; i < texts.length; i += BATCH_CHUNK_SIZE) {
      const chunk = texts.slice(i, i + BATCH_CHUNK_SIZE);
      const translated = await this.translateChunk(chunk);
      results.push(...translated);
      this.logger.log(`Translated ${Math.min(i + BATCH_CHUNK_SIZE, texts.length)}/${texts.length}`);

      // Rate-limit pause between chunks to stay safely under 15 RPM.
      // Skipped after the last chunk since there's nothing left to send.
      if (i + BATCH_CHUNK_SIZE < texts.length) {
        await new Promise((r) => setTimeout(r, CHUNK_DELAY_MS));
      }
    }

    return results;
  }

  /**
   * Translate a single text from Malay to English.
   * Convenience wrapper around translateChunk() for one-off calls.
   */
  async translate(text: string): Promise<string> {
    const [result] = await this.translateChunk([text]);
    return result;
  }

  /**
   * Send a single chunk (≤50 items) to the Gemini API for translation.
   *
   * Prompt format: a numbered list of Malay names with instructions to return
   * a JSON array. The response is parsed to extract the JSON array, with
   * fallback handling for markdown code fences, length mismatches, and errors.
   *
   * Retry strategy:
   *   - 429 (rate limit): exponential backoff (2s → 4s → 8s) + retry
   *   - Network errors: same backoff + retry
   *   - Other HTTP errors: return original texts immediately (no retry)
   *   - All retries exhausted: return original texts as graceful degradation
   *
   * @param texts  Array of ≤50 Malay product names
   * @returns      Same-length array of English translations (or originals on failure)
   */
  private async translateChunk(texts: string[]): Promise<string[]> {
    // Build a numbered prompt for the LLM. Numbering helps the model maintain
    // correct order and makes it easier to verify output alignment.
    const numbered = texts.map((t, i) => `${i + 1}. ${t}`).join('\n');
    const prompt =
      `Translate the following Malaysian/Malay product names to English. ` +
      `Return ONLY a JSON array of translated strings in the same order, no extra text.\n\n${numbered}`;

    // Gemini REST API request body.
    // Low temperature (0.1) to get consistent, deterministic translations.
    // maxOutputTokens: 4096 is generous — 50 product names rarely exceed 1K tokens.
    const body = {
      contents: [{ parts: [{ text: prompt }] }],
      generationConfig: {
        temperature: 0.1,
        maxOutputTokens: 4096,
      },
    };

    for (let attempt = 0; attempt <= MAX_RETRIES; attempt++) {
      try {
        const response = await fetch(`${GEMINI_API_URL}?key=${this.apiKey}`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
        });

        if (response.status === 429) {
          if (attempt < MAX_RETRIES) {
            const backoff = INITIAL_BACKOFF_MS * Math.pow(2, attempt);
            this.logger.warn(
              `Gemini rate limited (429), retrying in ${backoff}ms (attempt ${attempt + 1}/${MAX_RETRIES})`,
            );
            await new Promise((r) => setTimeout(r, backoff));
            continue;
          }
          this.logger.warn(`Gemini rate limited after ${MAX_RETRIES} retries, returning originals`);
          return texts;
        }

        if (!response.ok) {
          const errText = await response.text();
          this.logger.warn(`Gemini API error ${response.status}: ${errText.substring(0, 200)}`);
          return texts;
        }

        const json = (await response.json()) as {
          candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
        };

        // Navigate the Gemini response structure to extract the generated text.
        // Shape: { candidates: [{ content: { parts: [{ text: "..." }] } }] }
        const rawText = json.candidates?.[0]?.content?.parts?.[0]?.text ?? '';

        // Extract a JSON array from the response text. Gemini sometimes wraps
        // its output in markdown code fences like ```json [...] ```, so we search
        // for the first [...] pattern rather than parsing the whole response.
        const jsonMatch = rawText.match(/\[[\s\S]*\]/);
        if (!jsonMatch) {
          this.logger.warn(`Gemini response not parseable as JSON array, returning originals`);
          return texts;
        }

        const parsed: unknown = JSON.parse(jsonMatch[0]);

        // Validate that we got the right number of translations back.
        // LLMs occasionally merge, split, or drop items in the output.
        if (!Array.isArray(parsed) || parsed.length !== texts.length) {
          this.logger.warn(
            `Gemini returned ${Array.isArray(parsed) ? parsed.length : 'non-array'} items, expected ${texts.length}`,
          );
          // Graceful degradation: use whatever translations we got, fill gaps
          // with original Malay text. Better than throwing away all translations.
          if (Array.isArray(parsed)) {
            return texts.map((orig, i) => (typeof parsed[i] === 'string' ? parsed[i] : orig));
          }
          return texts;
        }

        // Map each result, falling back to original if an individual item is
        // not a string (e.g. null, number). This handles edge cases gracefully.
        return parsed.map((item, i) => (typeof item === 'string' ? item : texts[i]));
      } catch (err) {
        if (attempt < MAX_RETRIES) {
          const backoff = INITIAL_BACKOFF_MS * Math.pow(2, attempt);
          this.logger.warn(
            `Gemini request failed (attempt ${attempt + 1}/${MAX_RETRIES}): ${(err as Error).message}`,
          );
          await new Promise((r) => setTimeout(r, backoff));
          continue;
        }
        this.logger.warn(`Gemini failed after ${MAX_RETRIES} retries: ${(err as Error).message}`);
        return texts;
      }
    }

    return texts;
  }
}
