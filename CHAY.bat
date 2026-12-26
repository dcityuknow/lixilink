@echo off
cd /d "%~dp0"
where node >nul 2>nul || (echo Can cai Node.js 18 tro len: https://nodejs.org & pause & exit /b 1)
node server.mjs
pause
