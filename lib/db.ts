import { Prisma, PrismaClient } from "@prisma/client"

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined
}

export const db =
  globalForPrisma.prisma ??
  new PrismaClient({
    log: process.env.NODE_ENV === "development" ? ["query", "error", "warn"] : ["error"],
  })

if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = db

/**
 * Executa fn dentro de transação Serializable com retry em caso de
 * 40001 (serialization_failure) — caracteristico de race em reserva
 * de estoque sob concorrência.
 */
export async function withSerializable<T>(
  fn: (tx: Prisma.TransactionClient) => Promise<T>,
  opts: { maxRetries?: number; timeoutMs?: number } = {}
): Promise<T> {
  const maxRetries = opts.maxRetries ?? 3
  const timeoutMs = opts.timeoutMs ?? 15000
  let attempt = 0
  let lastError: unknown

  while (attempt <= maxRetries) {
    try {
      return await db.$transaction(fn, {
        isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
        timeout: timeoutMs,
      })
    } catch (err) {
      lastError = err
      const code =
        err instanceof Prisma.PrismaClientKnownRequestError ? err.code : null
      const isSerializationConflict =
        code === "P2034" ||
        (err instanceof Error && /40001|serialization_failure/i.test(err.message))

      if (!isSerializationConflict || attempt === maxRetries) throw err

      attempt++
      const backoff = 25 * 2 ** attempt + Math.random() * 25
      await new Promise((r) => setTimeout(r, backoff))
    }
  }

  throw lastError
}
