/**
 * Script para provisionar acesso vitalício a um usuário.
 * Uso: npx tsx prisma/lifetime-user.ts
 */
import { PrismaClient, Plan, TenantUserRole, ModuleType } from "@prisma/client";

const db = new PrismaClient();

const EMAIL = "brunocaceres@live.com";

async function main() {
  console.log(`🔑 Provisionando acesso vitalício para: ${EMAIL}`);

  // Upsert user
  const user = await db.user.upsert({
    where: { email: EMAIL },
    update: {},
    create: {
      email: EMAIL,
      name: "Bruno Caceres",
      emailVerified: new Date(),
    },
  });
  console.log("✅ Usuário:", user.id);

  // Verifica se já tem tenant
  const existingTenantUser = await db.tenantUser.findFirst({
    where: { userId: user.id, role: TenantUserRole.OWNER },
    include: { tenant: true },
  });

  let tenantId: string;

  if (existingTenantUser) {
    tenantId = existingTenantUser.tenantId;
    console.log("ℹ️  Tenant existente:", tenantId);
    // Atualiza para lifetime + MULTI
    await db.tenant.update({
      where: { id: tenantId },
      data: {
        plan: Plan.MULTI,
        lifetimeAccess: true,
        trialEndsAt: null,
      },
    });
  } else {
    // Cria tenant novo
    const tenant = await db.tenant.create({
      data: {
        nome: "Bruno Caceres",
        nomeFantasia: "NoHub Owner",
        email: EMAIL,
        plan: Plan.MULTI,
        lifetimeAccess: true,
      },
    });
    tenantId = tenant.id;
    console.log("✅ Tenant criado:", tenantId);

    // Vincula user como OWNER
    await db.tenantUser.create({
      data: {
        userId: user.id,
        tenantId,
        role: TenantUserRole.OWNER,
      },
    });
  }

  // Ativa todos os módulos
  for (const module of Object.values(ModuleType)) {
    await db.tenantModule.upsert({
      where: { tenantId_module: { tenantId, module } },
      update: { ativo: true },
      create: { tenantId, module, ativo: true, activatedAt: new Date() },
    });
  }
  console.log("✅ Todos os módulos ativados");
  console.log("🎉 Acesso vitalício configurado com sucesso!");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => db.$disconnect());
