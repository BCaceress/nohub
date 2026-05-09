import { db } from "../lib/db"
import { expirarReservas } from "../lib/estoque"

async function main() {
  const inicio = Date.now()
  const liberadas = await expirarReservas(db)
  const duracaoMs = Date.now() - inicio

  console.log(
    `[expirar-reservas] liberadas=${liberadas} duracaoMs=${duracaoMs} timestamp=${new Date().toISOString()}`
  )
}

main()
  .catch((err) => {
    console.error("[expirar-reservas] erro:", err)
    process.exit(1)
  })
  .finally(async () => {
    await db.$disconnect()
  })
