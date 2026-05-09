"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  Store,
  Warehouse,
  Package,
  BarChart3,
  ShoppingCart,
  Receipt,
  Truck,
  DollarSign,
  Zap,
  ChevronRight,
  Lock,
  Tag,
  ArrowRightLeft,
  ClipboardList,
  ShoppingBag,
  RefreshCw,
  PanelLeftClose,
  PanelLeftOpen,
  Crown,
  X,
} from "lucide-react";
import { useTenant } from "@/hooks/use-tenant";
import { getPlanLabel } from "@/lib/subscription";
import { cn } from "@/lib/utils";
import { Plan } from "@prisma/client";

const navGroups = [
  {
    label: null,
    items: [{ href: "/dashboard", label: "Dashboard", icon: LayoutDashboard }],
  },
  {
    label: "Operação",
    items: [
      { href: "/mercados", label: "Mercados", icon: Store },
      { href: "/cd", label: "Centros de Dist.", icon: Warehouse },
      { href: "/produtos", label: "Produtos", icon: Package },
      { href: "/categorias", label: "Categorias", icon: Tag },
    ],
  },
  {
    label: "Finanças",
    items: [
      { href: "/financeiro", label: "Financeiro", icon: DollarSign },
      { href: "/vendas", label: "Vendas", icon: ShoppingBag },
    ],
  },
  {
    label: "Estoque",
    items: [
      { href: "/estoque", label: "Estoque", icon: BarChart3 },
      {
        href: "/transferencias",
        label: "Transferências",
        icon: ArrowRightLeft,
      },
      { href: "/reposicao", label: "Reposição", icon: RefreshCw },
      { href: "/inventarios", label: "Inventários", icon: ClipboardList },
    ],
  },
  {
    label: "Módulos",
    items: [
      {
        href: "/pedidos",
        label: "Pedidos (iFood)",
        icon: ShoppingCart,
        module: "IFOOD" as const,
      },
      {
        href: "/fiscal",
        label: "Fiscal / NF-e",
        icon: Receipt,
        module: "FISCAL" as const,
      },
      {
        href: "/fornecedores",
        label: "Fornecedores",
        icon: Truck,
        module: "COMPRAS" as const,
      },
      {
        href: "/compras",
        label: "Compras",
        icon: ShoppingCart,
        module: "COMPRAS" as const,
      },
    ],
  },
];

const planColors: Record<string, string> = {
  TRIAL: "bg-primary/15 text-primary border-primary/30",
  STARTER: "bg-muted text-muted-foreground border-border",
  PRO: "bg-accent/15 text-accent-foreground border-accent/30",
  MULTI:
    "bg-purple-500/15 text-purple-600 dark:text-purple-300 border-purple-500/30",
  FREE: "bg-muted text-muted-foreground border-border",
};

interface AppSidebarProps {
  isCollapsed: boolean;
  isMobileOpen: boolean;
  onToggleCollapse: () => void;
  onCloseMobile: () => void;
}

export function AppSidebar({
  isCollapsed,
  isMobileOpen,
  onToggleCollapse,
  onCloseMobile,
}: AppSidebarProps) {
  const pathname = usePathname();
  const { tenant, hasModule } = useTenant();

  return (
    <>
      {/* Desktop sidebar */}
      <aside
        className={cn(
          "hidden lg:flex flex-col h-screen bg-sidebar-background border-r border-sidebar-border shrink-0 transition-all duration-300",
          isCollapsed ? "w-16" : "w-64",
        )}
      >
        <SidebarContent
          pathname={pathname}
          tenant={tenant}
          hasModule={hasModule}
          isCollapsed={isCollapsed}
          onToggleCollapse={onToggleCollapse}
        />
      </aside>

      {/* Mobile sidebar overlay */}
      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-50 flex flex-col w-64 bg-sidebar-background border-r border-sidebar-border lg:hidden transition-transform duration-300",
          isMobileOpen ? "translate-x-0" : "-translate-x-full",
        )}
      >
        {/* Mobile close button */}
        <button
          onClick={onCloseMobile}
          className="absolute top-4 right-4 flex items-center justify-center w-7 h-7 rounded-lg text-sidebar-foreground/50 hover:text-sidebar-foreground hover:bg-sidebar-accent transition-colors"
          aria-label="Fechar menu"
        >
          <X className="w-4 h-4" />
        </button>

        <SidebarContent
          pathname={pathname}
          tenant={tenant}
          hasModule={hasModule}
          isCollapsed={false}
        />
      </aside>
    </>
  );
}

interface SidebarContentProps {
  pathname: string;
  tenant: ReturnType<typeof useTenant>["tenant"];
  hasModule: ReturnType<typeof useTenant>["hasModule"];
  isCollapsed: boolean;
  onToggleCollapse?: () => void;
}

