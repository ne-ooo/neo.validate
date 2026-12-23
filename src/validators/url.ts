import type { URLOptions } from '../types.js'
import { isValidDnsLabels } from '../email-domain.js'
import {
  copyOwnNormalizedSet,
  isPositiveInteger,
  MISSING_OPTION,
  readOwnDataOption,
} from '../options.js'
import { isBase64 } from './format.js'

const URL_PROTOCOL_PATTERN = /^[a-z][a-z\d+.-]*:\/\//i
const ABSOLUTE_URL_SCHEME_PATTERN = /^[a-z][a-z\d+.-]*:/i
const UNSAFE_URL_INPUT_PATTERN = /[\\\x00-\x1F\x7F]/
const INVALID_PERCENT_ENCODING_PATTERN = /%(?![0-9A-Fa-f]{2})/
const AUTHORITY_END_PATTERN = /[/?#]/
const BRACKETED_HOST_WITH_PORT_PATTERN = /^\[[^\]]+\]:\d+$/
const HOST_WITH_PORT_PATTERN = /:\d+$/
const URL_IPV4_PATTERN =
  /^(?:(?:25[0-5]|2[0-4]\d|[01]?\d\d?)\.){3}(?:25[0-5]|2[0-4]\d|[01]?\d\d?)$/
const DEFAULT_MAX_URL_LENGTH = 2084
const DEFAULT_PROTOCOL_SET: ReadonlySet<string> = /* @__PURE__ */ new Set(['http', 'https', 'ftp'])
const ALWAYS_INVALID_URL = (_str: string): boolean => false

/**
 * Validate a URL with the WHATWG URL parser and policy options
 *
 * Supports HTTP, HTTPS, and FTP by default. Options can enable file and data URLs.
 *
 * @param str - String to validate
 * @param options - URL validation options
 * @returns true if valid URL, false otherwise
 *
 * @example
 * ```ts
 * isURL('https://example.com') // true
 * isURL('example.com', { requireProtocol: false }) // true
 * isURL('ftp://files.example.com') // true
 * isURL('http://spam.com', { disallowedHosts: ['spam.com'] }) // false
 * ```
 */
export function isURL(
  str: string,
  options: URLOptions | undefined = undefined
): boolean {
  if (typeof str !== 'string' || str.length === 0) {
    return false
  }

  const resolvedOptions = options === undefined
    ? DEFAULT_RESOLVED_URL_OPTIONS
    : resolveUrlOptions(options)
  return resolvedOptions ? validateURL(str, resolvedOptions) : false
}

/**
 * Compile an immutable URL-validation policy for repeated use
 *
 * Invalid options produce a validator that always returns false.
 */
export function createURLValidator(
  options: URLOptions | undefined = undefined
): (str: string) => boolean {
  const resolvedOptions = options === undefined
    ? DEFAULT_RESOLVED_URL_OPTIONS
    : resolveUrlOptions(options)
  return resolvedOptions
    ? (str: string) => validateURL(str, resolvedOptions)
    : ALWAYS_INVALID_URL
}

