# NoHub — Contexto para AI

## O que é

NoHub é um SaaS de gestão para operadores de mercado autônomo de condomínio.
Core: mercado autônomo. Módulos: iFood, Mercado Livre, Fiscal, Compras.

## Stack

- Next.js 15 App Router + TypeScript strict
- Tailwind CSS 4 + shadcn/ui
- Prisma 6 + PostgreSQL (Neon)
- Auth.js v5 (NextAuth) com Google OAuth e Magic Link
- Stripe (pagamentos) com webhook
- TanStack Query (data fetching client)
- Zod (validação)
- Sonner (toasts, não usar o toast do shadcn)
- Resend (emails transacionais)

## Multi-tenant

- Todo dado é isolado por `tenantId`
- Tenant = empresa/operador (criado automaticamente no primeiro login)
- User pode ser OWNER, ADMIN ou VIEWER
- Planos: FREE, TRIAL, STARTER, PRO, MULTI

## Módulos

Módulos são ativados por tenant via `TenantModule`:
- IFOOD
- MERCADO_LIVRE
- FISCAL
- COMPRAS

## Convenções

- Português no domínio (mercado, produto, estoque, venda, pedido, nota_fiscal)
- Inglês no código (functions, variables, types)
- Componentes client usam `"use client"` no topo
- Server Actions em pages ou arquivos separados com `"use server"`
- Nunca hex hardcoded nos componentes — usar tokens semânticos Tailwind
- API routes sempre verificam `auth()` antes de qualquer operação
- Todo dado de tenant filtrado por `session.tenant.id`

## Middleware

NÃO importar Auth.js no middleware — estoura limite Edge 1MB.
Usar checagem direta do cookie `authjs.session-token`.

## Design tokens

Fonte única: `design-system/tokens.ts`
Gerar CSS: `npm run tokens`
Verificar: `npm run tokens:check`

## Variáveis de ambiente

Ver `.env.example` para lista completa.
Integrações: Focus NF-e (fiscal), iFood Partner API, Mercado Livre API.
