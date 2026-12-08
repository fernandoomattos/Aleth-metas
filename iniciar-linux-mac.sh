#!/bin/sh
cd "$(dirname "$0")"
if [ ! -d node_modules ]; then
  echo "Primeira execução: instalando dependências..."
  npm install
fi
if [ ! -f .next/BUILD_ID ]; then
  echo "Preparando o sistema..."
  npm run build
fi
echo "Abrindo o Sanpack Comercial..."
npx electron .
