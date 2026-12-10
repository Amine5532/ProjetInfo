@echo off
setlocal
cd /d "%~dp0"
title AMALY - Site local
set "AMALY_NODE=node"
if exist "%ProgramFiles%\nodejs\node.exe" set "AMALY_NODE=%ProgramFiles%\nodejs\node.exe"
"%AMALY_NODE%" --version >nul 2>&1
if errorlevel 1 (
  echo Node.js est introuvable. Installez Node.js puis relancez ce fichier.
  pause
  exit /b 1
)
if not exist "node_modules\vite\package.json" (
  echo Les dependances du site sont absentes.
  echo Dans ce dossier, executez npm install puis relancez ce fichier.
  pause
  exit /b 1
)
"%AMALY_NODE%" "%~dp0lancer-amaly.mjs"
if errorlevel 1 pause
endlocal
