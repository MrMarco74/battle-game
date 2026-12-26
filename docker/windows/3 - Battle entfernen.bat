@echo off
title Battle entfernen
cd /d "%~dp0"
echo   Das entfernt Battle aus Docker. Der Ordner und Docker selbst bleiben.
choice /c JN /m "Wirklich entfernen"
if errorlevel 2 exit /b 0
call "%~dp0_gemeinsam.bat"
if errorlevel 1 ( pause & exit /b 1 )
docker compose down --rmi local
if errorlevel 1 ( echo   Das hat nicht geklappt. ) else ( echo   Battle ist entfernt. Diesen Ordner kannst du jetzt loeschen. )
pause
