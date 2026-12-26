@echo off
title Battle
cd /d "%~dp0"
if not exist "server.py" (
  echo.
  echo   Bitte die ZIP-Datei zuerst entpacken: Rechtsklick, "Alle extrahieren".
  echo.
  pause
  exit /b 1
)
set "PRUEFE=import sys; sys.exit(sys.version_info[:2] < (3, 7))"
py -3 -c "%PRUEFE%" >nul 2>nul
if not errorlevel 1 (
  py -3 server.py
  goto ende
)
python -c "%PRUEFE%" >nul 2>nul
if not errorlevel 1 (
  python server.py
  goto ende
)
echo.
echo   Python wurde nicht gefunden.
echo   Bitte zuerst Python installieren, siehe ANLEITUNG.html, Schritt 1.
echo.
:ende
pause
