/** The server answered, and said no. */
export class ApiError extends Error {
  constructor(readonly status: number, message: string) {
    super(message)
  }
}

/** No usable answer: offline, timed out, or something in between replied instead. */
export class UnreachableError extends Error {
  constructor() {
    super('Can’t reach the server. Check your connection and try again.')
  }
}
