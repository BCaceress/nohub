-- AlterTable
ALTER TABLE "FornecedorProduto" ADD COLUMN     "codigoFornecedor" TEXT,
ADD COLUMN     "embalagemMinima" DECIMAL(10,3);

-- AlterTable
ALTER TABLE "Produto" ADD COLUMN     "alturaCm" DECIMAL(10,2),
ADD COLUMN     "csosn" VARCHAR(3),
ADD COLUMN     "cstCofins" VARCHAR(2),
ADD COLUMN     "cstIcms" VARCHAR(3),
ADD COLUMN     "cstPis" VARCHAR(2),
ADD COLUMN     "fatorConversao" DECIMAL(10,3),
ADD COLUMN     "larguraCm" DECIMAL(10,2),
ADD COLUMN     "origemSped" VARCHAR(1),
ADD COLUMN     "pesoBruto" DECIMAL(10,3),
ADD COLUMN     "pesoLiquido" DECIMAL(10,3),
ADD COLUMN     "profundidadeCm" DECIMAL(10,2),
ADD COLUMN     "unidadeEmbalagem" TEXT;
