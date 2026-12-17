// reserved system names
export const RESERVED_USERNAMES = new Set([
  'admin',
  'administrator',
  'root',
  'system',
  'moderator',
  'mod',
  'support',
  'help',
  'security',
  'superuser',
  'staff',
  'api',
  'null',
  'undefined',
  'everyone',
  'bot',
  'transcendence',
  'ft_transcendence',
  'official',
  'auth',
  'login',
  'register',
  'logout',
  'settings',
  'profile',
  'dashboard',
  'analytics',
  'gallery',
  'artwork',
  'artworks',
  'explore',
  'me',
  'user',
  'users',
  'chat',
  'messages',
  'inbox',
  'feed',
  'notifications',
  'test',
]);

// short banned words checked with word boundaries
export const BANNED_WORDS_EXACT = new Set([
  'fdp',
  'ntm',
  'tg',
  'pd',
  'fag',
]);

// offensive terms and slurs
export const BANNED_WORDS = new Set([
  // english
  'nigger',
  'nigga',
  'faggot',
  'kike',
  'chink',
  'spic',
  'gook',
  'retard',
  'hitler',
  'nazi',
  'swastika',
  'pedophile',
  'pedo',
  'rapist',
  'rape',
  'terrorist',
  'isis',
  'killall',
  'suicide',

  // french
  'connard',
  'connasse',
  'salope',
  'salopard',
  'batard',
  'encule',
  'enculer',
  'pute',
  'putain',
  'pouffiasse',
  'filsdepute',
  'pede',
  'pedale',
  'tapette',
  'gouine',
  'tarlouze',
  'bougnoule',
  'bicot',
  'macaque',
  'chinetoque',
  'niakoue',
  'youpin',
  'negre',
  'negresse',
  'crouille',
  'triso',
  'mongolien',
  'gogol',
  'tagueule',
  'niqueta',
  'niquesa',
]);

/** @brief replaces accents and leetspeak characters */
function normalizeLeetspeak(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFD') // drop accents
    .replace(/[\u0300-\u036f]/g, '')
    // replace cyrillic lookalikes
    .replace(/[\u0430\u0410]/g, 'a')
    .replace(/[\u0432\u0412\u044c\u042c]/g, 'b')
    .replace(/[\u0441\u0421]/g, 'c')
    .replace(/[\u0435\u0415\u0451\u0401]/g, 'e')
    .replace(/[\u04bb\u04ba]/g, 'h')
    .replace(/[\u0456\u0406\u0457\u0407]/g, 'i')
    .replace(/[\u0458\u0408]/g, 'j')
    .replace(/[\u043a\u041a]/g, 'k')
    .replace(/[\u043c\u041c]/g, 'm')
    .replace(/[\u043e\u041e]/g, 'o')
    .replace(/[\u0440\u0420]/g, 'p')
    .replace(/[\u0455\u0405]/g, 's')
    .replace(/[\u0442\u0422]/g, 't')
    .replace(/[\u0443\u0423]/g, 'u')
    .replace(/[\u0445\u0425]/g, 'x')
    .replace(/0/g, 'o')
    .replace(/1/g, 'i')
    .replace(/3/g, 'e')
    .replace(/4/g, 'a')
    .replace(/5/g, 's')
    .replace(/7/g, 't')
    .replace(/8/g, 'b')
    .replace(/@/g, 'a')
    .replace(/\$/g, 's')
    .replace(/!/g, 'i')
    .replace(/[\W_]/g, ''); // strip spaces and symbols
}

export interface ValidationResult<T = string> {
  isValid: boolean;
  code?: string; // identifiant stable de l'erreur, traduit côté front (dictionnaire api_errors)
  error?: string;
  sanitized?: T;
}

/**
 * @brief validates a username against length, charset, reserved names and bad words
 * @param rawUsername input string
 * @return validation status and sanitized value
 */
