@echo off
echo Starting NutriFlow System on Connected Device...

:: Start Backend in a new window
echo Starting FastAPI Backend...
start "NutriFlow Backend" cmd /k "cd backend && call venv\Scripts\activate && uvicorn app.main:app --reload --host 0.0.0.0"

:: Start Frontend (React + Vite) on the local network in a new window
echo Starting React Frontend (reachable from your phone)...
start "NutriFlow Frontend" cmd /k "cd frontend && npm run dev -- --host"

echo Both services have been started in new command prompt windows.
echo Keep those windows open to keep the system running.
echo.
echo =========================================================
echo IMPORTANT: On a phone the app needs HTTPS (camera, install,
echo notifications and the login cookie). Use an HTTPS tunnel and
echo set VITE_API_BASE_URL + CORS_ORIGINS as described in
echo README.md, section "Testing on a phone".
echo =========================================================
echo.
pause
