export function calculateTokenUsage(content: string): number {
  // A simple heuristic to calculate token usage based on content length
  // Assuming an average of 4 characters per token
  return Math.ceil(content.length / 4)
}
