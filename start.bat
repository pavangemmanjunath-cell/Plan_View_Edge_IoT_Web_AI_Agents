@echo off
rem Starts EqualView: both websites and the Python server. Double-click this file, or run it in the VS Code terminal.
setlocal
cd /d "%~dp0"
title EqualView

where node >nul 2>nul
if errorlevel 1 (
  echo Node.js is missing. Install version 22 or newer from https://nodejs.org and run this file again.
  goto :failed
)
node -e "process.exit(+process.versions.node.split('.')[0]>=22?0:1)"
if errorlevel 1 (
  echo Your Node.js is too old. Install version 22 or newer from https://nodejs.org and run this file again.
  goto :failed
)

set "PY="
py -3 -c "import sys;sys.exit(sys.version_info<(3,10))" >nul 2>nul
if not errorlevel 1 set "PY=py -3"
if defined PY goto :python_found
python -c "import sys;sys.exit(sys.version_info<(3,10))" >nul 2>nul
if not errorlevel 1 set "PY=python"
:python_found
if not defined PY (
  echo Python 3.10 or newer is missing, so the websites start without the server.
  echo Install it from https://www.python.org to use the server.
  goto :run
)

if not exist "server\.venv\Scripts\python.exe" (
  echo First start: making a Python environment in server\.venv
  %PY% -m venv "server\.venv"
  if errorlevel 1 goto :failed
)
fc /b "server\requirements.txt" "server\.venv\installed.txt" >nul 2>nul
if not errorlevel 1 goto :run
echo Installing the server's packages. This takes about a minute, only the first time.
"server\.venv\Scripts\python.exe" -m pip install --disable-pip-version-check -q -r "server\requirements.txt"
if errorlevel 1 goto :failed
copy /y "server\requirements.txt" "server\.venv\installed.txt" >nul

:run
node tools\start.mjs --open
goto :eof

:failed
echo.
pause
exit /b 1
