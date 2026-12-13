@echo off
setlocal
cd /d "%~dp0"
if not exist ".venv\Scripts\python.exe" (
    python -m venv .venv
    if errorlevel 1 goto failed
)
".venv\Scripts\python.exe" -m pip install -r requirements-dev.txt
if errorlevel 1 goto failed
".venv\Scripts\python.exe" verification\verify_phase_one.py --live --browser
set "RESULT=%ERRORLEVEL%"
pause
exit /b %RESULT%
:failed
echo Verification setup failed.
pause
exit /b 1
