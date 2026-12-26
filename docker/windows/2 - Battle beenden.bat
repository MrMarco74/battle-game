@echo off
title Battle beenden
cd /d "%~dp0"
docker compose stop
if errorlevel 1 ( echo   Docker laeuft nicht, dann laeuft auch Battle nicht. ) else ( echo   Battle ist beendet. Spielstaende bleiben im Browser erhalten. )
pause
