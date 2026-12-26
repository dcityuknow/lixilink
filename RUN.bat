@echo off
cd /d "%~dp0"
where node >nul 2>nul || (echo Chua co Node.js. Cai ban 22 tro len tai https://nodejs.org roi chay lai. ^& pause ^& exit /b 1)
node run.mjs
pause
