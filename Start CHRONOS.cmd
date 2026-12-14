@echo off
cd /d "%~dp0"
if not exist "apps\web\dist\index.html" (
  echo Build the viewer first using npm ci and npm run build.
  pause
  exit /b 1
)
python scripts\serve.py
if errorlevel 1 pause
