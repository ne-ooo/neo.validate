import type { CreditCardOptions, CreditCardProvider } from '../types.js'
import { readOwnDataOption } from '../options.js'

const cardPatterns: Record<CreditCardProvider, RegExp> = {
  amex: /^3[47][0-9]{13}$/,
  dinersclub: /^3(?:0[0-5]|[68][0-9])[0-9]{11}$/,
  discover:
    /^6(?:011[0-9]{12,15}|5[0-9]{14,17}|4[4-9][0-9]{13,16}|22(?:12[6-9]|1[3-9][0-9]|[2-8][0-9]{2}|9(?:[01][0-9]|2[0-5]))[0-9]{10,13})$/,
  jcb: /^(?:(?:2131|1800)[0-9]{11}|35(?:2[89]|[3-8][0-9])[0-9]{12,15})$/,
  mastercard: /^(?:5[1-5][0-9]{14}|(?:222[1-9]|22[3-9][0-9]|2[3-6][0-9]{2}|27[01][0-9]|2720)[0-9]{12})$/,
  unionpay: /^(?:62[0-9]{14,17}|81[0-9]{14,17})$/,
  visa: /^4[0-9]{12}(?:[0-9]{3,6})?$/,
}

const otherCardPatterns = [
  cardPatterns.amex,
  cardPatterns.dinersclub,
  cardPatterns.discover,
  cardPatterns.jcb,
  cardPatterns.mastercard,
  cardPatterns.unionpay,
]

/**
 * Check if string is a valid credit card number (Luhn algorithm)
 *
 * Validates using the Luhn algorithm (mod 10 checksum)
 * Supports Visa, MasterCard, American Express, Discover, and more
 *
 * @param str - String to validate
 * @param options - Optional provider restriction
 * @returns true if valid credit card, false otherwise
 *
 * @example
 * ```ts
 * isCreditCard('4532015112830366') // true (Visa)
 * isCreditCard('5425233430109903') // true (MasterCard)
 * isCreditCard('374245455400126') // true (Amex)
 * isCreditCard('6011111111111117') // true (Discover)
 * isCreditCard('invalid') // false
 * ```
 */
export function isCreditCard(
  str: string,
  options: CreditCardOptions = undefined as unknown as CreditCardOptions
): boolean {
  if (typeof str !== 'string' || str.length === 0 || str.length > 64) {
    return false
  }

  let provider: CreditCardProvider | undefined
  if (options !== undefined) {
    const rawProvider = readOwnDataOption(options, 'provider', undefined)
    if (
      rawProvider !== undefined &&
      (typeof rawProvider !== 'string' || !Object.hasOwn(cardPatterns, rawProvider))
    ) {
      return false
    }
    provider = rawProvider as CreditCardProvider | undefined
  }

  // Strip conventional visual separators ('-' and ' ') and validate digits in one pass
  let sanitized = str
  let hasSeparator = false
  for (let i = 0; i < str.length; i++) {
    const code = str.charCodeAt(i)
    if (code >= 48 && code <= 57) continue
    if (code === 45 || code === 32) {
      hasSeparator = true
      continue
    }
    return false
  }

  if (hasSeparator) {
    sanitized = ''
    for (let i = 0; i < str.length; i++) {
      const code = str.charCodeAt(i)
      if (code >= 48 && code <= 57) sanitized += str[i]
    }
  }

  const len = sanitized.length
  if (len < 13 || len > 19) return false

  if (provider !== undefined) {
    if (!cardPatterns[provider].test(sanitized)) return false
  } else {
    const first = sanitized.charCodeAt(0)
    const matched =
      first === 52
        ? cardPatterns.visa.test(sanitized)
        : first === 53
          ? cardPatterns.mastercard.test(sanitized)
          : otherCardPatterns.some((pattern) => pattern.test(sanitized))
    if (!matched) return false
  }

  return luhnCheck(sanitized)
}

/**
 * Luhn algorithm (mod 10 checksum)
 */
function luhnCheck(str: string): boolean {
  let sum = 0
  let isEven = false

  for (let i = str.length - 1; i >= 0; i--) {
    let digit = str.charCodeAt(i) - 48
    if (isEven) {
      digit *= 2
      if (digit > 9) digit -= 9
    }
    sum += digit
    isEven = !isEven
  }

  return sum % 10 === 0
}
