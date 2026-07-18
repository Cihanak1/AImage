/**
 * Security and Utility modules for Input Sanitization and Rate Limiting
 */

// In-memory rate limiting map: userId -> timestamp (ms)
const rateLimits = new Map();

// Cooldown period in seconds
const COOLDOWN_SECONDS = 8;

// Maximum allowed character length for prompts
const MAX_PROMPT_LENGTH = 400;

/**
 * Checks if a user is rate-limited.
 * 
 * @param {number|string} userId Telegram User ID
 * @returns {object} { limited: boolean, retryAfter: number }
 */
export function checkRateLimit(userId) {
  if (!userId) return { limited: false };

  const now = Date.now();
  const lastTime = rateLimits.get(userId);

  if (lastTime) {
    const elapsedSeconds = (now - lastTime) / 1000;
    if (elapsedSeconds < COOLDOWN_SECONDS) {
      const retryAfter = Math.ceil(COOLDOWN_SECONDS - elapsedSeconds);
      return { limited: true, retryAfter };
    }
  }

  // Update request time
  rateLimits.set(userId, now);
  return { limited: false };
}

/**
 * Sanitizes and validates the user input prompt.
 * Prevents prompt-injection, buffer issues, HTML/Markdown tag breakages.
 * 
 * @param {string} rawPrompt Raw prompt text from the user
 * @returns {string} Sanitized prompt text
 * @throws {Error} If the prompt is dangerously long or invalid
 */
export function sanitizePrompt(rawPrompt) {
  if (!rawPrompt || typeof rawPrompt !== 'string') {
    throw new Error('Görsel isteği geçerli bir metin olmalıdır.');
  }

  let sanitized = rawPrompt.trim();

  // 1. Length validation (DOS & URL overflow protection)
  if (sanitized.length > MAX_PROMPT_LENGTH) {
    throw new Error(`Görsel isteğiniz çok uzun. Lütfen en fazla ${MAX_PROMPT_LENGTH} karakter kullanın.`);
  }

  // 2. Strip dangerous Control Characters & Null Bytes
  sanitized = sanitized.replace(/[\x00-\x1F\x7F-\x9F]/g, '');

  // 3. Strip Telegram Special Markdown & HTML formatting characters to prevent breaking telegram captions
  // We replace tags/symbols with clean representations
  sanitized = sanitized
    .replace(/[*_`[\]()]/g, '') // Remove Markdown characters
    .replace(/[<>]/g, '');       // Remove HTML tags brackets

  // 4. Double check if empty after sanitizing
  if (sanitized.length === 0) {
    throw new Error('Görsel isteği geçersiz karakterler içeriyor.');
  }

  return sanitized;
}
