@echo off
cd /d "%~dp0.."
docker compose exec backend python -m pytest -q
if errorlevel 1 exit /b 1
cd frontend
call npm ci
if errorlevel 1 exit /b 1
call npm run test
if errorlevel 1 exit /b 1
call npm run build
if errorlevel 1 exit /b 1
call npx playwright install chromium
if errorlevel 1 exit /b 1
set E2E_BASE_URL=http://localhost:8080
call npm run test:e2e