function SidebarContent({
  pathname,
  tenant,
  hasModule,
  isCollapsed,
  onToggleCollapse,
}: SidebarContentProps) {
  return (
    <div className="flex flex-col h-full">
      {/* Logo + collapse toggle */}
      <div
        className={cn(
          "flex items-center h-14 border-b border-sidebar-border shrink-0",
          isCollapsed ? "justify-center px-2" : "justify-between px-4",
        )}
      >
        {!isCollapsed && (
          <div className="flex items-center gap-2.5">
            <div className="flex items-center justify-center w-8 h-8 rounded-lg bg-accent shadow-sm shadow-accent/30">
              <Zap className="w-4 h-4 text-white" />
            </div>
            <span className="text-sm font-bold text-sidebar-foreground tracking-tight">
              NoHub
            </span>
          </div>
        )}

        {isCollapsed && (
          <div className="flex items-center justify-center w-8 h-8 rounded-lg bg-accent shadow-sm shadow-accent/30">
            <Zap className="w-4 h-4 text-white" />
          </div>
        )}

        {onToggleCollapse && (
          <button
            onClick={onToggleCollapse}
            className={cn(
              "flex items-center justify-center w-7 h-7 rounded-lg text-sidebar-foreground/40 hover:text-sidebar-foreground hover:bg-sidebar-accent transition-colors",
              isCollapsed && "mt-0",
            )}
            aria-label={isCollapsed ? "Expandir sidebar" : "Colapsar sidebar"}
          >
            {isCollapsed ? (
              <PanelLeftOpen className="w-4 h-4" />
            ) : (
              <PanelLeftClose className="w-4 h-4" />
            )}
          </button>
        )}
      </div>

      {/* Nav */}
      <nav className="flex-1 px-2 py-2 overflow-y-auto">
        {navGroups.map((group, gi) => (
          <div
            key={group.label ?? "home"}
            className={gi === 0 ? "mb-2" : "mb-4"}
          >
            {!isCollapsed && group.label && (
              <p className="text-[10px] font-semibold text-sidebar-foreground/30 uppercase tracking-widest px-2 mb-1">
                {group.label}
              </p>
            )}
            {isCollapsed && gi > 0 && (
              <div className="h-px bg-sidebar-border mx-1 mb-2" />
            )}
            <ul className="space-y-0.5">
              {group.items.map((item) => {
                const isActive = pathname.startsWith(item.href);
                const isLocked =
                  "module" in item &&
                  item.module &&
                  !hasModule(item.module as any);

                return (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      title={isCollapsed ? item.label : undefined}
                      className={cn(
                        "flex items-center gap-2.5 rounded-lg text-sm transition-all group relative",
                        isCollapsed ? "justify-center p-2" : "px-3 py-2",
                        isActive
                          ? "bg-accent text-white font-semibold"
                          : "text-sidebar-foreground/60 hover:text-sidebar-foreground hover:bg-sidebar-accent font-medium",
                        isLocked &&
                          "opacity-40 cursor-not-allowed pointer-events-none",
                      )}
                    >
                      {/* Active indicator bar */}
                      {isActive && !isCollapsed && (
                        <span className="absolute left-0 top-1/2 -translate-y-1/2 w-0.5 h-5 rounded-r bg-accent" />
                      )}

                      <item.icon
                        className={cn(
                          "shrink-0 transition-colors",
                          isCollapsed ? "w-5 h-5" : "w-4 h-4",
                          isActive ? "text-white" : "",
                        )}
                      />

                      {!isCollapsed && (
                        <>
                          <span className="flex-1">{item.label}</span>
                          {isLocked ? (
                            <Lock className="w-3 h-3 text-sidebar-foreground/30" />
                          ) : isActive ? (
                            <ChevronRight className="w-3 h-3 text-white/60" />
                          ) : null}
                        </>
                      )}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>

      {/* Footer — plan badge */}
      <div className="border-t border-sidebar-border p-2 shrink-0">
        {tenant && !isCollapsed && (
          <div
            className={cn(
              "flex items-center gap-2 px-3 py-2 rounded-lg border text-xs font-semibold",
              planColors[tenant.plan] ?? planColors.FREE,
            )}
          >
            <Crown className="w-3 h-3 shrink-0" />
            <span className="truncate">
              {getPlanLabel(tenant.plan as Plan)}
            </span>
          </div>
        )}
        {tenant && isCollapsed && (
          <div className="flex justify-center">
            <span
              className={cn(
                "text-[10px] font-bold px-2 py-1 rounded-full border",
                planColors[tenant.plan] ?? planColors.FREE,
              )}
              title={getPlanLabel(tenant.plan as Plan)}
            >
              {getPlanLabel(tenant.plan as Plan).charAt(0)}
            </span>
          </div>
        )}
      </div>
    </div>
  );
}
