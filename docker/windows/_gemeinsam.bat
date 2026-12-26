@echo off
rem Wird von den anderen Dateien benutzt, nicht selbst starten.
set "BATTLE_PORT=8090"
for /f "usebackq tokens=2 delims==" %%p in (`findstr /b "BATTLE_PORT=" "%~dp0.env"`) do set "BATTLE_PORT=%%p"
where docker >nul 2>nul
if not errorlevel 1 goto pruefen
if exist "%ProgramFiles%\Docker\Docker\resources\bin\docker.exe" (
  set "PATH=%PATH%;%ProgramFiles%\Docker\Docker\resources\bin"
  goto pruefen
)
echo.
echo   Docker Desktop ist nicht installiert.
echo   Bitte zuerst Schritt 1 in ANLEITUNG.html machen.
echo.
exit /b 1

:pruefen
docker info >nul 2>nul
if not errorlevel 1 exit /b 0
echo Docker Desktop laeuft noch nicht und wird gestartet ...
if exist "%ProgramFiles%\Docker\Docker\Docker Desktop.exe" start "" "%ProgramFiles%\Docker\Docker\Docker Desktop.exe"
set /a VERSUCH=0

:warten
set /a VERSUCH+=1
if %VERSUCH% gtr 60 (
  echo.
  echo   Docker Desktop ist nach 3 Minuten nicht bereit.
  echo   Bitte Docker Desktop von Hand oeffnen, warten bis es laeuft,
  echo   und diese Datei danach noch einmal starten.
  echo.
  exit /b 1
)
ping -n 4 127.0.0.1 >nul
docker info >nul 2>nul
if errorlevel 1 goto warten
exit /b 0
