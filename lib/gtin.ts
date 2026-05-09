// Validação de checksum GTIN/EAN — suporta EAN-8, EAN-13 e GTIN-14.
// Algoritmo padrão GS1: dígito verificador = (10 - (soma ponderada % 10)) % 10.

const COMPRIMENTOS_VALIDOS = new Set([8, 12, 13, 14]);

export function validarGTIN(codigo: string | null | undefined): boolean {
  if (!codigo) return true; // opcional — vazio passa
  const limpo = codigo.replace(/\D/g, "");
  if (!COMPRIMENTOS_VALIDOS.has(limpo.length)) return false;

  const digitos = limpo.split("").map(Number);
  const verificador = digitos.pop()!;

  let soma = 0;
  for (let i = digitos.length - 1, peso = 3; i >= 0; i--, peso = peso === 3 ? 1 : 3) {
    soma += digitos[i] * peso;
  }
  const calculado = (10 - (soma % 10)) % 10;
  return calculado === verificador;
}

export function normalizarGTIN(codigo: string | null | undefined): string {
  if (!codigo) return "";
  return codigo.replace(/\D/g, "");
}
