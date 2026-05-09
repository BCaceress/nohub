import { PrismaClient, Plan, TenantUserRole, ModuleType } from "@prisma/client"

const db = new PrismaClient()

async function main() {
  console.log("🌱 Iniciando seed...")

  // Tenant de exemplo
  const tenant = await db.tenant.upsert({
    where: { cnpj: "12.345.678/0001-90" },
    update: {},
    create: {
      nome: "Mercados do Bruno",
      nomeFantasia: "MDB Autônomos",
      cnpj: "12.345.678/0001-90",
      email: "admin@example.com",
      plan: Plan.TRIAL,
      trialEndsAt: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000),
    },
  })
  console.log("✅ Tenant criado:", tenant.nome)

  // Módulos ativos (trial tem todos)
  for (const module of Object.values(ModuleType)) {
    await db.tenantModule.upsert({
      where: { tenantId_module: { tenantId: tenant.id, module } },
      update: { ativo: true },
      create: { tenantId: tenant.id, module, ativo: true, activatedAt: new Date() },
    })
  }
  console.log("✅ Módulos ativados")

  // Mercados
  const mercado1 = await db.mercado.create({
    data: {
      tenantId: tenant.id,
      nome: "Mercado Bloco A",
      condominio: "Condomínio Jardins",
      endereco: "Rua das Flores, 100",
      cidade: "Gravataí",
      estado: "RS",
    },
  })

  const mercado2 = await db.mercado.create({
    data: {
      tenantId: tenant.id,
      nome: "Mercado Bloco B",
      condominio: "Condomínio Jardins",
      endereco: "Rua das Flores, 100",
      cidade: "Gravataí",
      estado: "RS",
    },
  })
  console.log("✅ Mercados criados")

  // Produtos
  const produtos = [
    { nome: "Coca-Cola 350ml", categoria: "Bebidas", precoVenda: 4.5, precoCusto: 2.8, codigoBarras: "7894900011517" },
    { nome: "Água Mineral 500ml", categoria: "Bebidas", precoVenda: 2.5, precoCusto: 1.2, codigoBarras: "7896065200140" },
    { nome: "Biscoito Oreo", categoria: "Snacks", precoVenda: 6.9, precoCusto: 4.2, codigoBarras: "7622210706218" },
    { nome: "Batata Chips", categoria: "Snacks", precoVenda: 8.5, precoCusto: 5.0, codigoBarras: "7896213000215" },
    { nome: "Achocolatado 200ml", categoria: "Bebidas", precoVenda: 3.5, precoCusto: 2.1, codigoBarras: "7896259410072" },
  ]

  for (const p of produtos) {
    const produto = await db.produto.create({
      data: {
        ...p,
        tenantId: tenant.id,
        margemLucro: ((p.precoVenda - p.precoCusto) / p.precoCusto) * 100,
      },
    })

    // Estoque nos dois mercados
    await db.estoque.create({
      data: { produtoId: produto.id, mercadoId: mercado1.id, quantidade: Math.floor(Math.random() * 20) + 5, minimo: 3 },
    })
    await db.estoque.create({
      data: { produtoId: produto.id, mercadoId: mercado2.id, quantidade: Math.floor(Math.random() * 10) + 2, minimo: 3 },
    })
  }
  console.log("✅ Produtos e estoque criados")

  // Conta financeira
  await db.contaFinanceira.create({
    data: {
      tenantId: tenant.id,
      nome: "Caixa Principal",
      tipo: "CAIXA",
      saldo: 1250.0,
    },
  })
  console.log("✅ Conta financeira criada")

  console.log("\n🎉 Seed concluído!")
  console.log("Tenant ID:", tenant.id)
}

main()
  .catch((e) => {
    console.error(e)
    process.exit(1)
  })
  .finally(async () => {
    await db.$disconnect()
  })
