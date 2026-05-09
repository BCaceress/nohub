-- CreateEnum
CREATE TYPE "FormaPagamento" AS ENUM ('PIX', 'CARTAO_DEBITO', 'CARTAO_CREDITO');

-- AlterTable
ALTER TABLE "Estoque" ADD COLUMN     "alertaValidadeDias" INTEGER NOT NULL DEFAULT 30;

-- AlterTable
ALTER TABLE "Venda" ADD COLUMN     "contaId" TEXT,
ADD COLUMN     "desconto" DECIMAL(10,2) NOT NULL DEFAULT 0,
ADD COLUMN     "formaPagamento" "FormaPagamento" NOT NULL DEFAULT 'PIX',
ADD COLUMN     "loteConsumido" TEXT,
ADD COLUMN     "transacaoId" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "Venda_transacaoId_key" ON "Venda"("transacaoId");

-- AddForeignKey
ALTER TABLE "Venda" ADD CONSTRAINT "Venda_contaId_fkey" FOREIGN KEY ("contaId") REFERENCES "ContaFinanceira"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Venda" ADD CONSTRAINT "Venda_transacaoId_fkey" FOREIGN KEY ("transacaoId") REFERENCES "Transacao"("id") ON DELETE SET NULL ON UPDATE CASCADE;
