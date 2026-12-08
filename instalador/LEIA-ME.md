# Instalador do Aleth MetaControl

O GitHub não permite arquivos maiores que 100 MB em um repositório, por isso o
instalador `Aleth-MetaControl-Install.exe` (207 MB) está dividido em 3 partes.

## Como montar o instalador no Windows

1. Baixe nesta pasta os 3 arquivos de parte **e** o arquivo `Montar-Instalador.bat`:
   - `Aleth-MetaControl-Install.exe.part1`
   - `Aleth-MetaControl-Install.exe.part2`
   - `Aleth-MetaControl-Install.exe.part3`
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
área de trabalho "Aleth MetaControl").

| Usuário | Senha | Perfil |
|---|---|---|
| `Admin` | `1234` | Administrador — acesso total + tela de cadastro de usuários |
| `Suporte` | `201722` | Suporte — acesso total + tela de consulta SQL no banco |

O banco de dados fica em `%APPDATA%\Aleth MetaControl\aleth-metas.db`
(copie esse arquivo para fazer backup). Para desinstalar, use o atalho
"Desinstalar Aleth MetaControl" no menu iniciar.
