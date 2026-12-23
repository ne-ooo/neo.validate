import type { NormalizeEmailOptions } from '../types.js'
import { normalizeEmailDomain } from '../email-domain.js'
import { readOwnDataOption } from '../options.js'
import { exceedsUtf8Length } from '../utf8.js'
import { isValidEmailLocalPart } from '../validators/email.js'

const DOT_PATTERN = /\./g
const LOW_CONTROL_PATTERN = /[\x00-\x1F\x7F]/g
const LOW_CONTROL_EXCEPT_NEWLINES_PATTERN = /[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g

/**
 * Trim whitespace from both ends of string
 *
 * @param str - String to trim
 * @param chars - Characters to trim (default: whitespace)
 * @returns Trimmed string
 *
 * @example
 * ```ts
 * trim('  hello  ') // 'hello'
 * trim('__hello__', '_') // 'hello'
 * ```
 */
export function trim(str: string, chars?: string): string {
  if (typeof str !== 'string') {
    return ''
  }

  if (chars !== undefined && typeof chars !== 'string') return ''

  if (!chars) {
    return str.trim()
  }

  const trimCharacters = new Set(chars)
  const start = findLeftTrimIndex(str, trimCharacters)
  const end = findRightTrimIndex(str, trimCharacters, start)
  return str.slice(start, end)
}

/**
 * Trim whitespace from left side of string
 *
 * @param str - String to trim
 * @param chars - Characters to trim (default: whitespace)
 * @returns Left-trimmed string
 *
 * @example
 * ```ts
 * ltrim('  hello  ') // 'hello  '
 * ltrim('__hello__', '_') // 'hello__'
 * ```
 */
export function ltrim(str: string, chars?: string): string {
  if (typeof str !== 'string') {
    return ''
  }

  if (chars !== undefined && typeof chars !== 'string') return ''

  if (!chars) {
    return str.trimStart()
  }

  const trimCharacters = new Set(chars)
  return str.slice(findLeftTrimIndex(str, trimCharacters))
}

/**
 * Trim whitespace from right side of string
 *
 * @param str - String to trim
 * @param chars - Characters to trim (default: whitespace)
 * @returns Right-trimmed string
 *
 * @example
 * ```ts
 * rtrim('  hello  ') // '  hello'
 * rtrim('__hello__', '_') // '__hello'
 * ```
 */
export function rtrim(str: string, chars?: string): string {
  if (typeof str !== 'string') {
    return ''
  }

  if (chars !== undefined && typeof chars !== 'string') return ''

  if (!chars) {
    return str.trimEnd()
  }

  const trimCharacters = new Set(chars)
  return str.slice(0, findRightTrimIndex(str, trimCharacters, 0))
}

/**
 * Normalize email address
 *
 * @param email - Email to normalize
 * @param options - Normalization options
 * @returns Normalized email
 *
 * @example
 * ```ts
 * normalizeEmail('Test.User+tag@Gmail.com')
 * // 'testuser@gmail.com'
 *
 * normalizeEmail('user+tag@example.com', { gmailRemoveSubaddress: false })
 * // 'user+tag@example.com'
 * ```
 */
export function normalizeEmail(
  email: string,
  options: NormalizeEmailOptions = undefined as unknown as NormalizeEmailOptions
): string {
  if (typeof email !== 'string') return ''
  if (email.length > 254) return email

  const atIndex = email.indexOf('@')
  if (atIndex <= 0 || atIndex === email.length - 1 || email.indexOf('@', atIndex + 1) !== -1) {
    return email
  }

  let allLowercase = true
  let gmailRemoveDots = true
  let gmailRemoveSubaddress = true
  let outlookRemoveSubaddress = true
  let yahooRemoveSubaddress = true
  let gmailConvertGooglemail = true

  if (options !== undefined) {
    const vAllLowercase = readOwnDataOption(options, 'allLowercase', true)
    const vGmailRemoveDots = readOwnDataOption(options, 'gmailRemoveDots', true)
    const vGmailRemoveSubaddress = readOwnDataOption(options, 'gmailRemoveSubaddress', true)
    const vOutlookRemoveSubaddress = readOwnDataOption(options, 'outlookRemoveSubaddress', true)
    const vYahooRemoveSubaddress = readOwnDataOption(options, 'yahooRemoveSubaddress', true)
    const vGmailConvertGooglemail = readOwnDataOption(options, 'gmailConvertGooglemail', true)
    if (
      typeof vAllLowercase !== 'boolean' ||
      typeof vGmailRemoveDots !== 'boolean' ||
      typeof vGmailRemoveSubaddress !== 'boolean' ||
      typeof vOutlookRemoveSubaddress !== 'boolean' ||
      typeof vYahooRemoveSubaddress !== 'boolean' ||
      typeof vGmailConvertGooglemail !== 'boolean'
    ) {
      return email
    }
    allLowercase = vAllLowercase
    gmailRemoveDots = vGmailRemoveDots
    gmailRemoveSubaddress = vGmailRemoveSubaddress
    outlookRemoveSubaddress = vOutlookRemoveSubaddress
    yahooRemoveSubaddress = vYahooRemoveSubaddress
    gmailConvertGooglemail = vGmailConvertGooglemail
  }

  let local = email.slice(0, atIndex)
  let domain = email.slice(atIndex + 1)
  if (!isValidEmailLocalPart(local, true) || exceedsUtf8Length(email, 254)) {
    return email
  }

  const canonicalDomain = normalizeEmailDomain(domain, false)
  if (!canonicalDomain) return email

  const providerDomain = canonicalDomain

  // Convert to lowercase
  if (allLowercase) {
    local = local.toLowerCase()
    domain = canonicalDomain
  }

  // Gmail-specific normalization
  if (
    providerDomain === 'gmail.com' ||
    providerDomain === 'googlemail.com'
  ) {
    // Convert googlemail.com to gmail.com
    if (gmailConvertGooglemail && providerDomain === 'googlemail.com') {
      domain = 'gmail.com'
    }

    // Remove dots from Gmail addresses (Gmail ignores dots)
    if (gmailRemoveDots) {
      local = local.replace(DOT_PATTERN, '')
    }

    // Remove subaddress (+tag)
    if (gmailRemoveSubaddress) {
      const plusIndex = local.indexOf('+')
      if (plusIndex !== -1) {
        local = local.slice(0, plusIndex)
      }
    }
  }

  // Outlook-specific normalization
  if (
    outlookRemoveSubaddress &&
    (providerDomain === 'outlook.com' ||
      providerDomain === 'hotmail.com' ||
      providerDomain === 'live.com')
  ) {
    const plusIndex = local.indexOf('+')
    if (plusIndex !== -1) {
      local = local.slice(0, plusIndex)
    }
  }

  // Yahoo-specific normalization
  if (yahooRemoveSubaddress && providerDomain === 'yahoo.com') {
    const hyphenIndex = local.indexOf('-')
    if (hyphenIndex !== -1) {
      local = local.slice(0, hyphenIndex)
    }
  }

  return isValidEmailLocalPart(local, true) ? `${local}@${domain}` : email
}

function findLeftTrimIndex(value: string, trimCharacters: ReadonlySet<string>): number {
  let index = 0
  for (const character of value) {
    if (!trimCharacters.has(character)) break
    index += character.length
  }

  return index
}

function findRightTrimIndex(
  value: string,
  trimCharacters: ReadonlySet<string>,
  minimumIndex: number
): number {
  let index = value.length
  while (index > minimumIndex) {
    const finalCodeUnit = value.charCodeAt(index - 1)
    const hasSurrogatePair =
      finalCodeUnit >= 0xdc00 &&
      finalCodeUnit <= 0xdfff &&
      index - 2 >= minimumIndex &&
      value.charCodeAt(index - 2) >= 0xd800 &&
      value.charCodeAt(index - 2) <= 0xdbff
    const characterLength = hasSurrogatePair ? 2 : 1
    const character = value.slice(index - characterLength, index)
    if (!trimCharacters.has(character)) break
    index -= characterLength
  }

  return index
}

/**
 * Remove control characters (ASCII 0-31 and 127)
 *
 * @param str - String to strip
 * @param keepNewLines - Keep newline characters (default: false)
 * @returns String with control characters removed
 *
 * @example
 * ```ts
 * stripLow('hello\x00world') // 'helloworld'
 * stripLow('hello\nworld', true) // 'hello\nworld'
 * ```
 */
export function stripLow(str: string, keepNewLines: boolean = false): string {
  if (typeof str !== 'string') {
    return ''
  }

  if (typeof keepNewLines !== 'boolean') return ''

  if (keepNewLines) {
    // Remove control characters except \n (10), \r (13), \t (9)
    return str.replace(LOW_CONTROL_EXCEPT_NEWLINES_PATTERN, '')
  }

  // Remove all control characters
  return str.replace(LOW_CONTROL_PATTERN, '')
}
