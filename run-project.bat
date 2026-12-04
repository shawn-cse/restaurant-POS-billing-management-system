@echo off
setlocal

REM Resolve project root dynamically from the batch file directory
cd /d "%~dp0"

set "PS_SCRIPT=%~dp0run-project.ps1"
if not exist "%PS_SCRIPT%" (
    echo [ERROR] Could not find "%PS_SCRIPT%".
    pause
    exit /b 1
)

where pwsh >nul 2>&1
if %ERRORLEVEL%==0 (
    pwsh -NoProfile -ExecutionPolicy Bypass -File "%PS_SCRIPT%" %*
) else (
    powershell -NoProfile -ExecutionPolicy Bypass -File "%PS_SCRIPT%" %*
)

set "EXIT_CODE=%ERRORLEVEL%"
if "%EXIT_CODE%"=="0" goto :done
if "%EXIT_CODE%"=="-1073741510" goto :done

echo.
echo [ERROR] Project runner failed with exit code %EXIT_CODE%.
pause
exit /b %EXIT_CODE%

:done
endlocal
exit /b 0
