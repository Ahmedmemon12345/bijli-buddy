@echo off
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo Node.js nahi mila. https://nodejs.org se LTS version install karein, phir yeh file dobara chalayein.
  pause
  exit /b 1
)
rem Packages sirf tab install hote hain jab maujood na hon, taake slow net par bhi app foran khule.
if not exist node_modules\lucide-react call :install
if not exist node_modules\vite call :install
echo App tayyar ho rahi hai...
call npm run build
if errorlevel 1 (
  call :install
  call npm run build
)
if errorlevel 1 (
  echo App tayyar nahi ho saki. Upar likha hua error bhejein.
  pause
  exit /b 1
)
call npm run preview
pause
exit /b 0

:install
echo Packages install ho rahe hain, internet on rakhein...
call npm install --no-audit --no-fund --prefer-offline
exit /b 0
