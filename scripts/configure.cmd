@echo off
cd /d "%~dp0.."
where node >nul 2>nul
if errorlevel 1 (
 echo Node.js 20 or newer is required for this setup script.
 exit /b 1
)
node scripts\configure.mjs