export function validateUsername(rawUsername: unknown): ValidationResult {
  if (typeof rawUsername !== 'string') {
    return { isValid: false, code: 'USERNAME_INVALID', error: 'Username must be a string' };
  }

  const trimmed = rawUsername.trim();

  if (trimmed.length < 3) {
    return { isValid: false, code: 'USERNAME_TOO_SHORT', error: 'Username must be at least 3 characters long' };
  }

  if (trimmed.length > 20) {
    return { isValid: false, code: 'USERNAME_TOO_LONG', error: 'Username must not exceed 20 characters' };
  }

  // allowed characters: letters, numbers, underscores and hyphens
  const validPattern = /^[a-zA-Z0-9_-]+$/;
  if (!validPattern.test(trimmed)) {
    return {
      isValid: false,
      code: 'USERNAME_INVALID_CHARS', error: 'Username may only contain letters, numbers, underscores, and hyphens',
    };
  }

  // no leading or trailing punctuation
  if (/^[_-]|[_-]$/.test(trimmed)) {
    return {
      isValid: false,
      code: 'USERNAME_INVALID_EDGES', error: 'Username cannot start or end with an underscore or hyphen',
    };
  }

  // no consecutive underscores or hyphens
  if (/[_-]{2,}/.test(trimmed)) {
    return {
      isValid: false,
      code: 'USERNAME_CONSECUTIVE_SYMBOLS', error: 'Username cannot contain consecutive underscores or hyphens',
    };
  }

  const normalized = trimmed.toLowerCase();

  // check reserved system names
  if (RESERVED_USERNAMES.has(normalized)) {
    return {
      isValid: false,
      code: 'USERNAME_RESERVED', error: `Username "${trimmed}" is reserved and cannot be registered`,
    };
  }

  // check banned words with leetspeak normalization
  const leetNormalized = normalizeLeetspeak(trimmed);
  for (const banned of BANNED_WORDS) {
    if (leetNormalized.includes(banned)) {
      return {
        isValid: false,
        code: 'USERNAME_PROHIBITED', error: 'Username contains inappropriate or prohibited language',
      };
    }
  }

  // check short words with boundaries
  for (const shortWord of BANNED_WORDS_EXACT) {
    const boundaryRegex = new RegExp(`(^|[_-]|[0-9])${shortWord}([_-]|[0-9]|$)`, 'i');
    if (boundaryRegex.test(trimmed) || leetNormalized === shortWord) {
      return {
        isValid: false,
        code: 'USERNAME_PROHIBITED', error: 'Username contains inappropriate or prohibited language',
      };
    }
  }

  return { isValid: true, sanitized: trimmed };
}

/**
 * @brief validates and normalizes an email address
 * @param rawEmail input string
 * @return validation status and lowercase email
 */
export function validateEmail(rawEmail: unknown): ValidationResult {
  if (typeof rawEmail !== 'string') {
    return { isValid: false, code: 'INVALID_EMAIL', error: 'Email must be a string' };
  }

  const trimmed = rawEmail.trim().toLowerCase();

  if (!trimmed) {
    return { isValid: false, code: 'EMAIL_REQUIRED', error: 'Email address is required' };
  }

  if (trimmed.length > 254) {
    return { isValid: false, code: 'EMAIL_TOO_LONG', error: 'Email address must not exceed 254 characters' };
  }

  // standard email format check
  const emailRegex = /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)+$/;
  if (!emailRegex.test(trimmed)) {
    return { isValid: false, code: 'INVALID_EMAIL', error: 'Please enter a valid email address' };
  }

  // reject newlines in email
  if (/[\r\n]/.test(trimmed)) {
    return { isValid: false, code: 'INVALID_EMAIL', error: 'Email address contains invalid characters' };
  }

  return { isValid: true, sanitized: trimmed };
}

export interface PasswordContext {
  username?: string;
  email?: string;
}

/**
 * @brief checks password strength and contextual rules
 * @param rawPassword input string
 * @param context optional username and email to prevent trivial passwords
 * @return validation status
 */
