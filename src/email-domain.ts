const INVALID_DOMAIN_CHARACTER_PATTERN = /[^\p{L}\p{N}\p{M}.-]/u
const ASCII_DNS_WITH_TLD =
  /^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+(?:[a-z]{2,63}|xn--[a-z0-9-]{1,58}[a-z0-9])$/i
const ASCII_DNS_NO_TLD =
  /^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)*[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/i
const NEEDS_HOST_NORMALIZATION_PATTERN = /[^\x00-\x7F]|xn--/i
const NUMERIC_FINAL_LABEL_PATTERN = /(?:^|\.)(?:0x[0-9a-f]*|[0-9]+)$/i

export function isValidDnsLabels(domain: string, requireTld: boolean): boolean {
  return (
    domain.length > 0 &&
    domain.length <= 253 &&
    (requireTld ? ASCII_DNS_WITH_TLD : ASCII_DNS_NO_TLD).test(domain)
  )
}

export function normalizeEmailDomain(value: string, requireTld: boolean): string | null {
  if (!value) return null

  const withoutTrailingDot =
    value.charCodeAt(value.length - 1) === 46 ? value.slice(0, -1) : value
  if (!withoutTrailingDot) return null

  // Fast ASCII path: valid DNS labels without punycode or numeric/hex final label
  if (
    withoutTrailingDot.length <= 253 &&
    (requireTld ? ASCII_DNS_WITH_TLD : ASCII_DNS_NO_TLD).test(withoutTrailingDot) &&
    !NEEDS_HOST_NORMALIZATION_PATTERN.test(withoutTrailingDot) &&
    (requireTld || !NUMERIC_FINAL_LABEL_PATTERN.test(withoutTrailingDot))
  ) {
    return withoutTrailingDot.toLowerCase()
  }

  // Plain ASCII without punycode or numeric/hex final label already failed DNS syntax
  if (
    !NEEDS_HOST_NORMALIZATION_PATTERN.test(withoutTrailingDot) &&
    !NUMERIC_FINAL_LABEL_PATTERN.test(withoutTrailingDot)
  ) {
    return null
  }

  if (INVALID_DOMAIN_CHARACTER_PATTERN.test(withoutTrailingDot)) {
    return null
  }

  let asciiDomain: string
  try {
    asciiDomain = new URL(`http://${withoutTrailingDot}`).hostname.toLowerCase()
  } catch {
    return null
  }

  return isValidDnsLabels(asciiDomain, requireTld) ? asciiDomain : null
}
