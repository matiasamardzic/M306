@echo off
title MSF Projektboard - Demo-Server
cd /d "%~dp0"
where py >nul 2>nul
if %errorlevel%==0 (
  py -3 server.py
  goto ende
)
where python >nul 2>nul
if %errorlevel%==0 (
  python server.py
  goto ende
)
echo.
echo Python wurde nicht gefunden.
echo Entweder Python von https://www.python.org installieren
echo oder einfach index.html direkt im Browser oeffnen (ohne Handy-Sync).
echo.
:ende
pause
