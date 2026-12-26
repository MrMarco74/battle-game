@echo off
title Battle starten
cd /d "%~dp0"
if not exist "compose.yaml" (
  echo.
  echo   Bitte die ZIP-Datei zuerst entpacken: Rechtsklick, "Alle extrahieren".
  echo.
  pause
  exit /b 1
)
call "%~dp0_gemeinsam.bat"
if errorlevel 1 ( pause & exit /b 1 )

echo Battle wird vorbereitet. Beim ersten Mal dauert das etwas ...
docker compose up -d --build
if errorlevel 1 (
  echo.
  echo   Das hat nicht geklappt. Hilfe steht in ANLEITUNG.html unter "Wenn etwas klemmt".
  echo   Am besten ein Foto von diesem Fenster machen und mitschicken.
  echo.
  pause
  exit /b 1
)

set /a VERSUCH=0
:warten
curl -s -f -o nul "http://localhost:%BATTLE_PORT%/" && goto fertig
set /a VERSUCH+=1
if %VERSUCH% gtr 20 (
  echo.
  echo   Battle antwortet nicht. Bitte ein Foto von diesem Fenster mitschicken.
  docker compose logs --tail 20
  pause
  exit /b 1
)
ping -n 2 127.0.0.1 >nul
goto warten

:fertig
start "" "http://localhost:%BATTLE_PORT%/"
echo.
echo   Battle laeuft: http://localhost:%BATTLE_PORT%/
echo   Dieses Fenster kann zu. Zum Beenden "2 - Battle beenden.bat" starten.
echo.
pause
