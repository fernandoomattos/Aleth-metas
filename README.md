# Aleth Metas — Controle Comercial Sanpack (Desktop)

Aplicativo de mesa para acompanhar pedidos, faturamentos, caixas vendidas, valores, orçamentos, meta mensal e comissão. Roda **sozinho no seu computador**, em janela própria (não abre site nenhum), com banco de dados local em arquivo — pronto para migrar depois para um servidor de banco de dados em rede.

Identidade visual: logo **Aleth** aplicada no menu lateral, favicon e ícone da janela do aplicativo.

Desenvolvido por **Mattos Tech** — *Tecnologia que resolve* (crédito no rodapé do menu lateral).

## Como usar no dia a dia

1. Abra a pasta do sistema.
2. Dê dois cliques em **`iniciar-windows.bat`** (Windows) ou execute `./iniciar-linux-mac.sh` (Linux/Mac).
3. A janela do **Sanpack Comercial** abre como um programa comum. Na primeira vez ele instala as dependências e prepara o banco automaticamente.

Na primeira execução o Electron será baixado automaticamente (parte da instalação normal). O banco de dados fica em `prisma/dev.db` — copie esse arquivo para fazer backup.

## Funcionalidades

- **Dashboard**: meta de caixas, caixas vendidas, quanto falta, % atingido, valor das vendas, pedidos realizados/faturados/pendentes, valor faturado e pendente, comissão estimada e projetada (100% da meta), gráficos por dia e por mês, caixas/dia útil restante.
- **Pedidos**: cadastro completo, filtros por cliente/período/status, totais automáticos no rodapé.
- **Faturamentos**: somente pedidos efetivamente faturados — não duplica com as vendas confirmadas.
- **Metas & Comissões**: meta mensal editável, faixas de comissão editáveis (padrão: ≥100% → 0,85%, ≥80% → 0,65%, ≥50% → 0,50%, abaixo → 0%), simulação de 50/80/100%.
- **Orçamentos**: propostas com status (enviado, aguardando, aprovado, convertido, perdido), totais e taxa de conversão.
- **Importação**: relatório diário da Sanpack em **PDF**, com tela de conferência e bloqueio automático de pedidos duplicados.
- **Histórico & Relatórios**: resumo mês a mês, relatório mensal e exportação para Excel.

## Importação do relatório diário da Sanpack (PDF)

O leitor foi calibrado com o relatório oficial em PDF (colunas Pedido, Emissão, Entrega, Peso, Quantidade, Atendido, Valor, Situação, Cliente, Nota, Proposta). Em cada linha ele extrai:

- **Nº do pedido**, **cliente** (sem o código, que vai para observações), **proposta**;
- **Quantidade de caixas** (coluna Quantidade) e **valor em R$**;
- **Situação**: Aberto → entra como "Aberto"; Faturado → "Faturado"; Cancelado → "Cancelado";
- Observações com **entrega, peso (kg), nota e código do cliente**.

O relatório de exemplo (3 pedidos, 161 caixas, R$ 11.784,50) foi lido com total de 100% de precisão, e o reenvio do mesmo arquivo marca tudo como duplicado. A importação é exclusivamente em PDF; a exportação dos relatórios continua em Excel.

Fluxo: aba **Importar relatórios** → escolher o PDF → conferir a prévia → **Confirmar importação**. Pedidos importados contam automaticamente no painel do mês da data de emissão.

## Regra de comissão

Meta em **caixas**; comissão sobre o **valor das vendas** confirmadas (não canceladas), pela faixa de atingimento. Faixas editáveis em **Metas & Comissões**.

## Comandos (modo avançado)

```bash
npm install        # instala dependências
npm run build      # prepara o sistema
npm run desktop    # abre o aplicativo
npm run dev        # modo desenvolvedor (recarrega a cada alteração)
```

## Futuro: banco de dados em rede (servidor físico)

Hoje o sistema usa SQLite em arquivo local (`prisma/dev.db`), ideal para uso em um computador. Para trabalhar em rede com um servidor de banco de dados:

1. Instale PostgreSQL ou MySQL no servidor;
2. Troque o `datasource` em `prisma/schema.prisma`:
   ```prisma
   datasource db {
     provider = "postgresql"   // ou "mysql"
     url      = env("DATABASE_URL")
   }
   ```
3. Aponte `DATABASE_URL` no `.env` para o servidor (ex.: `postgresql://usuario:senha@192.168.0.10:5432/sanpack`);
4. Rode `npm run db:push` para criar as tabelas.

O restante do sistema não precisa de nenhuma alteração — todas as telas e cálculos continuam iguais, só passa a ler/escrever no servidor da empresa.
