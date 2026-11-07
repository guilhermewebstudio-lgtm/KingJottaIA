@echo off
chcp 65001 >nul
cd /d "%~dp0"
title KingJA

where node >nul 2>nul
if errorlevel 1 (
  echo Precisas de instalar o Node.js 22 primeiro: https://nodejs.org
  pause
  exit /b 1
)
node -e "process.exit(Number(process.versions.node.split('.')[0])>=22?0:1)"
if errorlevel 1 (
  echo O teu Node e antigo. Instala o Node 22 LTS: https://nodejs.org
  pause
  exit /b 1
)

if not exist node_modules (
  echo A instalar dependencias ^(so na primeira vez, demora 1-2 minutos^)...
  call npm install
  if errorlevel 1 ( echo Falhou o npm install. & pause & exit /b 1 )
)

if not exist .env.local (
  echo SETUP_TOKEN=kingja-teste-1234567890> .env.local
  echo APP_URL=http://localhost:3000>> .env.local
)

echo.
echo ============================================================
echo  KingJA a arrancar. O browser abre dentro de uns segundos.
echo  1^) Cria o admin em /setup  ^(token: kingja-teste-1234567890^)
echo  2^) Para parar, fecha esta janela.
echo ============================================================
echo.
start "" cmd /c "timeout /t 8 >nul & start http://localhost:3000/setup"
call npm run dev
pause
