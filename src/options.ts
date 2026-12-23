export const INVALID_OPTION = Symbol('invalid-option')
export const MISSING_OPTION = Symbol('missing-option')
export const EMPTY_STRING_SET: ReadonlySet<string> = /* @__PURE__ */ new Set()

export function isPositiveInteger(value: unknown): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value > 0
}

export function getLruEntry<V>(cache: Map<string, V>, key: string): V | undefined {
  const cached = cache.get(key)
  if (cached !== undefined) {
    cache.delete(key)
    cache.set(key, cached)
  }
  return cached
}

export function setLruEntry<V>(
  cache: Map<string, V>,
  key: string,
  value: V,
  limit: number
): void {
  if (cache.has(key)) cache.delete(key)
  if (cache.size >= limit) {
    const oldestKey = cache.keys().next().value
    if (oldestKey !== undefined) cache.delete(oldestKey)
  }
  cache.set(key, value)
}

export function readOwnDataOption(
  value: unknown,
  key: string,
  fallback: unknown
): unknown | typeof INVALID_OPTION {
  if (!value || typeof value !== 'object') return INVALID_OPTION

  try {
    const descriptor = Object.getOwnPropertyDescriptor(value, key)
    if (!descriptor) return fallback
    return Object.hasOwn(descriptor, 'value') ? descriptor.value : INVALID_OPTION
  } catch {
    return INVALID_OPTION
  }
}

export function copyOwnNormalizedSet(
  raw: unknown,
  normalize: (item: string) => string | null,
  fallback: ReadonlySet<string> = EMPTY_STRING_SET
): ReadonlySet<string> | null {
  if (raw === MISSING_OPTION) return fallback
  try {
    if (!Array.isArray(raw)) return null
    const lengthDescriptor = Object.getOwnPropertyDescriptor(raw, 'length')
    if (
      !lengthDescriptor ||
      !Object.hasOwn(lengthDescriptor, 'value') ||
      !Number.isSafeInteger(lengthDescriptor.value) ||
      lengthDescriptor.value < 0 ||
      lengthDescriptor.value > 10_000
    ) {
      return null
    }

    const length = lengthDescriptor.value
    if (length === 0) return EMPTY_STRING_SET

    const set = new Set<string>()
    for (let index = 0; index < length; index++) {
      const descriptor = Object.getOwnPropertyDescriptor(raw, String(index))
      if (
        !descriptor ||
        !Object.hasOwn(descriptor, 'value') ||
        typeof descriptor.value !== 'string'
      ) {
        return null
      }
      const normalized = normalize(descriptor.value)
      if (!normalized) return null
      set.add(normalized)
    }
    return set
  } catch {
    return null
  }
}
