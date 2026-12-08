export const STATUS_PEDIDO = ["ABERTO", "FATURADO", "CANCELADO"] as const;
export const STATUS_ORCAMENTO = [
  "ENVIADO",
  "AGUARDANDO",
  "APROVADO",
  "CONVERTIDO",
  "PERDIDO",
] as const;

export const LABEL_PEDIDO: Record<string, string> = {
  ABERTO: "Aberto",
  FATURADO: "Faturado",
  CANCELADO: "Cancelado",
};

export const LABEL_ORCAMENTO: Record<string, string> = {
  ENVIADO: "Enviado",
  AGUARDANDO: "Aguardando retorno",
  APROVADO: "Aprovado",
  CONVERTIDO: "Convertido em pedido",
  PERDIDO: "Perdido",
};

export const MESES_PT = [
  "Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho",
  "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro",
];

export function mesAtual(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

export function nomeMes(mes: string): string {
  const [ano, m] = mes.split("-").map(Number);
  if (!ano || !m) return mes;
  return `${MESES_PT[m - 1]} / ${ano}`;
}

export function formatarMoeda(v: number): string {
  return v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

export function formatarNumero(v: number, casas = 0): string {
  return v.toLocaleString("pt-BR", {
    minimumFractionDigits: casas,
    maximumFractionDigits: casas,
  });
}

export function formatarPercentual(v: number, casas = 1): string {
  return `${formatarNumero(v, casas)}%`;
}

export function formatarData(iso?: string | null): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString("pt-BR");
}

export function paraInputDate(iso?: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(
    d.getDate()
  ).padStart(2, "0")}`;
}

export function diasUteisNoMes(mes: string): number {
  const [ano, m] = mes.split("-").map(Number);
  const ultimo = new Date(ano, m, 0).getDate();
  let total = 0;
  for (let dia = 1; dia <= ultimo; dia++) {
    const wd = new Date(ano, m - 1, dia).getDay();
    if (wd !== 0 && wd !== 6) total++;
  }
  return total;
}

export function diasUteisRestantes(mes: string, referencia = new Date()): number {
  const [ano, m] = mes.split("-").map(Number);
  const ultimo = new Date(ano, m, 0).getDate();
  const fim = referencia.getFullYear() === ano && referencia.getMonth() + 1 === m
    ? referencia.getDate()
    : ultimo;
  let total = 0;
  for (let dia = fim; dia <= ultimo; dia++) {
    const wd = new Date(ano, m - 1, dia).getDay();
    if (wd !== 0 && wd !== 6) total++;
  }
  return total;
}
