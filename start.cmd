@echo off
rem Double-click this file to start the Balance Board. Close the window to stop it.
title Balance Board
cd /d "%~dp0"
where py >nul 2>&1 && set "PYTHON=py" || set "PYTHON=python"
%PYTHON% start.py %*
if %errorlevel%==9009 echo Python is missing. Install it from https://www.python.org, then start again.
pause
