-- CreateEnum
CREATE TYPE "TipoProduto" AS ENUM ('SIMPLES', 'KIT');

-- AlterTable
ALTER TABLE "Produto" ADD COLUMN     "tipo" "TipoProduto" NOT NULL DEFAULT 'SIMPLES';

-- CreateTable
CREATE TABLE "KitComponente" (
    "id" TEXT NOT NULL,
    "kitId" TEXT NOT NULL,
    "produtoId" TEXT NOT NULL,
    "quantidade" DECIMAL(10,3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "KitComponente_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "KitComponente_produtoId_idx" ON "KitComponente"("produtoId");

-- CreateIndex
CREATE UNIQUE INDEX "KitComponente_kitId_produtoId_key" ON "KitComponente"("kitId", "produtoId");

-- AddForeignKey
ALTER TABLE "KitComponente" ADD CONSTRAINT "KitComponente_kitId_fkey" FOREIGN KEY ("kitId") REFERENCES "Produto"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "KitComponente" ADD CONSTRAINT "KitComponente_produtoId_fkey" FOREIGN KEY ("produtoId") REFERENCES "Produto"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
