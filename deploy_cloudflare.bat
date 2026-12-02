@echo off
cd /d "%~dp0frontend"
echo Building ULMIND Frontend...
call npm run build
if %errorlevel% neq 0 exit /b %errorlevel%
echo Deploying to Cloudflare Pages (project: ulmind-bulk-mailer)...
call npx wrangler pages deploy dist --project-name=ulmind-bulk-mailer
