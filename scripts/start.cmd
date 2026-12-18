@echo off
cd /d "%~dp0.."
call scripts\configure.cmd
if errorlevel 1 exit /b 1
docker compose up --build -d
if errorlevel 1 exit /b 1
docker compose exec backend python -m app.seed
if errorlevel 1 exit /b 1
echo Open http://localhost:8080
