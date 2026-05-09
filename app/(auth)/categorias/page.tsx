"use client";

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useState, useRef, useEffect } from "react";
import {
  Tag,
  Plus,
  Pencil,
  Trash2,
  X,
  ChevronDown,
  ChevronRight,
  FolderOpen,
  ShoppingCart,
  Coffee,
  Beer,
  Pizza,
  Apple,
  Beef,
  Fish,
  Carrot,
  Cake,
  Sandwich,
  Candy,
  IceCream,
  Milk,
  Wine,
  Droplets,
  Zap,
  Leaf,
  Flame,
  Star,
  Package,
  Box,
  Archive,
  ShoppingBag,
  Truck,
  Store,
  Sparkles,
  Heart,
  Sun,
  Moon,
  Snowflake,
  Shirt,
  Bath,
  Pill,
  Scissors,
  Wrench,
  Dumbbell,
  Baby,
  PawPrint,
  Flower2,
  Trees,
  Wheat,
  Croissant,
  Cookie,
  Soup,
  Salad,
  EggFried,
  Drumstick,
  Ham,
  Banana,
  Cherry,
  Grape,
  Citrus,
  Nut,
  Donut,
  CupSoda,
  GlassWater,
  Martini,
  Utensils,
  UtensilsCrossed,
  ChefHat,
  Refrigerator,
  Microwave,
  CookingPot,
  Popcorn,
  Lollipop,
  Dessert,
  Vegan,
  Croissant as Bread,
} from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge, Input, Label, Skeleton } from "@/components/ui/index";
import { Dialog } from "@/components/ui/forms";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

interface Subcategoria {
  id: string;
  nome: string;
  cor: string | null;
  icone: string | null;
  ativo: boolean;
  parentId: string | null;
}

interface Categoria extends Subcategoria {
  subcategorias: Subcategoria[];
}

