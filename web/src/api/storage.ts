/** localStorage that falls back to memory where the browser blocks it. */
const memory = new Map<string, string>()

export const storage = {
  get(key: string): string | null {
    if (memory.has(key)) return memory.get(key)!
    try {
      return localStorage.getItem(key)
    } catch {
      return null
    }
  },
  set(key: string, value: string) {
    try {
      localStorage.setItem(key, value)
      memory.delete(key)
    } catch {
      memory.set(key, value)
    }
  },
  remove(key: string) {
    memory.delete(key)
    try {
      localStorage.removeItem(key)
    } catch {
      // Nothing was stored.
    }
  },
}

export const userKey = (userId: string, name: string) => `prgm:v1:${userId}:${name}`

/** crypto.randomUUID is missing on plain-HTTP origins, which home servers often are. */
export function newId(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(16))
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('')
}
