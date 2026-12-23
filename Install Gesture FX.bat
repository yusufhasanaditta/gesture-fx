@echo off
rem Double-click this file to build the Gesture FX Chrome extension and open Chrome's extension page.
setlocal
cd /d "%~dp0"
title Gesture FX installer

where npm >nul 2>nul
if errorlevel 1 (
  echo Node.js is not installed. Get it from https://nodejs.org ^(LTS^), then run this file again.
  pause
  exit /b 1
)

if not exist "node_modules" (
  echo Installing packages, one time only...
  call npm install || goto :fail
)

if not exist "public\models\blaze_face_short_range.tflite" (
  echo Downloading the hand and body models, one time only...
  call npm run models || goto :fail
)

echo Building the extension...
call npm run build:ext || goto :fail

rem Put the folder path on the clipboard so it can be pasted into Chrome's folder picker.
echo %CD%\dist-ext| clip
explorer "%CD%\dist-ext"
start "" chrome "chrome://extensions"

echo.
echo ================================================================
echo  Built. Now in the Chrome window that just opened:
echo.
echo   1. Turn ON "Developer mode" (switch in the top-right corner).
echo   2. FIRST TIME: click "Load unpacked", click the address bar of
echo      the folder picker, press Ctrl+V, press Enter, then click
echo      "Select Folder".  (The folder path is already copied:
echo      %CD%\dist-ext )
echo      ALREADY INSTALLED: click the round reload arrow on the
echo      Gesture FX card instead.
echo   3. Refresh your Meet / OmeTV / video chat tab.
echo ================================================================
echo.
pause
exit /b 0

:fail
echo.
echo Something went wrong above. Copy the red text and send it to me.
pause
exit /b 1
