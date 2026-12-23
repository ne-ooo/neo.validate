import type { JWTOptions, UUIDVersion } from '../types.js'
import { isPositiveInteger, readOwnDataOption } from '../options.js'
import { isValidBase64String } from './format.js'

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i
const NIL_UUID = '00000000-0000-0000-0000-000000000000'
const MAX_UUID = 'ffffffff-ffff-ffff-ffff-ffffffffffff'
const ISBN_SEPARATOR_PATTERN = /[\s-]/g
const ISBN10_PATTERN = /^[0-9]{9}[0-9X]$/i
const ISBN13_PATTERN = /^(?:978|979)[0-9]{10}$/
const MONGO_ID_PATTERN = /^[0-9a-f]{24}$/i
const DEFAULT_MAX_JWT_LENGTH = 8192
const utf8Decoder = /* @__PURE__ */ new TextDecoder('utf-8', { fatal: true })

/**
 * Check if string is a valid UUID
 *
 * @param str - String to validate
 * @param version - UUID version (1 through 8, or undefined for any RFC 9562 UUID)
 * @returns true if valid UUID, false otherwise
 *
 * @example
 * ```ts
 * isUUID('550e8400-e29b-41d4-a716-446655440000') // true
 * isUUID('550e8400-e29b-41d4-a716-446655440000', 4) // true
 * isUUID('invalid-uuid') // false
 * ```
 */
export function isUUID(str: string, version?: UUIDVersion): boolean {
  if (typeof str !== 'string' || str.length !== 36) {
    return false
  }

  if (version !== undefined) {
    return (
      Number.isInteger(version) &&
      version >= 1 &&
      version <= 8 &&
      str.charCodeAt(14) === 48 + version &&
      UUID_PATTERN.test(str)
    )
  }

  if (UUID_PATTERN.test(str)) return true
  if (str === NIL_UUID || str === MAX_UUID) return true
  return str.toLowerCase() === MAX_UUID
}

/**
 * Check if string is a valid ISBN
 *
 * @param str - String to validate
 * @param version - ISBN version (10, 13, or undefined for both)
 * @returns true if valid ISBN, false otherwise
 *
 * @example
 * ```ts
 * isISBN('978-0-596-52068-7') // true (ISBN-13)
 * isISBN('0-596-52068-9') // true (ISBN-10)
 * isISBN('9780596520687', 13) // true
 * ```
 */
export function isISBN(str: string, version?: 10 | 13): boolean {
  if (typeof str !== 'string' || str.length === 0 || str.length > 32) {
    return false
  }

  // Remove hyphens and spaces
  const sanitized = str.replace(ISBN_SEPARATOR_PATTERN, '')

  if (version !== undefined && version !== 10 && version !== 13) return false

  if (version === 10) {
    return isISBN10(sanitized)
  }

  if (version === 13) {
    return isISBN13(sanitized)
  }

  // Both versions allowed
  return isISBN10(sanitized) || isISBN13(sanitized)
}

/**
 * Validate ISBN-10
 */
function isISBN10(str: string): boolean {
  if (!ISBN10_PATTERN.test(str)) {
    return false
  }

  let sum = 0
  for (let i = 0; i < 9; i++) {
    sum += (str.charCodeAt(i) - 48) * (10 - i)
  }

  const lastCode = str.charCodeAt(9)
  sum += (lastCode | 32) === 120 ? 10 : lastCode - 48

  return sum % 11 === 0
}

/**
 * Validate ISBN-13
 */
function isISBN13(str: string): boolean {
  if (!ISBN13_PATTERN.test(str)) {
    return false
  }

  let sum = 0
  for (let i = 0; i < 12; i++) {
    sum += (str.charCodeAt(i) - 48) * (i % 2 === 0 ? 1 : 3)
  }

  const checksum = str.charCodeAt(12) - 48
  return (10 - (sum % 10)) % 10 === checksum
}

/**
 * Check if string is a valid MongoDB ObjectId
 *
 * @param str - String to validate
 * @returns true if valid ObjectId, false otherwise
 *
 * @example
 * ```ts
 * isMongoId('507f1f77bcf86cd799439011') // true
 * isMongoId('invalid') // false
 * ```
 */
export function isMongoId(str: string): boolean {
  if (typeof str !== 'string' || str.length === 0) {
    return false
  }

  // MongoDB ObjectId is 24 hex characters
  return MONGO_ID_PATTERN.test(str)
}

/**
 * Check if string is a valid JSON Web Token (JWT)
 *
 * @param str - String to validate
 * @param options - JWT validation options
 * @returns true if valid JWT structure, false otherwise
 *
 * @example
 * ```ts
 * isJWT('eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0NTY3ODkwIn0.dozjgNryP4J3jVmNHl0w5N_XgL0n3I9PlFUP0THsR8U') // true
 * isJWT('invalid.token') // false
 * ```
 */
export function isJWT(
  str: string,
  options: JWTOptions = undefined as unknown as JWTOptions
): boolean {
  if (typeof str !== 'string' || str.length === 0) {
    return false
  }

  if (options === undefined) {
    if (str.length > DEFAULT_MAX_JWT_LENGTH) return false
  } else {
    const maxLength = readOwnDataOption(options, 'maxLength', DEFAULT_MAX_JWT_LENGTH)
    if (!isPositiveInteger(maxLength) || str.length > maxLength) {
      return false
    }
  }

  // JWT has 3 parts separated by dots
  const parts = str.split('.')
  if (parts.length !== 3) {
    return false
  }

  for (let i = 0; i < 3; i++) {
    const part = parts[i]!
    if (part.includes('=') || !isValidBase64String(part, true)) {
      return false
    }
  }

  const header = decodeJsonObject(parts[0]!)
  const payload = decodeJsonObject(parts[1]!)
  return Boolean(header && payload && typeof header.alg === 'string' && header.alg.length > 0)
}

function decodeJsonObject(segment: string): Record<string, unknown> | null {
  const padding = '='.repeat((4 - (segment.length % 4)) % 4)
  const encoded = segment.replace(/-/g, '+').replace(/_/g, '/') + padding

  try {
    const binary = atob(encoded)
    const bytes = Uint8Array.from(binary, (character) => character.charCodeAt(0))
    const value: unknown = JSON.parse(utf8Decoder.decode(bytes))
    return value !== null && typeof value === 'object' && !Array.isArray(value)
      ? (value as Record<string, unknown>)
      : null
  } catch {
    return null
  }
}
