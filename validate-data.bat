@echo off
setlocal
cd /d "%~dp0"
where py >nul 2>nul
if %errorlevel%==0 (
  py scripts\validate-content.py && py scripts\build-question-index.py
) else (
  python scripts\validate-content.py && python scripts\build-question-index.py
)
pause
endlocal
