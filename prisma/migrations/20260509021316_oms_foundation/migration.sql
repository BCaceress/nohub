-- CreateEnum
CREATE TYPE "StatusReserva" AS ENUM ('PENDENTE', 'CONFIRMADA', 'PICKING', 'CONSUMIDA', 'LIBERADA');

-- AlterTable
ALTER TABLE "Estoque" ADD COLUMN     "bloqueado" DECIMAL(10,3) NOT NULL DEFAULT 0,
ADD COLUMN     "pontoPedido" DECIMAL(10,3) NOT NULL DEFAULT 0;

-- CreateTable
CREATE TABLE "ReservaEstoque" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "estoqueId" TEXT NOT NULL,
    "quantidade" DECIMAL(10,3) NOT NULL,
    "canal" "CanalVenda" NOT NULL,
    "pedidoId" TEXT,
    "status" "StatusReserva" NOT NULL DEFAULT 'PENDENTE',
    "expiraEm" TIMESTAMP(3),
    "liberadaEm" TIMESTAMP(3),
    "consumidaEm" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ReservaEstoque_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CanalLocal" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "canal" "CanalVenda" NOT NULL,
    "mercadoId" TEXT NOT NULL,
    "prioridade" INTEGER NOT NULL DEFAULT 1,
    "percentualMax" DECIMAL(5,2),
    "fatorSeguranca" DECIMAL(4,3) NOT NULL DEFAULT 1,
    "ativo" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CanalLocal_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "ReservaEstoque_estoqueId_status_idx" ON "ReservaEstoque"("estoqueId", "status");

-- CreateIndex
CREATE INDEX "ReservaEstoque_tenantId_status_idx" ON "ReservaEstoque"("tenantId", "status");

-- CreateIndex
CREATE INDEX "ReservaEstoque_expiraEm_idx" ON "ReservaEstoque"("expiraEm");

-- CreateIndex
CREATE INDEX "CanalLocal_tenantId_canal_ativo_idx" ON "CanalLocal"("tenantId", "canal", "ativo");

-- CreateIndex
CREATE UNIQUE INDEX "CanalLocal_tenantId_canal_mercadoId_key" ON "CanalLocal"("tenantId", "canal", "mercadoId");

-- AddForeignKey
ALTER TABLE "ReservaEstoque" ADD CONSTRAINT "ReservaEstoque_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ReservaEstoque" ADD CONSTRAINT "ReservaEstoque_estoqueId_fkey" FOREIGN KEY ("estoqueId") REFERENCES "Estoque"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ReservaEstoque" ADD CONSTRAINT "ReservaEstoque_pedidoId_fkey" FOREIGN KEY ("pedidoId") REFERENCES "Pedido"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CanalLocal" ADD CONSTRAINT "CanalLocal_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CanalLocal" ADD CONSTRAINT "CanalLocal_mercadoId_fkey" FOREIGN KEY ("mercadoId") REFERENCES "Mercado"("id") ON DELETE CASCADE ON UPDATE CASCADE;
