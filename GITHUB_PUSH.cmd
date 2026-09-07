@echo off
setlocal
chcp 65001 >nul
cd /d "%~dp0"

echo [High Price Scanner] Pushing local main branch to GitHub...
echo.
git status --short --branch
echo.
git push origin main

if errorlevel 1 (
  echo.
  echo Push failed. If a GitHub sign-in window opened, finish signing in and run this file again.
  echo Check that this PC can open https://github.com/ in a normal browser.
  pause
  exit /b 1
)

echo.
echo Push completed successfully.
echo GitHub Pages and the scheduled workflow will now use the uploaded version.
pause
