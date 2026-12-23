import type { LengthOptions } from '../types.js'
import { getLruEntry, readOwnDataOption, setLruEntry } from '../options.js'

const ASCII_ALPHA_PATTERN = /^[A-Za-z]+$/
const ASCII_ALPHANUMERIC_PATTERN = /^[A-Za-z0-9]+$/
const ASCII_PATTERN = /^[\x00-\x7F]*$/
const LATIN_SCRIPT = ['Latin'] as const
const CYRILLIC_SCRIPT = ['Cyrillic'] as const
const ARABIC_SCRIPT = ['Arabic'] as const
const LANGUAGE_SCRIPTS: Readonly<Record<string, readonly string[]>> = {
  ar: ARABIC_SCRIPT,
  az: LATIN_SCRIPT,
  bg: CYRILLIC_SCRIPT,
  bn: ['Bengali'],
  cs: LATIN_SCRIPT,
  da: LATIN_SCRIPT,
  de: LATIN_SCRIPT,
  el: ['Greek'],
  en: LATIN_SCRIPT,
  eo: LATIN_SCRIPT,
  es: LATIN_SCRIPT,
  fa: ARABIC_SCRIPT,
  fi: LATIN_SCRIPT,
  fr: LATIN_SCRIPT,
  gu: ['Gujarati'],
  he: ['Hebrew'],
  hi: ['Devanagari'],
  hu: LATIN_SCRIPT,
  it: LATIN_SCRIPT,
  ja: ['Han', 'Hiragana', 'Katakana'],
  kk: CYRILLIC_SCRIPT,
  kn: ['Kannada'],
  ko: ['Hangul'],
  ku: ARABIC_SCRIPT,
  ml: ['Malayalam'],
  nb: LATIN_SCRIPT,
  nl: LATIN_SCRIPT,
  nn: LATIN_SCRIPT,
  or: ['Oriya'],
  pa: ['Gurmukhi'],
  pl: LATIN_SCRIPT,
  pt: LATIN_SCRIPT,
  ru: CYRILLIC_SCRIPT,
  si: ['Sinhala'],
  sk: LATIN_SCRIPT,
  sl: LATIN_SCRIPT,
  sr: CYRILLIC_SCRIPT,
  sv: LATIN_SCRIPT,
  ta: ['Tamil'],
  te: ['Telugu'],
  th: ['Thai'],
  tr: LATIN_SCRIPT,
  uk: CYRILLIC_SCRIPT,
  vi: LATIN_SCRIPT,
  zh: ['Han', 'Bopomofo'],
}
const MAX_LOCALE_LENGTH = 128
const MAX_LOCALE_CACHE_ENTRIES = 64
const localePatternCache = /* @__PURE__ */ new Map<string, RegExp | null>()
const resolvedLocalePatternCache = /* @__PURE__ */ new Map<string, RegExp | null>()

/**
 * Check if string contains only letters (a-z, A-Z)
 *
 * @param str - String to validate
 * @param locale - Locale for character set (default: 'en-US')
 * @returns true if contains only letters, false otherwise
 *
 * @example
 * ```ts
 * isAlpha('hello') // true
 * isAlpha('hello123') // false
 * isAlpha('café', 'fr-FR') // true
 * ```
 */
export function isAlpha(str: string, locale: string = 'en-US'): boolean {
  if (typeof str !== 'string' || str.length === 0) {
    return false
  }

  if (typeof locale !== 'string') return false

  const alphaRegex = getLocalePattern(locale, false)

  return alphaRegex?.test(str) ?? false
}

/**
 * Check if string contains only letters and numbers
 *
 * @param str - String to validate
 * @param locale - Locale for character set (default: 'en-US')
 * @returns true if contains only alphanumeric characters, false otherwise
 *
 * @example
 * ```ts
 * isAlphanumeric('hello123') // true
 * isAlphanumeric('hello-world') // false
 * isAlphanumeric('café123', 'fr-FR') // true
 * ```
 */
export function isAlphanumeric(str: string, locale: string = 'en-US'): boolean {
  if (typeof str !== 'string' || str.length === 0) {
    return false
  }

  if (typeof locale !== 'string') return false

  const alphanumericRegex = getLocalePattern(locale, true)

  return alphanumericRegex?.test(str) ?? false
}

/**
 * Check if string length is within range
 *
 * @param str - String to validate
 * @param options - Length options (min, max)
 * @returns true if length is within range, false otherwise
 *
 * @example
 * ```ts
 * isLength('hello', { min: 1, max: 10 }) // true
 * isLength('hello', { min: 10 }) // false
 * isLength('hello', { max: 3 }) // false
 * ```
 */
export function isLength(
  str: string,
  options: LengthOptions = undefined as unknown as LengthOptions
): boolean {
  if (typeof str !== 'string') {
    return false
  }

  if (options === undefined) return true

  const rawMin = readOwnDataOption(options, 'min', undefined)
  const rawMax = readOwnDataOption(options, 'max', undefined)
  if (
    rawMin !== undefined &&
    (typeof rawMin !== 'number' || !Number.isSafeInteger(rawMin) || rawMin < 0)
  ) {
    return false
  }
  if (
    rawMax !== undefined &&
    (typeof rawMax !== 'number' || !Number.isSafeInteger(rawMax) || rawMax < 0)
  ) {
    return false
  }
  const min = rawMin ?? 0
  const max = rawMax ?? Infinity
  if (min > max) return false

  if (min === 0 && max === Infinity) return true
  const utf16Len = str.length
  if (utf16Len < min) return false
  if (min === 0 && utf16Len <= max) return true

  let length = 0
  for (let i = 0; i < utf16Len; i++) {
    const code = str.charCodeAt(i)
    if (
      code >= 0xd800 &&
      code <= 0xdbff &&
      i + 1 < utf16Len &&
      str.charCodeAt(i + 1) >= 0xdc00 &&
      str.charCodeAt(i + 1) <= 0xdfff
    ) {
      i += 1
    }
    length += 1
    if (length > max) return false
    if (max === Infinity && length >= min) return true
  }

  return length >= min && length <= max
}

