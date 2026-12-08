# Aleth Metas — Controle Comercial Sanpack (Desktop)

Aplicativo de mesa para acompanhar pedidos, faturamentos, caixas vendidas, valores, orçamentos, meta mensal e comissão. Roda **sozinho no seu computador**, em janela própria (não abre site nenhum), com banco de dados local em arquivo — pronto para migrar depois para um servidor de banco de dados em rede.

Identidade visual: logo **Aleth** aplicada no menu lateral, favicon e ícone da janela do aplicativo.

Desenvolvido por **Mattos Tech** — *Tecnologia que resolve* (crédito no rodapé do menu lateral).

## Instalação no Windows (instalador)

Baixe o arquivo **`Aleth-MetaControl-Install.exe`** na aba de **Releases** do repositório e dê dois cliques:

1. O instalador copia todo o sistema para `%LOCALAPPDATA%\Programs\AlethMetaControl`;
2. Cria atalho na **área de trabalho** e no menu iniciar;
3. Abre o sistema automaticamente ao terminar.

Nada mais precisa ser configurado. O banco de dados do aplicativo instalado fica em `%APPDATA%\Aleth MetaControl\aleth-metas.db` — copie esse arquivo para fazer backup. Para desinstalar, use o atalho **Desinstalar Aleth MetaControl** no menu iniciar.

## Usuários e acesso

O sistema abre em uma **tela de login**. Dois usuários já vêm prontos:

| Usuário | Senha | Perfil |
|---|---|---|
| `Admin` | `1234` | Administrador — acesso total + tela **👥 Usuários** |
| `Suporte` | `201722` | Suporte — acesso total + telas **🛠️ Consulta SQL** e **⬆️ Atualizar versão** |

- Senhas de novos usuários devem ter **de 4 a 8 caracteres**, sem exigência de letras ou caracteres especiais (pode ser só números).
- O **Admin** cadastra, troca senhas e remove usuários na aba **Usuários**.
- O usuário **Suporte é invisível para o cliente**: não aparece na lista de usuários e não pode ser visto, alterado nem excluído pelo Admin (perfil gerenciado pela Mattos Tech).
- Use o botão **Sair** no menu lateral para trocar de usuário.

## Backup do banco de dados

- O botão **💾 Fazer backup** aparece no menu lateral para **todos os usuários**.
- Cada backup cria um novo arquivo com o prefixo **`bkp-`** (ex.: `bkp-2026-12-08_17-15-00.db`) na mesma pasta do banco (`%APPDATA%\Aleth MetaControl` no aplicativo instalado; `prisma/` em desenvolvimento).
- O sistema mantém automaticamente os **10 backups mais recentes**.
- **Lembrete diário às 17:15**: o sistema mostra uma notificação no canto da tela, com botão para fazer o backup na hora.
- Para restaurar: feche o sistema, renomeie o arquivo `bkp-....db` desejado para `aleth-metas.db` (guarde o anterior) e abra novamente.

## Guia de instalação, manual e proposta comercial em PDF

- **Guia de instalação** (com links diretos de download):
  [`instalador/Guia-de-Instalacao-Aleth-MetaControl.pdf`](instalador/Guia-de-Instalacao-Aleth-MetaControl.pdf)
- **Manual de uso para clientes** (todas as telas, passo a passo):
  [`Manual-de-Uso-Aleth-MetaControl.pdf`](Manual-de-Uso-Aleth-MetaControl.pdf)
- **Proposta comercial** (planos mensal e anual com valores sugeridos):
  [`Proposta-Comercial-Aleth-MetaControl.pdf`](Proposta-Comercial-Aleth-MetaControl.pdf)

## Mensalidade e licença de uso

- A licença **vence no dia 10 de cada mês**.
- Sem pagamento, o sistema segue liberado por **5 dias** (até o dia 15) com um **aviso amarelo** no menu; depois disso fica **bloqueado** (tela de cadeado).
- A **tela de login nunca é bloqueada**; após o login, se houver bloqueio, o usuário vê a tela informativa com botão de contato.
- A liberação é feita **dentro do próprio sistema**, exclusivamente pelo usuário **Suporte** (botão “Liberar uso do sistema” na tela de bloqueio), sem perder nenhum dado.
- **Contato com o suporte: estritamente via WhatsApp +55 48 99196-957 — Mattos Tech** • Instagram [@mattostech.tb](https://instagram.com/mattostech.tb).

## Consulta SQL (perfil Suporte)

O usuário **Suporte** tem uma tela extra de **consulta e alteração direta no banco de dados**:

- Comandos de leitura (`SELECT`, `PRAGMA`, `EXPLAIN`) mostram o resultado em tabela;
- Comandos de alteração (`INSERT`, `UPDATE`, `DELETE`, `CREATE`, etc.) informam quantos registros foram afetados;
- Erros de SQL são exibidos com a mensagem completa para facilitar o diagnóstico;
- O restante dos perfis não vê nem acessa essa tela (bloqueado também nas APIs).

Use com cuidado: comandos de alteração mexem direto nos registros, sem confirmação.

## Como usar no dia a dia (modo desenvolvimento)

1. Abra a pasta do sistema.
2. Dê dois cliques em **`iniciar-windows.bat`** (Windows) ou execute `./iniciar-linux-mac.sh` (Linux/Mac).
3. A janela do **Aleth Metas** abre como um programa comum. Na primeira vez ele instala as dependências e prepara o banco automaticamente.

Na primeira execução o Electron será baixado automaticamente (parte da instalação normal). O banco de dados fica em `prisma/dev.db` — copie esse arquivo para fazer backup.

## Funcionalidades

- **Dashboard**: meta de caixas, caixas vendidas, quanto falta, % atingido, valor das vendas, pedidos realizados/faturados/pendentes, valor faturado e pendente, comissão estimada e projetada (100% da meta), gráficos por dia e por mês, caixas/dia útil restante.
- **Pedidos**: cadastro completo, filtros por cliente/período/status, totais automáticos no rodapé.
- **Faturamentos**: somente pedidos efetivamente faturados — não duplica com as vendas confirmadas.
- **Metas & Comissões**: meta mensal editável, faixas de comissão editáveis (padrão: ≥100% → 0,85%, ≥80% → 0,65%, ≥50% → 0,50%, abaixo → 0%), simulação de 50/80/100%.
- **Orçamentos**: propostas com status (enviado, aguardando, aprovado, convertido, perdido), totais e taxa de conversão.
- **Importação**: relatório diário da Sanpack em **PDF**, com tela de conferência e bloqueio automático de pedidos duplicados.
- **Histórico & Relatórios**: resumo mês a mês, relatório mensal e exportação para Excel.
- **Login e usuários**: tela de entrada com perfis Administrador e Suporte, cadastro de usuários pelo Admin e console SQL para o Suporte.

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
