import { NextResponse } from "next/server"
import type { NextRequest } from "next/server"

// IMPORTANTE: Não importar auth do Auth.js aqui!
// Importar Auth.js + Prisma estoura o limite de 1MB do Edge Runtime
// Usamos checagem direta do cookie de sessão

const PUBLIC_ROUTES = ["/", "/login", "/pricing", "/api/auth"]
const AUTH_ROUTES = ["/dashboard", "/mercados", "/produtos", "/estoque", "/financeiro", "/pedidos", "/fiscal", "/fornecedores", "/compras", "/settings"]

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl

  // Ignorar arquivos estáticos e rotas de API auth
  if (
    pathname.startsWith("/_next") ||
    pathname.startsWith("/api/auth") ||
    pathname.startsWith("/api/stripe/webhook") ||
    pathname.includes(".")
  ) {
    return NextResponse.next()
  }

  // Verificar cookie de sessão do Auth.js v5
  const sessionToken =
    request.cookies.get("authjs.session-token")?.value ||
    request.cookies.get("__Secure-authjs.session-token")?.value

  const isAuthenticated = !!sessionToken
  const isAuthRoute = AUTH_ROUTES.some((route) => pathname.startsWith(route))
  const isPublicRoute = PUBLIC_ROUTES.some((route) => pathname === route || pathname.startsWith(route))

  // Rota protegida sem sessão → redirect para login
  if (isAuthRoute && !isAuthenticated) {
    const loginUrl = new URL("/login", request.url)
    loginUrl.searchParams.set("callbackUrl", pathname)
    return NextResponse.redirect(loginUrl)
  }

  // Já autenticado tentando acessar login → redirect para dashboard
  if (pathname === "/login" && isAuthenticated) {
    return NextResponse.redirect(new URL("/dashboard", request.url))
  }

  return NextResponse.next()
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
}