function validateURL(str: string, resolvedOptions: ResolvedUrlOptions): boolean {
  if (typeof str !== 'string' || str.length === 0) return false
  const {
    maxLength,
    protocols,
    requireProtocol,
    requireHost,
    requireTld,
    requirePort,
    requireValidProtocol,
    allowQueryComponents,
    allowFragments,
    allowDataUrl,
    allowedHosts,
    disallowedHosts,
  } = resolvedOptions

  if (
    str.length > maxLength ||
    str.charCodeAt(0) === 32 ||
    str.charCodeAt(str.length - 1) === 32 ||
    UNSAFE_URL_INPUT_PATTERN.test(str)
  ) {
    return false
  }

  const hasAbsoluteScheme = ABSOLUTE_URL_SCHEME_PATTERN.test(str)
  if (!hasAbsoluteScheme && requireProtocol) {
    return false
  }

  // Prefix only input without an absolute scheme. Absolute schemes are parsed
  // as supplied so protocol and host policy apply to the downstream URL.
  const valueToParse = hasAbsoluteScheme ? str : `http://${str}`

  let url: URL
  try {
    url = new URL(valueToParse)
  } catch {
    return false
  }

  const rawProtocol = url.protocol
  const protocol = rawProtocol.slice(0, -1).toLowerCase()

  if (protocol === 'data') {
    if (!allowDataUrl) return false
    if (!isValidDataUrl(url)) return false
    if (allowedHosts.size > 0) return false
    return checkComponents(url, allowQueryComponents, allowFragments)
  }

  if (requireValidProtocol && !protocols.has(protocol)) {
    return false
  }

  const rawHostname = url.hostname
  if ((requireHost || requirePort) && !rawHostname) {
    return false
  }

  if (requirePort && !hasExplicitPort(str)) {
    return false
  }

  if (rawHostname) {
    const hostname = normalizeParsedHostname(rawHostname)
    if (!hostname) return false
    if (allowedHosts.size > 0 && !allowedHosts.has(hostname)) {
      return false
    }
    if (disallowedHosts.size > 0 && disallowedHosts.has(hostname)) {
      return false
    }
    if (
      !hostname.includes(':') &&
      !URL_IPV4_PATTERN.test(hostname) &&
      !isValidDnsLabels(
        hostname.endsWith('.') ? hostname.slice(0, -1) : hostname,
        requireTld
      )
    ) {
      return false
    }
  } else if (allowedHosts.size > 0) {
    return false
  }

  if (!allowQueryComponents || !allowFragments) {
    return checkComponents(url, allowQueryComponents, allowFragments)
  }

  return true
}

function checkComponents(
  url: URL,
  allowQueryComponents: boolean,
  allowFragments: boolean
): boolean {
  if (allowQueryComponents && allowFragments) return true
  const href = url.href
  const fragmentIndex = href.indexOf('#')
  if (!allowFragments && fragmentIndex !== -1) return false
  if (!allowQueryComponents) {
    const queryIndex = href.indexOf('?')
    if (queryIndex !== -1 && (fragmentIndex === -1 || queryIndex < fragmentIndex)) {
      return false
    }
  }
  return true
}

interface ResolvedUrlOptions {
  maxLength: number
  protocols: ReadonlySet<string>
  requireProtocol: boolean
  requireHost: boolean
  requireTld: boolean
  requirePort: boolean
  requireValidProtocol: boolean
  allowQueryComponents: boolean
  allowFragments: boolean
  allowDataUrl: boolean
  allowedHosts: ReadonlySet<string>
  disallowedHosts: ReadonlySet<string>
}

const DEFAULT_RESOLVED_URL_OPTIONS = /* @__PURE__ */ Object.freeze(
  /* @__PURE__ */ resolveUrlOptions({})!
)

function normalizeProtocol(protocol: string): string | null {
  return protocol.length > 0 ? protocol.toLowerCase() : null
}

function resolveUrlOptions(value: unknown): ResolvedUrlOptions | null {
  const maxLength = readOwnDataOption(value, 'maxLength', DEFAULT_MAX_URL_LENGTH)
  const protocolsValue = readOwnDataOption(value, 'protocols', MISSING_OPTION)
  const requireProtocol = readOwnDataOption(value, 'requireProtocol', true)
  const requireHost = readOwnDataOption(value, 'requireHost', true)
  const requireTld = readOwnDataOption(value, 'requireTld', false)
  const requirePort = readOwnDataOption(value, 'requirePort', false)
  const requireValidProtocol = readOwnDataOption(value, 'requireValidProtocol', true)
  const allowQueryComponents = readOwnDataOption(value, 'allowQueryComponents', true)
  const allowFragments = readOwnDataOption(value, 'allowFragments', true)
  const allowDataUrl = readOwnDataOption(value, 'allowDataUrl', false)
  const allowedHostsValue = readOwnDataOption(value, 'allowedHosts', MISSING_OPTION)
  const disallowedHostsValue = readOwnDataOption(value, 'disallowedHosts', MISSING_OPTION)

  if (
    !isPositiveInteger(maxLength) ||
    typeof requireProtocol !== 'boolean' ||
    typeof requireHost !== 'boolean' ||
    typeof requireTld !== 'boolean' ||
    typeof requirePort !== 'boolean' ||
    typeof requireValidProtocol !== 'boolean' ||
    typeof allowQueryComponents !== 'boolean' ||
    typeof allowFragments !== 'boolean' ||
    typeof allowDataUrl !== 'boolean'
  ) {
    return null
  }

  const protocols = copyOwnNormalizedSet(
    protocolsValue,
    normalizeProtocol,
    DEFAULT_PROTOCOL_SET
  )
  const allowedHosts = copyOwnNormalizedSet(allowedHostsValue, normalizeHostname)
  const disallowedHosts = copyOwnNormalizedSet(disallowedHostsValue, normalizeHostname)
  if (!protocols || !allowedHosts || !disallowedHosts) return null

  return {
    maxLength,
    protocols,
    requireProtocol,
    requireHost,
    requireTld,
    requirePort,
    requireValidProtocol,
    allowQueryComponents,
    allowFragments,
    allowDataUrl,
    allowedHosts,
    disallowedHosts,
  }
}

