/**
 * Service to handle image generation via Pollinations AI.
 * API Docs: https://pollinations.ai
 *
 * No API key required. Images are generated synchronously by fetching the URL.
 */

const BASE_URL = 'https://image.pollinations.ai/prompt';

// Default generation parameters appended as query string
const DEFAULT_PARAMS = new URLSearchParams({
  width: '1024',
  height: '1024',
  model: 'flux',
  nologo: 'true',
  enhance: 'true',
}).toString();

/**
 * Builds the fully-qualified Pollinations AI image URL for a given prompt.
 *
 * @param {string} prompt  The (already sanitized) text prompt from the user.
 * @returns {string}       The URL that resolves directly to a PNG image.
 * @throws {Error}         If the prompt is empty or not a string.
 */
export function generateImageUrl(prompt) {
  if (!prompt || typeof prompt !== 'string' || prompt.trim() === '') {
    throw new Error('Prompt cannot be empty.');
  }

  // encodeURIComponent handles Türkçe characters, emojis, spaces, and
  // special chars – preventing URL corruption or injection via the path segment.
  const encodedPrompt = encodeURIComponent(prompt.trim());

  return `${BASE_URL}/${encodedPrompt}?${DEFAULT_PARAMS}`;
}

/**
 * Fetches the generated image from Pollinations AI and returns it as a Buffer.
 * Using a Buffer (instead of sending the URL directly to Telegram) avoids
 * Telegram silently failing on long or special-character URLs.
 *
 * @param {string} prompt  The (already sanitized) text prompt from the user.
 * @returns {Promise<Buffer>} Raw image data ready to pass to replyWithPhoto.
 * @throws {Error}            On network errors or non-2xx HTTP responses.
 */
export async function fetchImageBuffer(prompt) {
  const url = generateImageUrl(prompt);

  const response = await fetch(url, {
    // Pollinations can take a few seconds; 60 s is a safe ceiling.
    signal: AbortSignal.timeout(60_000),
  });

  if (!response.ok) {
    throw new Error(
      `Pollinations API responded with HTTP ${response.status} ${response.statusText}`
    );
  }

  const arrayBuffer = await response.arrayBuffer();

  if (arrayBuffer.byteLength === 0) {
    throw new Error('Pollinations API returned an empty image payload.');
  }

  return Buffer.from(arrayBuffer);
}
