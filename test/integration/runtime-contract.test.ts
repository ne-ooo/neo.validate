import { describe, expect, it } from 'vitest'
import {
  createEmailValidator,
  createURLValidator,
  isAlpha,
  isAlphanumeric,
  isBase64,
  isCreditCard,
  isDecimal,
  isEmail,
  isFloat,
  isInt,
  isIP,
  isISBN,
  isJSON,
  isLength,
  isMACAddress,
  isNumeric,
  isURL,
  isJWT,
  ltrim,
  normalizeEmail,
  rtrim,
  stripLow,
  trim,
} from '../../src/index.js'

describe('runtime argument contract', () => {
  it('preserves the public function arity', () => {
    expect(isEmail.length).toBe(1)
    expect(isURL.length).toBe(1)
    expect(createEmailValidator.length).toBe(0)
    expect(createURLValidator.length).toBe(0)
  })

  it('returns false for malformed validator options', () => {
    const calls = [
      () => isEmail('user@example.com', null as any),
      () => isURL('https://example.com', { requireHost: 'yes' } as any),
      () => isNumeric('1', null as any),
      () => isInt('1', null as any),
      () => isFloat('1', null as any),
      () => isDecimal('1.0', null as any),
      () => isAlpha('abc', null as any),
      () => isAlphanumeric('abc1', 1 as any),
      () => isLength('abc', null as any),
      () => isBase64('YQ==', null as any),
      () => isJSON('{}', null as any),
      () => isMACAddress('00:00:00:00:00:00', null as any),
      () => isJWT('a.a.a', null as any),
      () => isCreditCard('4111111111111111', null as any),
    ]

    for (const call of calls) {
      expect(call).not.toThrow()
      expect(call()).toBe(false)
    }
  })

  it('returns a string for malformed sanitizer arguments', () => {
    const calls = [
      () => trim('abc', null as any),
      () => ltrim('abc', 1 as any),
      () => rtrim('abc', {} as any),
      () => normalizeEmail(null as any),
      () => normalizeEmail('a@example.com', null as any),
      () => stripLow('abc', 'yes' as any),
    ]

    for (const call of calls) {
      expect(call).not.toThrow()
      expect(typeof call()).toBe('string')
    }
  })

  it('rejects option accessors and revoked proxies without executing them', () => {
    const accessor = (key: string) =>
      Object.defineProperty({}, key, {
        get() {
          throw new Error('option accessors must not execute')
        },
      })
    const jwt =
      'eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxMjM0NTY3ODkwIn0.c2lnbmF0dXJl'
    const accessorCalls = [
      () => isEmail('user@example.com', accessor('requireTld')),
      () => isURL('https://example.com', accessor('requireHost')),
      () => isNumeric('1', accessor('min')),
      () => isInt('1', accessor('allowLeadingZeroes')),
      () => isFloat('1.5', accessor('locale')),
      () => isDecimal('1.5', accessor('locale')),
      () => isLength('abc', accessor('min')),
      () => isBase64('YQ==', accessor('urlSafe')),
      () => isJSON('{}', accessor('maxLength')),
      () => isMACAddress('00:00:00:00:00:00', accessor('allowColon')),
      () => isJWT(jwt, accessor('maxLength')),
      () => isCreditCard('4111111111111111', accessor('provider')),
    ]

    for (const call of accessorCalls) {
      expect(call).not.toThrow()
      expect(call()).toBe(false)
    }
    expect(() => normalizeEmail('User@Example.com', accessor('allLowercase'))).not.toThrow()
    expect(normalizeEmail('User@Example.com', accessor('allLowercase'))).toBe(
      'User@Example.com'
    )

    const revoked = Proxy.revocable({}, {})
    revoked.revoke()
    const proxyCalls = [
      () => isEmail('user@example.com', revoked.proxy),
      () => isURL('https://example.com', revoked.proxy),
      () => isNumeric('1', revoked.proxy),
      () => isInt('1', revoked.proxy),
      () => isFloat('1.5', revoked.proxy),
      () => isDecimal('1.5', revoked.proxy),
      () => isLength('abc', revoked.proxy),
      () => isBase64('YQ==', revoked.proxy),
      () => isJSON('{}', revoked.proxy),
      () => isMACAddress('00:00:00:00:00:00', revoked.proxy),
      () => isJWT(jwt, revoked.proxy),
      () => isCreditCard('4111111111111111', revoked.proxy),
    ]
    for (const call of proxyCalls) {
      expect(call).not.toThrow()
      expect(call()).toBe(false)
    }
    expect(normalizeEmail('User@Example.com', revoked.proxy)).toBe('User@Example.com')
  })

  it('ignores inherited option policies across the public API', () => {
    const inherited = (key: string, value: unknown) => Object.create({ [key]: value })
    const jwt =
      'eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxMjM0NTY3ODkwIn0.c2lnbmF0dXJl'

    expect(isEmail('user@localhost', inherited('requireTld', false))).toBe(false)
    expect(isURL('data:text/plain,hello', inherited('allowDataUrl', true))).toBe(false)
    expect(isNumeric('1', inherited('min', 2))).toBe(true)
    expect(isInt('01', inherited('allowLeadingZeroes', true))).toBe(false)
    expect(isFloat('1.5', inherited('locale', 'de-DE'))).toBe(true)
    expect(isDecimal('1.5', inherited('locale', 'de-DE'))).toBe(true)
    expect(isLength('abc', inherited('min', 4))).toBe(true)
    expect(isBase64('_w==', inherited('urlSafe', true))).toBe(false)
    expect(isJSON('{}', inherited('maxLength', 1))).toBe(true)
    expect(
      isMACAddress('00:00:00:00:00:00', inherited('allowColon', false))
    ).toBe(true)
    expect(isJWT(jwt, inherited('maxLength', 1))).toBe(true)
    expect(
      isCreditCard('4111111111111111', inherited('provider', 'amex'))
    ).toBe(true)
    expect(normalizeEmail('User@Example.com', inherited('allLowercase', false))).toBe(
      'user@example.com'
    )
  })

  it('preserves fast-path parity across arities, IPv6 edges, base64 padding, surrogate lengths, and empty host policies', () => {
    expect(isNumeric.length).toBe(1)
    expect(isInt.length).toBe(1)
    expect(isFloat.length).toBe(1)
    expect(isDecimal.length).toBe(1)
    expect(isLength.length).toBe(1)
    expect(isBase64.length).toBe(1)
    expect(isJSON.length).toBe(1)
    expect(isMACAddress.length).toBe(1)
    expect(isJWT.length).toBe(1)
    expect(isCreditCard.length).toBe(1)
    expect(normalizeEmail.length).toBe(1)

    expect(isEmail('user@example.com', { hostWhitelist: [], hostBlacklist: [] })).toBe(true)
    expect(isEmail('user@example.com', { hostWhitelist: undefined as any })).toBe(false)
    expect(isEmail('user@example.xn--a-')).toBe(false)
    expect(isEmail('user@a.0x1a', { requireTld: false })).toBe(false)
    expect(isURL('https://example.com', { allowedHosts: [], disallowedHosts: [] })).toBe(true)
    expect(isURL('https://example.com', { protocols: undefined as any })).toBe(false)

    expect(isBase64('AA==')).toBe(true)
    expect(isBase64('AB==')).toBe(false)
    expect(isBase64('AAA=')).toBe(true)
    expect(isBase64('AAB=')).toBe(false)
    expect(isBase64('AAAA=')).toBe(false)
    expect(isBase64('===')).toBe(false)

    expect(isLength('\ud83d\ude00', { min: 1, max: 1 })).toBe(true)
    expect(isLength('\ud83da\udc00', { min: 3, max: 3 })).toBe(true)
    expect(isLength('hello')).toBe(true)

    // Exact URL parity for double trailing dots and leading-zero IPv4 on custom schemes
    expect(isURL('https://example.com..')).toBe(true)
    expect(isURL('redis://10.0.0.01:6379', { protocols: ['redis'], requireTld: true })).toBe(true)
    expect(isURL('https://example.com', { protocols: [] })).toBe(false)
    expect(isURL('file:///tmp/a', { protocols: ['file'], requireHost: false, allowedHosts: ['example.com'] })).toBe(false)

    // Email domain invalid characters and exact 254/255-byte UTF-8 boundary
    expect(isEmail('u@evil.com/é')).toBe(false)
    expect(isEmail('u@münchen.de:80')).toBe(false)
    const domain254 = `${'a'.repeat(63)}.${'b'.repeat(63)}.${'c'.repeat(57)}.com`
    const domain255 = `${'a'.repeat(63)}.${'b'.repeat(63)}.${'c'.repeat(58)}.com`
    expect(isEmail(`${'é'.repeat(32)}@${domain254}`)).toBe(true)
    expect(isEmail(`${'é'.repeat(32)}@${domain255}`)).toBe(false)

    // IPv6 invalid hextet length, non-hex char, trailing colon, and 8-unit compression
    expect(isIP('12345::1', 6)).toBe(false)
    expect(isIP('g::1', 6)).toBe(false)
    expect(isIP('1::2:', 6)).toBe(false)
    expect(isIP('1:2:3:4:5:6:7::8', 6)).toBe(false)

    // Credit card providers without explicit provider option (UnionPay and 2-series MasterCard)
    expect(isCreditCard('2221000000000009')).toBe(true)
    expect(isCreditCard('6200000000000005')).toBe(true)
    expect(isCreditCard('8100000000000002')).toBe(true)

    // JWT '=' padding rejection (valid base64url segment except padding) and lowercase ISBN-10 'x'
    expect(isJWT('eyJhbGciOiJIUzI1NiJ9.e30.YQ==')).toBe(false)
    expect(isISBN('0-8044-2957-x', 10)).toBe(true)

    // Default en-US decimal separator stays synchronized with LRU eviction if Intl fails and recovers
    const evictDecimalCache = () => {
      for (let i = 0; i < 32; i++) {
        isFloat('1.5', { locale: `x-evict-${i}-invalid!` })
      }
    }
    const originalNumberFormat = Intl.NumberFormat
    try {
      evictDecimalCache()
      Intl.NumberFormat = function () {
        throw new Error('Intl unavailable')
      } as unknown as typeof Intl.NumberFormat
      expect(isFloat('1.5')).toBe(false)
      expect(isDecimal('1.5')).toBe(false)
    } finally {
      Intl.NumberFormat = originalNumberFormat
    }
    evictDecimalCache()
    expect(isFloat('1.5')).toBe(true)
    expect(isDecimal('1.5')).toBe(true)
  })

  it('contains Object.prototype index pollution and preserves Proxy policy snapshot ordering', () => {
    Object.defineProperty(Object.prototype, '0', {
      configurable: true,
      set() {},
      get() {
        throw new Error('inherited index getter must not run')
      },
    })
    try {
      expect(isURL('https://example.com', { protocols: ['https'] })).toBe(true)
      expect(createURLValidator({ protocols: ['https'] })('https://example.com')).toBe(true)
      expect(isEmail('user@example.com', { hostWhitelist: ['example.com'] })).toBe(true)
      expect(createEmailValidator({ hostWhitelist: ['example.com'] })('user@example.com')).toBe(true)
    } finally {
      delete (Object.prototype as Record<string, unknown>)[0]
    }

    const urlHosts = Proxy.revocable(['example.com'], {})
    const urlOptions = new Proxy(
      { allowedHosts: urlHosts.proxy },
      {
        getOwnPropertyDescriptor(target, key) {
          if (key === 'disallowedHosts') urlHosts.revoke()
          return Reflect.getOwnPropertyDescriptor(target, key)
        },
      }
    )
    expect(isURL('https://example.com', urlOptions)).toBe(false)

    const emailHosts = Proxy.revocable(['example.com'], {})
    const emailOptions = new Proxy(
      { hostBlacklist: emailHosts.proxy },
      {
        getOwnPropertyDescriptor(target, key) {
          if (key === 'hostWhitelist') emailHosts.revoke()
          return Reflect.getOwnPropertyDescriptor(target, key)
        },
      }
    )
    expect(isEmail('user@example.com', emailOptions)).toBe(false)
  })
})
