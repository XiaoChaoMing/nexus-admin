/** First 8 characters of an id, for an account that cannot be looked up (deleted, identity down). */
export function shortId(id: string): string {
  return `#${id.slice(0, 8)}`
}
