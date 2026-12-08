# Instalador do Aleth Meta Controll

O GitHub não permite arquivos maiores que 100 MB em um repositório, por isso o
instalador `Aleth-MetaControl-Install.exe` (222 MB) está dividido em 3 partes.

## Como montar o instalador no Windows

1. Baixe nesta pasta os 3 arquivos de parte **e** o arquivo `Montar-Instalador.bat`:
   - `Aleth-MetaControl-Install.exe.part1` (90 MB)
   - `Aleth-MetaControl-Install.exe.part2` (90 MB)
   - `Aleth-MetaControl-Install.exe.part3` (43 MB)
   - `Montar-Instalador.bat`
2. Coloque os 4 arquivos **na mesma pasta** (ex.: Área de trabalho ou Downloads).
   Importante: ao baixar pelo navegador, os arquivos de parte devem manter os
   nomes originais (se o navegador salvar como `.txt` ou mudar o nome, renomeie
   de volta para o nome original).
3. Dê dois cliques em **`Montar-Instalador.bat`**.
4. Será criado o arquivo **`Aleth-MetaControl-Install.exe`** nesta pasta.
5. Dê dois cliques em `Aleth-MetaControl-Install.exe` para instalar o sistema.

## Depois de instalar

O sistema abre sozinho ao fim da instalação (e passa a abrir pelo atalho da
área de trabalho "Aleth Meta Controll"). Se você já tinha uma versão anterior,
o programa é substituído e **seus dados são migrados automaticamente**.

| Usuário | Senha | Perfil |
|---|---|---|
| `Admin` | `1234` | Administrador — acesso total + tela de cadastro de usuários |

Há ainda um usuário de manutenção exclusivo da equipe Mattos Tech (oculto do
cliente), usado para suporte e atualizações.

O banco de dados fica em `%APPDATA%\Aleth MetaControll\aleth-metas.db`
(criptografado, ligado à máquina; copie pelo botão "Fazer backup" do sistema).
Para desinstalar, use o atalho "Desinstalar Aleth Meta Controll" no menu iniciar.

## Atualização automática (botão do Suporte)

O usuário **Suporte** tem o botão **⬆️ Atualizar versão** no menu lateral. Ao clicar:

1. O sistema consulta este repositório no GitHub (`instalador/versao.json`);
2. Se existir versão mais nova, baixa as partes do instalador e as monta sozinho;
3. Fecha o aplicativo, instala a nova versão por cima (o **banco de dados é
   preservado**) e reabre o sistema automaticamente.

Não é preciso nenhuma outra intervenção. Para publicar uma nova versão: gere o
novo `Aleth-MetaControl-Install.exe`, divida em partes, atualize esta pasta
(partes + `versao.json`) e envie para o repositório.

## Versão atual

- **1.2.0** — segurança (banco criptografado AES-256, licença com validação
  online, log de auditoria SQL), paginação em Pedidos/Faturamentos/Orçamentos,
  sino de backup no menu lateral, menu recolhível, exportação em PDF do resumo
  mensal, CRM do cliente e comparativo anual no painel.
