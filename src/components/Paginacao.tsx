"use client";

import { formatarNumero } from "@/lib/format";

type Props = {
  total: number;
  pagina: number;
  setPagina: (p: number) => void;
  porPagina: number;
  setPorPagina: (p: number) => void;
};

export default function Paginacao({ total, pagina, setPagina, porPagina, setPorPagina }: Props) {
  const totalPaginas = Math.max(1, Math.ceil(total / porPagina));
  const paginaAtual = Math.min(pagina, totalPaginas);
  const primeiro = total === 0 ? 0 : (paginaAtual - 1) * porPagina + 1;
  const ultimo = Math.min(total, paginaAtual * porPagina);

  return (
    <div className="paginacao">
      <span className="paginacao-info">
        Mostrando {formatarNumero(primeiro)} a {formatarNumero(ultimo)} de {formatarNumero(total)} registros
      </span>
      <div className="paginacao-controles">
        <label>
          Itens por página{" "}
          <select
            value={porPagina}
            onChange={(e) => {
              setPorPagina(Number(e.target.value));
              setPagina(1);
            }}
          >
            {[10, 25, 50, 100].map((n) => (
              <option key={n} value={n}>
                {n}
              </option>
            ))}
          </select>
        </label>
        <button
          className="botao secundario pequeno"
          onClick={() => setPagina(Math.max(1, paginaAtual - 1))}
          disabled={paginaAtual <= 1}
        >
          ← Anterior
        </button>
        <span className="paginacao-pagina">
          {paginaAtual} / {totalPaginas}
        </span>
        <button
          className="botao secundario pequeno"
          onClick={() => setPagina(Math.min(totalPaginas, paginaAtual + 1))}
          disabled={paginaAtual >= totalPaginas}
        >
          Próxima →
        </button>
      </div>
    </div>
  );
}