function isValidDataUrl(url: URL): boolean {
  const value = url.pathname
  const commaIndex = value.indexOf(',')
  if (commaIndex === -1 || INVALID_PERCENT_ENCODING_PATTERN.test(value)) return false

  const hasBase64Marker = findBase64Marker(value, commaIndex)
  if (hasBase64Marker === null) return false
  if (!hasBase64Marker) return true

  let data: string
  try {
    data = decodeURIComponent(value.slice(commaIndex + 1))
  } catch {
    return false
  }
  return data.length === 0 || isBase64(data)
}

function findBase64Marker(value: string, commaIndex: number): boolean | null {
  let partStart = 0
  for (let partEnd = 0; partEnd <= commaIndex; partEnd++) {
    if (partEnd !== commaIndex && value.charCodeAt(partEnd) !== 59) continue
    if (partStart === 0 && partEnd > 0) {
      const slashIndex = value.indexOf('/')
      if (slashIndex <= 0 || slashIndex >= partEnd - 1) return null
    }
    if (
      partEnd - partStart === 6 &&
      value.slice(partStart, partEnd).toLowerCase() === 'base64'
    ) {
      return partEnd === commaIndex ? true : null
    }
    partStart = partEnd + 1
  }
  return false
}

function normalizeHostname(value: unknown): string | null {
  if (typeof value !== 'string' || value.length === 0 || value.trim() !== value) return null

  const hasBrackets = value.startsWith('[') && value.endsWith(']')
  const candidate = value.includes(':') && !hasBrackets ? `[${value}]` : value

  let parsed: URL
  try {
    parsed = new URL(`http://${candidate}`)
  } catch {
    return null
  }

  if (
    parsed.username ||
    parsed.password ||
    parsed.port ||
    parsed.search ||
    parsed.hash ||
    parsed.pathname !== '/'
  ) {
    return null
  }

  return normalizeParsedHostname(parsed.hostname)
}

function normalizeParsedHostname(value: string): string | null {
  let hostname = value.toLowerCase()
  if (hostname.startsWith('[') && hostname.endsWith(']')) {
    hostname = hostname.slice(1, -1)
  } else if (hostname.endsWith('.')) {
    hostname = hostname.slice(0, -1)
  }

  return hostname || null
}

function hasExplicitPort(value: string): boolean {
  const protocolMatch = value.match(URL_PROTOCOL_PATTERN)
  const withoutScheme = protocolMatch ? value.slice(protocolMatch[0].length) : value
  const authorityEnd = withoutScheme.search(AUTHORITY_END_PATTERN)
  const authority = authorityEnd === -1 ? withoutScheme : withoutScheme.slice(0, authorityEnd)
  const host = authority.slice(authority.lastIndexOf('@') + 1)

  if (host.startsWith('[')) {
    return BRACKETED_HOST_WITH_PORT_PATTERN.test(host)
  }

  return HOST_WITH_PORT_PATTERN.test(host)
}
