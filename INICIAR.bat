@echo off
cd /d "%~dp0"
where node >nul 2>nul || (echo Falta Node.js. Instala la version LTS desde nodejs.org y vuelve a abrir este archivo. & pause & exit /b)
node --no-warnings dist\servidor.mjs
pause
