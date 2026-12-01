@echo off
title Starting BulkMailer Pro Backend
echo ==============================================
echo  Starting BulkMailer Pro (FastAPI + Uvicorn)
echo ==============================================
cd /d "%~dp0backend"
python -m uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload
pause
