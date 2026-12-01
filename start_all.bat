@echo off
title BulkMailer Pro - Launching Both Servers
echo ========================================================
echo   Launching BulkMailer Pro (Backend + Frontend)
echo ========================================================
echo.
echo Starting Backend on http://localhost:8000 ...
start "BulkMailer Backend (FastAPI)" cmd /k "%~dp0run_backend.bat"

echo Starting Frontend on http://localhost:5173 ...
start "BulkMailer Frontend (React Vite)" cmd /k "%~dp0run_frontend.bat"

echo.
echo Both servers are running!
echo Access the application at: http://localhost:5173
echo Backend API Docs at: http://localhost:8000/docs
echo ========================================================
pause
