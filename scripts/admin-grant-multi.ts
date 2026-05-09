import { PrismaClient, ModuleType, Plan } from "@prisma/client";

const db = new PrismaClient();

async function main() {
  const email = "brunocaceres@live.com";

  const user = await db.user.findUniqueOrThrow({ where: { email } });

  const tenantUser = await db.tenantUser.findFirstOrThrow({
    where: { userId: user.id },
    orderBy: { createdAt: "asc" },
  });

  await db.tenant.update({
    where: { id: tenantUser.tenantId },
    data: { plan: Plan.MULTI, lifetimeAccess: true },
  });

  for (const module of Object.values(ModuleType)) {
    await db.tenantModule.upsert({
      where: { tenantId_module: { tenantId: tenantUser.tenantId, module } },
      update: { ativo: true, activatedAt: new Date() },
      create: { tenantId: tenantUser.tenantId, module, ativo: true, activatedAt: new Date() },
    });
  }

  console.log(
    `✓ Tenant ${tenantUser.tenantId} → MULTI + lifetimeAccess + todos os módulos ativos`
  );
}

main().catch(console.error).finally(() => db.$disconnect());
