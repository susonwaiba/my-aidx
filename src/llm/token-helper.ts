export function calculateTokenUsage(content: string): number {
  return Math.ceil(content.length / 4)
}
