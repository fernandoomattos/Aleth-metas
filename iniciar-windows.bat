@echo off
title Sanpack Comercial
cd /d "%~dp0"
if not exist "node_modules" (
  echo Primeira execucao: instalando dependencias...
  call npm install
)
if not exist ".next\BUILD_ID" (
  echo Preparando o sistema...
  call npm run build
)
echo Abrindo o Sanpack Comercial...
call npx electron .