export function validatePassword(
  rawPassword: unknown,
  context?: PasswordContext
): { isValid: boolean; code?: string; error?: string } {
  if (typeof rawPassword !== 'string') {
    return { isValid: false, code: 'PASSWORD_INVALID', error: 'Password must be a string' };
  }

  if (rawPassword.length < 8) {
    return { isValid: false, code: 'PASSWORD_TOO_SHORT', error: 'Password must be at least 8 characters long' };
  }

  if (rawPassword.length > 72) {
    return { isValid: false, code: 'PASSWORD_TOO_LONG', error: 'Password must not exceed 72 characters' };
  }

  if (!/[a-z]/.test(rawPassword)) {
    return {
      isValid: false,
      code: 'PASSWORD_NO_LOWERCASE', error: 'Password must contain at least one lowercase letter (a-z)',
    };
  }

  if (!/[A-Z]/.test(rawPassword)) {
    return {
      isValid: false,
      code: 'PASSWORD_NO_UPPERCASE', error: 'Password must contain at least one uppercase letter (A-Z)',
    };
  }

  if (!/[0-9]/.test(rawPassword)) {
    return {
      isValid: false,
      code: 'PASSWORD_NO_NUMBER', error: 'Password must contain at least one number (0-9)',
    };
  }

  if (!/[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?~`]/.test(rawPassword)) {
    return {
      isValid: false,
      code: 'PASSWORD_NO_SPECIAL', error: 'Password must contain at least one special character (e.g. !@#$%^&*)',
    };
  }

  // do not allow username or email inside password
  if (context?.username && context.username.length >= 3) {
    const cleanUser = context.username.toLowerCase();
    if (rawPassword.toLowerCase().includes(cleanUser)) {
      return {
        isValid: false,
        code: 'PASSWORD_CONTAINS_USERNAME', error: 'Password cannot contain your username',
      };
    }
  }

  if (context?.email) {
    const cleanEmail = context.email.toLowerCase();
    if (rawPassword.toLowerCase() === cleanEmail) {
      return {
        isValid: false,
        code: 'PASSWORD_IS_EMAIL', error: 'Password cannot be your email address',
      };
    }
  }

  return { isValid: true };
}

/**
 * @brief strips html tags and control characters from text
 * @param text input string
 * @param maxLength optional max length
 * @return sanitized string
 */
export function sanitizeText(text: unknown, maxLength?: number): string {
  if (typeof text !== 'string') return '';

  // remove html tags
  let clean = text.replace(/<[^>]*>/g, '').trim();

  // strip control characters except newline and tab
  clean = clean.replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, '');

  if (maxLength && clean.length > maxLength) {
    clean = clean.slice(0, maxLength);
  }

  return clean;
}

// mapping of latin letters to accents, leetspeak and cyrillic homoglyphs
const LEET_MAP: Record<string, string> = {
  a: '[aàâä@4\\u0430\\u0410]',
  b: '[b8\\u0432\\u0412\\u044c\\u042c]',
  c: '[cç\\u0441\\u0421]',
  e: '[eéèêë3\\u0435\\u0415\\u0451\\u0401]',
  h: '[h\\u04bb\\u04ba]',
  i: '[iîï1!|\\u0456\\u0406\\u0457\\u0407]',
  j: '[j\\u0458\\u0408]',
  k: '[k\\u043a\\u041a]',
  l: '[l1|]',
  m: '[m\\u043c\\u041c]',
  o: '[oôö0\\u043e\\u041e]',
  p: '[p\\u0440\\u0420]',
  s: '[s$5\\u0455\\u0405]',
  t: '[t7\\u0442\\u0422]',
  u: '[uùûü\\u0443\\u0423]',
  x: '[x\\u0445\\u0425]',
  y: '[y\\u0443\\u0423]',
};

/**
 * @brief builds a regex string that accounts for accents, leetspeak and cyrillic homoglyphs
 * @param word plain word
 * @return regex character pattern
 */
function buildWordPattern(word: string): string {
  return word
    .toLowerCase()
    .split('')
    .map((ch) => LEET_MAP[ch] || ch.replace(/[-/\\^$*+?.()|[\]{}]/g, '\\$&'))
    .join('');
}

// unicode-aware word boundaries matching start and end of words
const BOUNDARY_START = '(?<![\\p{L}\\p{N}])';
const BOUNDARY_END = '(?![\\p{L}\\p{N}])';

/**
 * @brief checks if text contains bad words or slurs
 * @param text input string
 * @return true if blocked content is found
 */
export function containsProhibitedContent(text: string): {
  hasProhibited: boolean;
  matchedWord?: string;
} {
  const normalized = normalizeLeetspeak(text);

  for (const banned of BANNED_WORDS) {
    if (normalized.includes(banned)) {
      return { hasProhibited: true, matchedWord: banned };
    }
  }

  // check short words with boundaries
  for (const shortWord of BANNED_WORDS_EXACT) {
    const boundaryRegex = new RegExp(
      `${BOUNDARY_START}${buildWordPattern(shortWord)}${BOUNDARY_END}`,
      'gui'
    );
    if (boundaryRegex.test(text) || normalized === shortWord) {
      return { hasProhibited: true, matchedWord: shortWord };
    }
  }

  return { hasProhibited: false };
}

// pre-compiled patterns sorted with longer words first
const COMPILED_PROFANITY_PATTERNS: RegExp[] = [
  ...Array.from(BANNED_WORDS)
    .sort((a, b) => b.length - a.length)
    .map(
      (word) =>
        new RegExp(
          `${BOUNDARY_START}${buildWordPattern(word)}(?:s|es|e)?${BOUNDARY_END}`,
          'gui'
        )
    ),
  ...Array.from(BANNED_WORDS_EXACT).map(
    (exact) =>
      new RegExp(
        `${BOUNDARY_START}${buildWordPattern(exact)}${BOUNDARY_END}`,
        'gui'
      )
  ),
];

/**
 * @brief replaces prohibited words with asterisks matching character length
 * @param text input message or text
 * @return text with profanities masked as asterisks
 */
export function censorProfanities(text: string): string {
  if (!text || typeof text !== 'string') return '';

  let sanitized = text;
  for (const pattern of COMPILED_PROFANITY_PATTERNS) {
    sanitized = sanitized.replace(pattern, (match) => '*'.repeat([...match].length));
  }

  return sanitized;
}

const SAFE_DATA_IMAGE_REGEX = /^data:image\/(?:png|jpeg|jpg|webp|gif);base64,[A-Za-z0-9+/=]+$/i;
const MAX_IMAGE_URL_LENGTH = 2048;
const MAX_IMAGE_DATA_URI_LENGTH = 7 * 1024 * 1024; // ~5 mb decoded

/**
 * @brief validates an image url or raster base64 data uri against unsafe schemes
 * @param rawUrl input url string
 * @param options whether to allow raster data:image/* base64 uris
 * @return validation status and trimmed url
 */
export function validateImageUrl(
  rawUrl: unknown,
  options: { allowDataUri?: boolean } = {}
): ValidationResult {
  if (typeof rawUrl !== 'string') {
    return { isValid: false, error: 'Image URL must be a string' };
  }

  const trimmed = rawUrl.trim();
  if (!trimmed) {
    return { isValid: false, error: 'Image URL cannot be empty' };
  }

  // reject control characters anywhere in the url
  if (/[\x00-\x1F\x7F]/.test(trimmed)) {
    return { isValid: false, error: 'Image URL contains invalid characters' };
  }

  // handle data uris case-insensitively so uppercase schemes cannot bypass checks
  if (/^data:/i.test(trimmed)) {
    if (!options.allowDataUri) {
      return { isValid: false, error: 'Unsupported image URL scheme' };
    }
    if (trimmed.length > MAX_IMAGE_DATA_URI_LENGTH) {
      return { isValid: false, error: 'Image data URI exceeds maximum allowed size' };
    }
    if (!SAFE_DATA_IMAGE_REGEX.test(trimmed)) {
      return {
        isValid: false,
        error: 'Only PNG, JPEG, WebP, or GIF base64 data URIs are allowed',
      };
    }
    return { isValid: true, sanitized: trimmed };
  }

  if (trimmed.length > MAX_IMAGE_URL_LENGTH) {
    return { isValid: false, error: 'Image URL is too long (max 2048 characters)' };
  }

  // allow safe root-relative paths such as /uploads/... or /img/...
  if (trimmed.startsWith('/')) {
    if (trimmed.startsWith('//') || trimmed.includes('\\') || trimmed.includes('..')) {
      return { isValid: false, error: 'Invalid relative image path' };
    }
    return { isValid: true, sanitized: trimmed };
  }

  // only allow http:// or https:// for external urls
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return {
        isValid: false,
        error: 'Image URL must use http://, https://, or a local path',
      };
    }
    return { isValid: true, sanitized: trimmed };
  } catch {
    return { isValid: false, error: 'Invalid image URL format' };
  }
}

const REDIRECT_DUMMY_ORIGIN = 'https://painthub.local';

/**
 * @brief validates a post-login redirect path so it cannot escape the current origin
 * @param rawRedirect candidate redirect path from query param or cookie
 * @param fallback safe default path when input is missing or invalid
 * @return safe same-origin path starting with a single slash
 */
export function sanitizeRedirectPath(
  rawRedirect: string | null | undefined,
  fallback = '/feed'
): string {
  if (!rawRedirect) return fallback;

  const trimmed = rawRedirect.trim();
  if (
    !trimmed.startsWith('/') ||
    trimmed.startsWith('//') ||
    trimmed.includes('\\') ||
    /[\x00-\x1F\x7F]/.test(trimmed)
  ) {
    return fallback;
  }

  try {
    const resolved = new URL(trimmed, REDIRECT_DUMMY_ORIGIN);
    if (resolved.origin !== REDIRECT_DUMMY_ORIGIN) {
      return fallback;
    }
    return `${resolved.pathname}${resolved.search}${resolved.hash}`;
  } catch {
    return fallback;
  }
}

