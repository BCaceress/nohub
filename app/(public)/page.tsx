import Link from "next/link"
import { Zap, Store, BarChart3, ShoppingCart, Receipt, DollarSign, Check, ArrowRight, Sparkles } from "lucide-react"

export default function LandingPage() {
  return (
    <div className="min-h-screen bg-[#080C14] text-white">

      {/* Nav */}
      <nav className="fixed top-0 left-0 right-0 z-50 border-b border-white/5 bg-[#080C14]/90 backdrop-blur-md px-6 py-4">
        <div className="max-w-6xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="flex items-center justify-center w-8 h-8 rounded-lg bg-accent shadow-md shadow-accent/30">
              <Zap className="w-4 h-4 text-white" />
            </div>
            <span className="text-base font-bold tracking-tight">NoHub</span>
          </div>
          <div className="flex items-center gap-6">
            <Link href="/pricing" className="text-sm text-slate-400 hover:text-white transition-colors">Preços</Link>
            <Link href="/login" className="text-sm text-slate-400 hover:text-white transition-colors">Entrar</Link>
            <Link href="/login" className="text-sm bg-primary text-white px-4 py-2 rounded-lg hover:bg-primary/90 transition-colors font-medium shadow-lg shadow-primary/20">
              Começar grátis
            </Link>
          </div>
        </div>
      </nav>

      {/* Hero */}
      <section className="relative pt-32 pb-28 px-6 overflow-hidden">
        {/* Background glows */}
        <div className="absolute top-1/3 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[800px] h-[400px] bg-primary/8 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute top-1/2 right-0 w-[400px] h-[400px] bg-accent/5 rounded-full blur-3xl pointer-events-none" />

        <div className="max-w-5xl mx-auto text-center relative">
          <div className="inline-flex items-center gap-2 bg-primary/10 border border-primary/20 text-primary text-xs font-medium px-4 py-2 rounded-full mb-8">
            <Sparkles className="w-3.5 h-3.5" />
            Inteligência artificial integrada na operação
          </div>

          <h1 className="text-6xl md:text-7xl font-extrabold leading-[1.05] mb-7 tracking-tight">
            O hub inteligente para{" "}
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-primary to-blue-400">
              mercados autônomos
            </span>
          </h1>

          <p className="text-xl text-slate-400 max-w-2xl mx-auto mb-10 leading-relaxed">
            Estoque, financeiro, NF-e, iFood e Mercado Livre centralizados em um só lugar —
            com IA que antecipa o que sua operação precisa.
          </p>

          <div className="flex items-center justify-center gap-4">
            <Link href="/login" className="group flex items-center gap-2 bg-primary text-white px-8 py-3.5 rounded-xl font-semibold hover:bg-primary/90 transition-all shadow-2xl shadow-primary/30 text-base">
              Começar trial gratuito
              <ArrowRight className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" />
            </Link>
            <Link href="/pricing" className="text-slate-400 px-8 py-3.5 rounded-xl font-medium hover:text-white transition-colors border border-white/10 hover:border-white/20">
              Ver preços
            </Link>
          </div>

          <p className="text-xs text-slate-600 mt-5 flex items-center justify-center gap-4">
            <span className="flex items-center gap-1.5"><Check className="w-3 h-3 text-success" />14 dias grátis</span>
            <span className="flex items-center gap-1.5"><Check className="w-3 h-3 text-success" />Sem cartão de crédito</span>
            <span className="flex items-center gap-1.5"><Check className="w-3 h-3 text-success" />Cancele quando quiser</span>
          </p>
        </div>
      </section>

      {/* Features */}
      <section className="max-w-6xl mx-auto px-6 py-20">
        <div className="text-center mb-14">
          <h2 className="text-4xl font-bold mb-4">Tudo que sua operação precisa</h2>
          <p className="text-slate-400 text-lg max-w-xl mx-auto">Módulos que se adaptam ao seu negócio. Comece com o básico e ative mais conforme cresce.</p>
        </div>

        <div className="grid md:grid-cols-3 gap-5">
          {[
            { icon: Store, title: "Mercados Autônomos", desc: "Controle de estoque por ponto de venda com alertas inteligentes baseados em histórico de vendas.", color: "bg-primary/10 text-primary" },
            { icon: DollarSign, title: "Financeiro Integrado", desc: "DRE, fluxo de caixa e conciliação automática por canal. Saiba exatamente quanto cada ponto rende.", color: "bg-success/10 text-success" },
            { icon: BarChart3, title: "IA para Reposição", desc: "Aprende com o histórico de vendas e sugere o momento ideal de repor cada produto automaticamente.", color: "bg-purple-500/10 text-purple-400" },
            { icon: ShoppingCart, title: "iFood e Mercado Livre", desc: "Pedidos, cardápio e anúncios sincronizados com seu estoque. Nunca mais venda o que não tem.", color: "bg-primary/10 text-primary" },
            { icon: Receipt, title: "NF-e e NFC-e", desc: "Emissão de notas fiscais integrada à operação via Focus NF-e. Sem sair do sistema.", color: "bg-warning/10 text-warning" },
            { icon: Store, title: "Multi-ponto", desc: "Gerencie 1 ou 50 mercados autônomos no mesmo painel. Relatórios por ponto ou consolidado.", color: "bg-accent/10 text-accent" },
          ].map(f => (
            <div key={f.title} className="group bg-[#0F172A] border border-slate-800 rounded-2xl p-6 hover:border-slate-700 transition-all hover:-translate-y-0.5">
              <div className={`inline-flex items-center justify-center w-11 h-11 rounded-xl mb-5 ${f.color}`}>
                <f.icon className="w-5 h-5" />
              </div>
              <h3 className="font-semibold text-white text-lg mb-2">{f.title}</h3>
              <p className="text-sm text-slate-400 leading-relaxed">{f.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Pricing */}
      <section className="max-w-5xl mx-auto px-6 py-20 border-t border-white/5">
        <div className="text-center mb-14">
          <h2 className="text-4xl font-bold mb-4">Planos simples e transparentes</h2>
          <p className="text-slate-400">Sem taxas escondidas. Cancele quando quiser.</p>
        </div>

        <div className="grid md:grid-cols-3 gap-6">
          {[
            { name: "Starter", price: "99", features: ["1 mercado", "500 produtos", "Dashboard + Estoque", "Financeiro básico"] },
            { name: "Pro", price: "199", features: ["5 mercados", "5.000 produtos", "iFood + Mercado Livre", "NF-e / NFC-e", "Módulo de compras"], highlight: true },
            { name: "Multi", price: "399", features: ["Mercados ilimitados", "Produtos ilimitados", "Todos os módulos", "Multi-ponto", "Suporte prioritário"] },
          ].map(p => (
            <div key={p.name} className={`relative rounded-2xl p-6 flex flex-col ${p.highlight ? "bg-primary border border-primary/50 shadow-2xl shadow-primary/20" : "bg-[#0F172A] border border-slate-800"}`}>
              {p.highlight && (
                <div className="absolute -top-3.5 left-1/2 -translate-x-1/2">
                  <span className="bg-white text-primary text-xs font-bold px-3 py-1 rounded-full">Mais popular</span>
                </div>
              )}
              <div className="mb-6">
                <h3 className={`font-bold text-xl mb-2 ${p.highlight ? "text-white" : "text-white"}`}>{p.name}</h3>
                <div className="flex items-baseline gap-1">
                  <span className={`text-sm ${p.highlight ? "text-blue-200" : "text-slate-400"}`}>R$</span>
                  <span className="text-4xl font-extrabold text-white">{p.price}</span>
                  <span className={`text-sm ${p.highlight ? "text-blue-200" : "text-slate-400"}`}>/mês</span>
                </div>
              </div>
              <ul className="space-y-2.5 flex-1 mb-6">
                {p.features.map(f => (
                  <li key={f} className={`flex items-center gap-2.5 text-sm ${p.highlight ? "text-blue-100" : "text-slate-400"}`}>
                    <Check className={`w-4 h-4 shrink-0 ${p.highlight ? "text-white" : "text-success"}`} />{f}
                  </li>
                ))}
              </ul>
              <Link href="/login" className={`block text-center py-3 rounded-xl font-semibold text-sm transition-all ${p.highlight ? "bg-white text-primary hover:bg-blue-50" : "bg-slate-800 text-white hover:bg-slate-700 border border-slate-700"}`}>
                Começar trial gratuito
              </Link>
            </div>
          ))}
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-white/5 px-6 py-8">
        <div className="max-w-6xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="flex items-center justify-center w-6 h-6 rounded bg-primary"><Zap className="w-3 h-3 text-white" /></div>
            <span className="text-sm font-semibold">NoHub</span>
          </div>
          <p className="text-xs text-slate-600">© {new Date().getFullYear()} NoHub. Todos os direitos reservados.</p>
        </div>
      </footer>
    </div>
  )
}
