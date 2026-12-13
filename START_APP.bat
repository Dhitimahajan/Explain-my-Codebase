@echo off
setlocal
cd /d "%~dp0"
if not exist ".venv\Scripts\python.exe" (
    python -m venv .venv
    if errorlevel 1 goto failed
)
".venv\Scripts\python.exe" -m pip install -r requirements.txt
if errorlevel 1 goto failed
pushd frontend
call npm ci
if errorlevel 1 goto failed
call npm run build
if errorlevel 1 goto failed
popd
".venv\Scripts\python.exe" run.py
if errorlevel 1 goto failed
pause
exit /b 0
:failed
echo Setup or startup failed. Read the error above.
pause
exit /b 1