const ICONES: { nome: string; label: string; componente: React.ElementType }[] =
  [
    // Mercado & Loja
    { nome: "ShoppingCart", label: "Carrinho", componente: ShoppingCart },
    { nome: "ShoppingBag", label: "Sacola", componente: ShoppingBag },
    { nome: "Store", label: "Loja", componente: Store },
    { nome: "Package", label: "Pacote", componente: Package },
    { nome: "Box", label: "Caixa", componente: Box },
    { nome: "Archive", label: "Arquivo", componente: Archive },
    { nome: "Truck", label: "Entrega", componente: Truck },
    { nome: "Tag", label: "Etiqueta", componente: Tag },
    // Bebidas
    { nome: "Coffee", label: "Café", componente: Coffee },
    { nome: "Beer", label: "Cerveja", componente: Beer },
    { nome: "Wine", label: "Vinho", componente: Wine },
    { nome: "Martini", label: "Drinks", componente: Martini },
    { nome: "Milk", label: "Leite", componente: Milk },
    { nome: "CupSoda", label: "Refrigerante", componente: CupSoda },
    { nome: "GlassWater", label: "Água", componente: GlassWater },
    { nome: "Droplets", label: "Sucos", componente: Droplets },
    // Comida — pratos
    { nome: "Pizza", label: "Pizza", componente: Pizza },
    { nome: "Sandwich", label: "Lanche", componente: Sandwich },
    { nome: "Soup", label: "Sopa", componente: Soup },
    { nome: "Salad", label: "Salada", componente: Salad },
    { nome: "EggFried", label: "Ovos", componente: EggFried },
    { nome: "Utensils", label: "Refeições", componente: Utensils },
    { nome: "UtensilsCrossed", label: "Restaurante", componente: UtensilsCrossed },
    { nome: "ChefHat", label: "Culinária", componente: ChefHat },
    { nome: "CookingPot", label: "Panela", componente: CookingPot },
    // Carnes & Proteínas
    { nome: "Beef", label: "Carne bovina", componente: Beef },
    { nome: "Drumstick", label: "Frango", componente: Drumstick },
    { nome: "Ham", label: "Frios", componente: Ham },
    { nome: "Fish", label: "Peixe", componente: Fish },
    // Frutas & Vegetais
    { nome: "Apple", label: "Maçã", componente: Apple },
    { nome: "Banana", label: "Banana", componente: Banana },
    { nome: "Cherry", label: "Cereja", componente: Cherry },
    { nome: "Grape", label: "Uva", componente: Grape },
    { nome: "Citrus", label: "Cítricas", componente: Citrus },
    { nome: "Carrot", label: "Vegetal", componente: Carrot },
    { nome: "Vegan", label: "Vegano", componente: Vegan },
    { nome: "Leaf", label: "Natural", componente: Leaf },
    { nome: "Nut", label: "Castanhas", componente: Nut },
    // Padaria & Doces
    { nome: "Croissant", label: "Padaria", componente: Croissant },
    { nome: "Cookie", label: "Biscoito", componente: Cookie },
    { nome: "Cake", label: "Bolo", componente: Cake },
    { nome: "Donut", label: "Rosquinha", componente: Donut },
    { nome: "Candy", label: "Balas", componente: Candy },
    { nome: "Lollipop", label: "Pirulito", componente: Lollipop },
    { nome: "IceCream", label: "Sorvete", componente: IceCream },
    { nome: "Dessert", label: "Sobremesa", componente: Dessert },
    { nome: "Popcorn", label: "Pipoca", componente: Popcorn },
    // Mercearia
    { nome: "Wheat", label: "Grãos", componente: Wheat },
    { nome: "Flame", label: "Salgados", componente: Flame },
    { nome: "Refrigerator", label: "Geladeira", componente: Refrigerator },
    { nome: "Microwave", label: "Congelados", componente: Microwave },
    { nome: "Snowflake", label: "Frios", componente: Snowflake },
    // Outros
    { nome: "Zap", label: "Energia", componente: Zap },
    { nome: "Sparkles", label: "Limpeza", componente: Sparkles },
    { nome: "Bath", label: "Higiene", componente: Bath },
    { nome: "Pill", label: "Saúde", componente: Pill },
    { nome: "Scissors", label: "Beleza", componente: Scissors },
    { nome: "Shirt", label: "Vestuário", componente: Shirt },
    { nome: "Wrench", label: "Utilidades", componente: Wrench },
    { nome: "Dumbbell", label: "Esporte", componente: Dumbbell },
    { nome: "Baby", label: "Bebê", componente: Baby },
    { nome: "PawPrint", label: "Pet", componente: PawPrint },
    { nome: "Flower2", label: "Flores", componente: Flower2 },
    { nome: "Trees", label: "Jardim", componente: Trees },
    { nome: "Heart", label: "Favoritos", componente: Heart },
    { nome: "Star", label: "Destaque", componente: Star },
    { nome: "Sun", label: "Verão", componente: Sun },
    { nome: "Moon", label: "Noturno", componente: Moon },
  ];

const CORES_PRESET = [
  "#6366f1",
  "#8b5cf6",
  "#ec4899",
  "#ef4444",
  "#f97316",
  "#eab308",
  "#22c55e",
  "#14b8a6",
  "#3b82f6",
  "#64748b",
];

const formVazio = {
  nome: "",
  cor: "#6366f1",
  icone: "ShoppingCart",
  ativo: true,
  parentId: null as string | null,
};

function IconeCategoria({
  nome,
  cor,
  size = 16,
}: {
  nome: string | null;
  cor: string | null;
  size?: number;
}) {
  const found = ICONES.find((i) => i.nome === nome);
  const Comp = found?.componente ?? Tag;
  return <Comp size={size} style={{ color: cor ?? "#6366f1" }} />;
}

