@echo off
cd /d "%~dp0"
where node >nul 2>nul || (echo Can cai Node.js 18 tro len: https://nodejs.org ^& pause ^& exit /b 1)
echo Dang tao bang chung tren Stellar testnet (mat khoang 2 phut)...
node scripts\smoke.bundle.mjs
pause