function getLocalePattern(locale: string, alphanumeric: boolean): RegExp | null {
  if (locale.length > MAX_LOCALE_LENGTH) return null
  if (locale === 'en-US') {
    return alphanumeric ? ASCII_ALPHANUMERIC_PATTERN : ASCII_ALPHA_PATTERN
  }

  const resolvedCacheKey = `${alphanumeric ? 'alphanumeric' : 'alpha'}:${locale}`
  const resolvedCached = getLruEntry(resolvedLocalePatternCache, resolvedCacheKey)
  if (resolvedCached !== undefined) return resolvedCached

  const latinOverride = locale.toLowerCase().endsWith('@latin')
  const localeName = latinOverride ? locale.slice(0, -6) : locale
  let parsedLocale: Intl.Locale
  try {
    parsedLocale = new Intl.Locale(localeName)
  } catch {
    setLruEntry(resolvedLocalePatternCache, resolvedCacheKey, null, MAX_LOCALE_CACHE_ENTRIES)
    return null
  }

  const defaultScripts = Object.hasOwn(LANGUAGE_SCRIPTS, parsedLocale.language)
    ? LANGUAGE_SCRIPTS[parsedLocale.language]
    : undefined
  if (!defaultScripts) {
    setLruEntry(resolvedLocalePatternCache, resolvedCacheKey, null, MAX_LOCALE_CACHE_ENTRIES)
    return null
  }

  const scripts = latinOverride
    ? ['Latin']
    : parsedLocale.script
      ? [parsedLocale.script]
      : defaultScripts

  if (
    parsedLocale.language === 'en' &&
    (scripts[0] === 'Latin' || scripts[0] === 'Latn')
  ) {
    const pattern = alphanumeric ? ASCII_ALPHANUMERIC_PATTERN : ASCII_ALPHA_PATTERN
    setLruEntry(resolvedLocalePatternCache, resolvedCacheKey, pattern, MAX_LOCALE_CACHE_ENTRIES)
    return pattern
  }

  const cacheKey = `${alphanumeric ? 'alphanumeric' : 'alpha'}:${scripts.join(',')}`
  const patternCached = getLruEntry(localePatternCache, cacheKey)
  if (patternCached !== undefined) {
    setLruEntry(resolvedLocalePatternCache, resolvedCacheKey, patternCached, MAX_LOCALE_CACHE_ENTRIES)
    return patternCached
  }

  const scriptParts = scripts.map((script) => `\\p{Script=${script}}`)
  if (alphanumeric) scriptParts.push('[0-9]')
  const scriptPattern = scriptParts.join('|')
  const allowedCategory = alphanumeric ? '[\\p{L}\\p{N}]' : '\\p{L}'
  let pattern: RegExp
  try {
    pattern = new RegExp(
      `^(?:(?=${allowedCategory})(?:${scriptPattern})\\p{M}*)+$`,
      'u'
    )
  } catch {
    setLruEntry(localePatternCache, cacheKey, null, MAX_LOCALE_CACHE_ENTRIES)
    setLruEntry(resolvedLocalePatternCache, resolvedCacheKey, null, MAX_LOCALE_CACHE_ENTRIES)
    return null
  }
  setLruEntry(localePatternCache, cacheKey, pattern, MAX_LOCALE_CACHE_ENTRIES)
  setLruEntry(resolvedLocalePatternCache, resolvedCacheKey, pattern, MAX_LOCALE_CACHE_ENTRIES)
  return pattern
}

/**
 * Check if string contains only ASCII characters
 *
 * @param str - String to validate
 * @returns true if contains only ASCII, false otherwise
 *
 * @example
 * ```ts
 * isAscii('hello') // true
 * isAscii('hello123') // true
 * isAscii('café') // false
 * isAscii('你好') // false
 * ```
 */
export function isAscii(str: string): boolean {
  if (typeof str !== 'string') {
    return false
  }

  return ASCII_PATTERN.test(str)
}

/**
 * Check if string is lowercase
 *
 * @param str - String to validate
 * @returns true if lowercase, false otherwise
 *
 * @example
 * ```ts
 * isLowercase('hello') // true
 * isLowercase('Hello') // false
 * isLowercase('hello123') // true
 * ```
 */
export function isLowercase(str: string): boolean {
  return typeof str === 'string' && str === str.toLowerCase()
}

/**
 * Check if string is uppercase
 *
 * @param str - String to validate
 * @returns true if uppercase, false otherwise
 *
 * @example
 * ```ts
 * isUppercase('HELLO') // true
 * isUppercase('Hello') // false
 * isUppercase('HELLO123') // true
 * ```
 */
export function isUppercase(str: string): boolean {
  return typeof str === 'string' && str === str.toUpperCase()
}
