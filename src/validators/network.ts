import type { MACAddressOptions } from '../types.js'
import { readOwnDataOption } from '../options.js'

const IPV4_PATTERN =
  /^(?:(?:25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)\.){3}(?:25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)$/
const IPV6_ZONE_PATTERN = /^[0-9A-Za-z_.~-]+$/
const MAX_IPV6_ADDRESS_LENGTH = 45
const MAC_NO_SEPARATOR_PATTERN = /^[0-9A-Fa-f]{12}$/
const MAC_COLON_PATTERN = /^([0-9A-Fa-f]{2}:){5}[0-9A-Fa-f]{2}$/
const MAC_HYPHEN_PATTERN = /^([0-9A-Fa-f]{2}-){5}[0-9A-Fa-f]{2}$/
const MAC_DOT_PATTERN = /^([0-9A-Fa-f]{4}\.){2}[0-9A-Fa-f]{4}$/
const PORT_PATTERN = /^[0-9]+$/

/**
 * Check if string is a valid IP address (IPv4 or IPv6)
 *
 * @param str - String to validate
 * @param version - IP version (4, 6, or undefined for both)
 * @returns true if valid IP, false otherwise
 *
 * @example
 * ```ts
 * isIP('192.168.1.1') // true
 * isIP('192.168.1.1', 4) // true
 * isIP('2001:db8::1') // true
 * isIP('2001:db8::1', 6) // true
 * isIP('invalid') // false
 * ```
 */
export function isIP(str: string, version?: 4 | 6): boolean {
  if (typeof str !== 'string' || str.length === 0) {
    return false
  }

  if (version === 4) return isIPv4(str)
  if (version === 6) return isIPv6(str)
  if (version !== undefined) return false

  return isIPv4(str) || isIPv6(str)
}

/**
 * Check if string is a valid IPv4 address (no leading zeros)
 */
export function isIPv4(str: string): boolean {
  return IPV4_PATTERN.test(str)
}

/**
 * Check if string is a valid IPv6 address
 */
function isIPv6(str: string): boolean {
  const len = str.length
  const scanLimit = len < MAX_IPV6_ADDRESS_LENGTH + 1 ? len : MAX_IPV6_ADDRESS_LENGTH + 1
  let addrEnd = len

  for (let i = 0; i < scanLimit; i++) {
    if (str.charCodeAt(i) === 37) {
      addrEnd = i
      break
    }
  }

  if (addrEnd === len) {
    if (len > MAX_IPV6_ADDRESS_LENGTH) return false
  } else if (!IPV6_ZONE_PATTERN.test(str.slice(addrEnd + 1))) {
    return false
  }

  if (addrEnd < 2) return false

  let hasCompression = false
  let unitCount = 0
  let i = 0

  if (str.charCodeAt(0) === 58) {
    if (str.charCodeAt(1) !== 58) return false
    hasCompression = true
    i = 2
    if (i === addrEnd) return true
    if (str.charCodeAt(i) === 58) return false
  }

  while (i < addrEnd) {
    const segStart = i
    let hasDot = false
    while (i < addrEnd) {
      const c = str.charCodeAt(i)
      if (c === 58) break
      if (c === 46) hasDot = true
      i += 1
    }

    if (hasDot) {
      if (i !== addrEnd || !isIPv4(str.slice(segStart, addrEnd))) return false
      unitCount += 2
      break
    }

    const segLen = i - segStart
    if (segLen === 0 || segLen > 4) return false
    for (let j = segStart; j < i; j++) {
      const c = str.charCodeAt(j)
      const l = c | 32
      if (!((c >= 48 && c <= 57) || (l >= 97 && l <= 102))) return false
    }
    unitCount += 1

    if (i < addrEnd) {
      i += 1
      if (i === addrEnd) return false
      if (str.charCodeAt(i) === 58) {
        if (hasCompression) return false
        hasCompression = true
        i += 1
        if (i < addrEnd && str.charCodeAt(i) === 58) return false
      }
    }
  }

  return hasCompression ? unitCount < 8 : unitCount === 8
}

/**
 * Check if string is a valid MAC address
 *
 * @param str - String to validate
 * @param options - MAC address options
 * @returns true if valid MAC address, false otherwise
 *
 * @example
 * ```ts
 * isMACAddress('00:1B:63:84:45:E6') // true
 * isMACAddress('00-1B-63-84-45-E6') // true
 * isMACAddress('001B.6384.45E6') // true (Cisco format)
 * isMACAddress('001B638445E6', { noSeparator: true }) // true
 * ```
 */
export function isMACAddress(
  str: string,
  options: MACAddressOptions = undefined as unknown as MACAddressOptions
): boolean {
  if (typeof str !== 'string' || str.length === 0) {
    return false
  }

  if (options === undefined) {
    return MAC_COLON_PATTERN.test(str) || MAC_HYPHEN_PATTERN.test(str)
  }

  const noSeparator = readOwnDataOption(options, 'noSeparator', false)
  const allowColon = readOwnDataOption(options, 'allowColon', true)
  const allowHyphen = readOwnDataOption(options, 'allowHyphen', true)
  const allowDot = readOwnDataOption(options, 'allowDot', false)
  if (
    typeof noSeparator !== 'boolean' ||
    typeof allowColon !== 'boolean' ||
    typeof allowHyphen !== 'boolean' ||
    typeof allowDot !== 'boolean'
  ) {
    return false
  }

  if (noSeparator && MAC_NO_SEPARATOR_PATTERN.test(str)) return true
  if (allowColon && MAC_COLON_PATTERN.test(str)) return true
  if (allowHyphen && MAC_HYPHEN_PATTERN.test(str)) return true
  if (allowDot && MAC_DOT_PATTERN.test(str)) return true

  return false
}

/**
 * Check if string is a valid port number
 *
 * @param str - String to validate
 * @returns true if valid port (1-65535), false otherwise
 *
 * @example
 * ```ts
 * isPort('80') // true
 * isPort('8080') // true
 * isPort('65535') // true
 * isPort('0') // false (ports start at 1)
 * isPort('65536') // false (max is 65535)
 * ```
 */
export function isPort(str: string): boolean {
  if (typeof str !== 'string' || str.length === 0) {
    return false
  }

  if (!PORT_PATTERN.test(str)) {
    return false
  }

  const port = Number(str)
  return port >= 1 && port <= 65535
}
