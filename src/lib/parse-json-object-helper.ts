export function parseJsonObject(
  value: string | Record<string, unknown> | undefined | null
): Record<string, unknown> {
  if (typeof value === 'object' && value !== null) {
    return value
  }
  if (typeof value === 'string') {
    if (
      value.at(0) === '{' &&
      value.at(1) === '"' &&
      value.at(value.length - 1) === '}'
    ) {
      return JSON.parse(value) as Record<string, unknown>
    }
  }
  return {}
}
