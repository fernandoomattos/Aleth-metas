@echo off
chcp 65001 >nul
title Montar instalador do Aleth MetaControl
echo.
echo  Juntando as partes do instalador...
echo.
copy /b "Aleth-MetaControl-Install.exe.part1" + "Aleth-MetaControl-Install.exe.part2" + "Aleth-MetaControl-Install.exe.part3" "Aleth-MetaControl-Install.exe"
if errorlevel 1 (
  echo.
  echo  ERRO: nao foi possivel montar o arquivo. Verifique se as 3 partes
  echo  estao na mesma pasta e com os nomes originais.
) else (
  echo.
  echo  Pronto! O arquivo "Aleth-MetaControl-Install.exe" foi criado nesta pasta.
  echo  Agora dê dois cliques nele para instalar o sistema.
)
echo.
pause