export default function CategoriasPage() {
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [editando, setEditando] = useState<Categoria | Subcategoria | null>(
    null,
  );
  const [confirmDelete, setConfirmDelete] = useState<
    Categoria | Subcategoria | null
  >(null);
  const [form, setForm] = useState(formVazio);
  const [expandidas, setExpandidas] = useState<Set<string>>(new Set());
  const [salvarEContinuar, setSalvarEContinuar] = useState(false);
  const nomeInputRef = useRef<HTMLInputElement>(null);
  const [focusTrigger, setFocusTrigger] = useState(0);

  // Foca o input de nome ao abrir o modal e após salvar e continuar
  useEffect(() => {
    if (open && focusTrigger >= 0) {
      const timer = setTimeout(() => {
        nomeInputRef.current?.focus();
      }, 60);
      return () => clearTimeout(timer);
    }
  }, [open, focusTrigger]);

  const { data, isLoading } = useQuery<{ data: Categoria[] }>({
    queryKey: ["categorias"],
    queryFn: () => fetch("/api/categorias").then((r) => r.json()),
  });

  const criar = useMutation({
    mutationFn: (body: typeof formVazio) =>
      fetch("/api/categorias", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      }).then((r) => r.json()),
    onSuccess: (res) => {
      if (res.error) {
        toast.error(res.error);
        return;
      }
      toast.success(form.parentId ? "Subcategoria criada!" : "Categoria criada!");
      qc.invalidateQueries({ queryKey: ["categorias"] });
      if (form.parentId) setExpandidas((p) => new Set([...p, form.parentId!]));
      
      // Se é salvar e continuar, limpa o form mas mantém o modal aberto
      if (salvarEContinuar) {
        setForm({
          nome: "",
          cor: form.cor,
          icone: form.icone,
          ativo: true,
          parentId: form.parentId,
        });
        setSalvarEContinuar(false);
        setFocusTrigger((n) => n + 1);
      } else {
        fecharDialog();
      }
    },
  });

  const atualizar = useMutation({
    mutationFn: ({
      id,
      body,
    }: {
      id: string;
      body: Partial<typeof formVazio>;
    }) =>
      fetch(`/api/categorias?id=${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      }).then((r) => r.json()),
    onSuccess: (res) => {
      if (res.error) {
        toast.error(res.error);
        return;
      }
      toast.success("Categoria atualizada!");
      qc.invalidateQueries({ queryKey: ["categorias"] });
      fecharDialog();
    },
  });

  const excluir = useMutation({
    mutationFn: (id: string) =>
      fetch(`/api/categorias?id=${id}`, { method: "DELETE" }).then((r) =>
        r.json(),
      ),
    onSuccess: (res) => {
      if (res.error) {
        toast.error(res.error);
        return;
      }
      toast.success("Categoria excluída!");
      qc.invalidateQueries({ queryKey: ["categorias"] });
      setConfirmDelete(null);
    },
  });

  function abrirCriarPrincipal() {
    setEditando(null);
    setForm({ ...formVazio });
    setOpen(true);
    setFocusTrigger((n) => n + 1);
  }

  function abrirCriarSub(pai: Categoria) {
    setEditando(null);
    setForm({
      ...formVazio,
      parentId: pai.id,
      cor: pai.cor ?? "#6366f1",
      icone: pai.icone ?? "ShoppingCart",
    });
    setOpen(true);
    setFocusTrigger((n) => n + 1);
  }

  function abrirEditar(cat: Categoria | Subcategoria) {
    setEditando(cat);
    setForm({
      nome: cat.nome,
      cor: cat.cor ?? "#6366f1",
      icone: cat.icone ?? "ShoppingCart",
      ativo: cat.ativo,
      parentId: cat.parentId ?? null,
    });
    setOpen(true);
    setFocusTrigger((n) => n + 1);
  }

  function fecharDialog() {
    setOpen(false);
    setEditando(null);
    setForm(formVazio);
    setSalvarEContinuar(false);
  }

  function salvar() {
    const isSub = !!form.parentId;
    const payload = isSub
      ? { ...form, cor: undefined, icone: undefined }
      : form;
    if (editando) {
      atualizar.mutate({ id: editando.id, body: payload });
    } else {
      criar.mutate(payload as typeof form);
    }
  }

  function toggleExpand(id: string) {
    setExpandidas((p) => {
      const next = new Set(p);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  }

  const categorias = data?.data ?? [];
  const isPending = criar.isPending || atualizar.isPending;

  const paiSelecionado = form.parentId
    ? categorias.find((c) => c.id === form.parentId)
    : null;

  const isSubcategoria = !!form.parentId;
  const isEdicao = !!editando;
  // Mostrar toggle "ativo" apenas em edição
  const mostrarStatus = isEdicao;
  // Mostrar preview apenas em edição (na criação a UI já é limpa o suficiente)
  const mostrarPreview = isEdicao;

  return (
    <div className="p-8 max-w-[1600px] mx-auto space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Categorias</h1>
          <p className="text-sm text-muted-foreground mt-0.5">
            Organize seus produtos por categoria e subcategoria
          </p>
        </div>
        <Button
          onClick={abrirCriarPrincipal}
          className="gap-2 shadow-lg shadow-primary/20"
        >
          <Plus className="w-4 h-4" /> Nova Categoria
        </Button>
      </div>

      <Card>
        <CardContent className="p-0">
          {isLoading ? (
            <div className="p-6 space-y-3">
              {[1, 2, 3].map((i) => (
                <Skeleton key={i} className="h-16 rounded-xl" />
              ))}
            </div>
          ) : categorias.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-20 gap-3">
              <div className="w-14 h-14 rounded-2xl bg-muted/50 flex items-center justify-center">
                <FolderOpen className="w-7 h-7 text-muted-foreground/60" />
              </div>
              <div className="text-center space-y-1">
                <p className="text-sm font-medium text-foreground">
                  Nenhuma categoria cadastrada
                </p>
                <p className="text-xs text-muted-foreground">
                  Comece criando sua primeira categoria
                </p>
              </div>
              <Button
                size="sm"
                onClick={abrirCriarPrincipal}
                className="gap-1.5 mt-2"
              >
                <Plus className="w-3.5 h-3.5" /> Adicionar categoria
              </Button>
            </div>
          ) : (
            <div className="p-2 space-y-1">
              {categorias.map((cat) => {
                const isExpanded = expandidas.has(cat.id);
                const temSubs = cat.subcategorias.length > 0;
                const corCat = cat.cor ?? "#6366f1";

                return (
                  <div
                    key={cat.id}
                    className="rounded-xl overflow-hidden border border-transparent hover:border-border/60 transition-colors"
                  >
                    {/* Linha da categoria pai */}
                    <div
                      onClick={() => temSubs && toggleExpand(cat.id)}
                      className={cn(
                        "flex items-center gap-3 px-3 py-3 group transition-colors",
                        temSubs && "cursor-pointer",
                        isExpanded ? "bg-muted/40" : "hover:bg-muted/30",
                      )}
                    >
                      <div
                        className={cn(
                          "w-6 h-6 flex items-center justify-center rounded-md transition-all shrink-0",
                          temSubs
                            ? "text-muted-foreground hover:text-foreground"
                            : "opacity-0",
                        )}
                      >
                        {isExpanded ? (
                          <ChevronDown className="w-4 h-4" />
                        ) : (
                          <ChevronRight className="w-4 h-4" />
                        )}
                      </div>

                      <div
                        className="flex items-center justify-center w-10 h-10 rounded-xl shrink-0 transition-transform group-hover:scale-105"
                        style={{ backgroundColor: corCat + "1f" }}
                      >
                        <IconeCategoria
                          nome={cat.icone}
                          cor={cat.cor}
                          size={20}
                        />
                      </div>

                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-semibold text-foreground truncate">
                            {cat.nome}
                          </span>
                          {!cat.ativo && (
                            <Badge
                              variant="secondary"
                              className="text-[10px] py-0 h-4"
                            >
                              Inativa
                            </Badge>
                          )}
                        </div>
                        {temSubs && (
                          <span className="text-xs text-muted-foreground">
                            {cat.subcategorias.length} subcategoria
                            {cat.subcategorias.length !== 1 ? "s" : ""}
                          </span>
                        )}
                      </div>

                      <div
                        className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <Button
                          variant="ghost"
                          size="sm"
                          className="h-8 gap-1.5 px-2.5 text-xs text-muted-foreground hover:text-foreground"
                          onClick={() => abrirCriarSub(cat)}
                        >
                          <Plus className="w-3.5 h-3.5" /> Sub
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          className="h-8 w-8 p-0 text-muted-foreground hover:text-foreground"
                          onClick={() => abrirEditar(cat)}
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          className="h-8 w-8 p-0 text-muted-foreground hover:text-destructive"
                          onClick={() => setConfirmDelete(cat)}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </Button>
                      </div>
                    </div>

                    {/* Subcategorias */}
                    {isExpanded && (
                      <div
                        className="relative pl-[2.4rem] pr-2 pb-2 bg-muted/20"
                        style={{
                          // Linha vertical conectora
                          backgroundImage: `linear-gradient(to right, transparent calc(2.05rem - 1px), ${corCat}40 calc(2.05rem - 1px), ${corCat}40 2.05rem, transparent 2.05rem)`,
                        }}
                      >
                        <div className="space-y-0.5 pt-1">
                          {cat.subcategorias.map((sub) => (
                            <div
                              key={sub.id}
                              className="relative flex items-center gap-2.5 pl-5 pr-2 py-2 rounded-lg group hover:bg-background transition-colors"
                            >
                              {/* Conector horizontal */}
                              <span
                                className="absolute left-0 top-1/2 w-4 h-px"
                                style={{ backgroundColor: corCat + "60" }}
                              />
                              {/* Bullet */}
                              <span
                                className="w-2 h-2 rounded-full shrink-0 ring-2 ring-background"
                                style={{ backgroundColor: corCat }}
                              />

                              <div className="flex-1 min-w-0">
                                <div className="flex items-center gap-2">
                                  <span className="text-sm text-foreground truncate">
                                    {sub.nome}
                                  </span>
                                  {!sub.ativo && (
                                    <Badge
                                      variant="secondary"
                                      className="text-[10px] py-0 h-4"
                                    >
                                      Inativa
                                    </Badge>
                                  )}
                                </div>
                              </div>

                              <div className="flex items-center gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity">
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  className="h-7 w-7 p-0 text-muted-foreground hover:text-foreground"
                                  onClick={() => abrirEditar(sub)}
                                >
                                  <Pencil className="w-3 h-3" />
                                </Button>
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  className="h-7 w-7 p-0 text-muted-foreground hover:text-destructive"
                                  onClick={() => setConfirmDelete(sub)}
                                >
                                  <Trash2 className="w-3 h-3" />
                                </Button>
                              </div>
                            </div>
                          ))}

                          <button
                            onClick={() => abrirCriarSub(cat)}
                            className="relative w-full flex items-center gap-2 pl-5 pr-2 py-2 rounded-lg text-xs text-muted-foreground hover:text-foreground hover:bg-background transition-colors"
                          >
                            <span
                              className="absolute left-0 top-1/2 w-4 h-px"
                              style={{ backgroundColor: corCat + "60" }}
                            />
                            <span
                              className="w-2 h-2 rounded-full shrink-0 ring-2 ring-background border border-dashed"
                              style={{ borderColor: corCat }}
                            />
                            <Plus className="w-3 h-3" />
                            Adicionar subcategoria
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Dialog Criar / Editar */}
      <Dialog
        open={open}
        onClose={fecharDialog}
        title={
          isEdicao
            ? isSubcategoria
              ? "Editar subcategoria"
              : "Editar categoria"
            : isSubcategoria
              ? "Nova subcategoria"
              : "Nova categoria"
        }
        className="max-w-lg"
      >
        <div className="space-y-5 max-h-[80vh] overflow-y-auto pr-1">
          {/* Header contextual para subcategoria — apenas em edição */}
          {isSubcategoria && isEdicao && paiSelecionado && (
            <div className="flex items-center gap-2.5 px-3 py-2.5 rounded-xl bg-muted/40 border border-border/60">
              <div
                className="flex items-center justify-center w-7 h-7 rounded-lg shrink-0"
                style={{
                  backgroundColor: (paiSelecionado.cor ?? "#6366f1") + "1f",
                }}
              >
                <IconeCategoria
                  nome={paiSelecionado.icone}
                  cor={paiSelecionado.cor}
                  size={14}
                />
              </div>
              <div className="text-xs">
                <span className="text-muted-foreground">Pertence a </span>
                <span className="font-semibold text-foreground">
                  {paiSelecionado.nome}
                </span>
              </div>
            </div>
          )}

          {/* Preview — apenas em edição */}
          {mostrarPreview && (
            <div className="flex items-center gap-3 p-4 rounded-xl border border-border bg-gradient-to-br from-muted/30 to-muted/10">
              <div
                className="flex items-center justify-center w-12 h-12 rounded-xl shrink-0 transition-all"
                style={{
                  backgroundColor:
                    (isSubcategoria ? paiSelecionado?.cor : form.cor) + "1f",
                }}
              >
                <IconeCategoria
                  nome={
                    isSubcategoria
                      ? (paiSelecionado?.icone ?? null)
                      : form.icone
                  }
                  cor={
                    isSubcategoria ? (paiSelecionado?.cor ?? null) : form.cor
                  }
                  size={22}
                />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold text-foreground truncate">
                  {form.nome || "Nome da categoria"}
                </p>
                <p className="text-xs text-muted-foreground mt-0.5">
                  Pré-visualização
                </p>
              </div>
            </div>
          )}

          {/* Nome */}
          <div className="space-y-1.5">
            <Label>Nome</Label>
            <Input
              ref={nomeInputRef}
              value={form.nome}
              onChange={(e) => setForm((p) => ({ ...p, nome: e.target.value }))}
              placeholder={
                isSubcategoria
                  ? "Ex: Cerveja, Refrigerante..."
                  : "Ex: Bebidas, Snacks..."
              }
            />
          </div>

          {/* Ícones — apenas para categorias principais */}
          {!isSubcategoria && (
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label>Ícone</Label>
                <span className="text-xs text-muted-foreground">
                  {ICONES.find((i) => i.nome === form.icone)?.label}
                </span>
              </div>
              <div className="grid grid-cols-9 gap-1 p-2 rounded-xl border border-border bg-muted/20 max-h-56 overflow-y-auto">
                {ICONES.map(({ nome, label, componente: Comp }) => {
                  const ativo = form.icone === nome;
                  return (
                    <button
                      key={nome}
                      type="button"
                      title={label}
                      onClick={() => setForm((p) => ({ ...p, icone: nome }))}
                      className={cn(
                        "flex items-center justify-center w-full aspect-square rounded-lg transition-all focus:outline-none",
                        ativo
                          ? "ring-2 ring-offset-1 ring-offset-background scale-105"
                          : "hover:bg-muted hover:scale-105",
                      )}
                      style={
                        ativo
                          ? {
                              backgroundColor: form.cor + "22",
                              boxShadow: `0 0 0 2px ${form.cor}`,
                            }
                          : {}
                      }
                    >
                      <Comp
                        size={17}
                        style={{ color: ativo ? form.cor : undefined }}
                        className={ativo ? "" : "text-muted-foreground"}
                      />
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Cores — apenas para categorias principais */}
          {!isSubcategoria && (
            <div className="space-y-2">
              <Label>Cor</Label>
              <div className="flex flex-wrap gap-2 items-center p-2 rounded-xl border border-border bg-muted/20">
                {CORES_PRESET.map((cor) => {
                  const ativo = form.cor === cor;
                  return (
                    <button
                      key={cor}
                      type="button"
                      onClick={() => setForm((p) => ({ ...p, cor }))}
                      className="w-8 h-8 rounded-full transition-all focus:outline-none hover:scale-110"
                      style={{
                        backgroundColor: cor,
                        boxShadow: ativo
                          ? `0 0 0 2px var(--background), 0 0 0 4px ${cor}`
                          : undefined,
                      }}
                    />
                  );
                })}
                {/* Botão de cor personalizada — colorido com a cor atual quando não é preset */}
                {(() => {
                  const isCustom = !CORES_PRESET.includes(form.cor);
                  return (
                    <label
                      className="relative cursor-pointer"
                      title="Cor personalizada"
                    >
                      <input
                        type="color"
                        value={form.cor}
                        onChange={(e) =>
                          setForm((p) => ({ ...p, cor: e.target.value }))
                        }
                        className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                        style={{ padding: 0 }}
                      />
                      <div
                        className="w-8 h-8 rounded-full transition-all hover:scale-110 flex items-center justify-center overflow-hidden"
                        style={{
                          backgroundColor: isCustom ? form.cor : "transparent",
                          border: isCustom ? "none" : "2px dashed var(--border)",
                          boxShadow: isCustom
                            ? `0 0 0 2px var(--background), 0 0 0 4px ${form.cor}`
                            : undefined,
                        }}
                      >
                        {!isCustom && (
                          <svg
                            width="14"
                            height="14"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="2"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            className="text-muted-foreground"
                          >
                            {/* pipette icon inline */}
                            <path d="m2 22 1-1h3l9-9" />
                            <path d="M3 21v-3l9-9" />
                            <path d="m15 6 3.4-3.4a2.1 2.1 0 1 1 3 3L18 9l.4.4a2.1 2.1 0 1 1-3 3l-3.8-3.8Z" />
                          </svg>
                        )}
                      </div>
                    </label>
                  );
                })()}
              </div>
            </div>
          )}

          {/* Status — apenas em edição */}
          {mostrarStatus && (
            <div className="flex items-center justify-between p-3 rounded-xl border border-border bg-muted/20">
              <div>
                <Label className="cursor-pointer">Status</Label>
                <p className="text-xs text-muted-foreground mt-0.5">
                  {form.ativo
                    ? "Categoria visível e disponível"
                    : "Categoria oculta no sistema"}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setForm((p) => ({ ...p, ativo: !p.ativo }))}
                className={cn(
                  "relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors focus:outline-none",
                  form.ativo ? "bg-primary" : "bg-muted",
                )}
              >
                <span
                  className={cn(
                    "pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-lg transition-transform",
                    form.ativo ? "translate-x-5" : "translate-x-0",
                  )}
                />
              </button>
            </div>
          )}

          <div className="flex gap-3 pt-2 border-t border-border/60">
            <Button variant="outline" className="flex-1" onClick={fecharDialog}>
              Cancelar
            </Button>
            {/* Salvar e continuar — apenas para criar subcategorias */}
            {isSubcategoria && !isEdicao && (
              <Button
                variant="outline"
                className="flex-1"
                disabled={!form.nome || isPending}
                onClick={() => {
                  setSalvarEContinuar(true);
                  salvar();
                }}
              >
                {isPending ? "Salvando..." : "Salvar e continuar"}
              </Button>
            )}
            <Button
              className="flex-1"
              disabled={!form.nome || isPending}
              onClick={() => {
                setSalvarEContinuar(false);
                salvar();
              }}
            >
              {isPending
                ? "Salvando..."
                : isEdicao
                  ? "Salvar alterações"
                  : "Criar"}
            </Button>
          </div>
        </div>
      </Dialog>

      {/* Dialog Confirmar Exclusão */}
      <Dialog
        open={!!confirmDelete}
        onClose={() => setConfirmDelete(null)}
        title="Excluir categoria"
      >
        <div className="space-y-4">
          <p className="text-sm text-muted-foreground">
            Tem certeza que deseja excluir{" "}
            <span className="font-semibold text-foreground">
              {confirmDelete?.nome}
            </span>
            ?{" "}
            {!(confirmDelete as Categoria)?.subcategorias?.length ? (
              "Os produtos vinculados a ela não serão afetados."
            ) : (
              <span className="text-destructive font-medium">
                Exclua primeiro as subcategorias desta categoria.
              </span>
            )}
          </p>
          <div className="flex gap-3">
            <Button
              variant="outline"
              className="flex-1"
              onClick={() => setConfirmDelete(null)}
            >
              <X className="w-4 h-4 mr-1.5" /> Cancelar
            </Button>
            <Button
              variant="destructive"
              className="flex-1"
              disabled={
                excluir.isPending ||
                !!(confirmDelete as Categoria)?.subcategorias?.length
              }
              onClick={() => confirmDelete && excluir.mutate(confirmDelete.id)}
            >
              <Trash2 className="w-4 h-4 mr-1.5" />
              {excluir.isPending ? "Excluindo..." : "Excluir"}
            </Button>
          </div>
        </div>
      </Dialog>
    </div>
  );
}