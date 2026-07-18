@echo off
title Telegram Image Bot Runner
color 0b

echo ===================================================
echo               TELEGRAM IMAGE BOT RUNNER            
echo ===================================================
echo.

:: Check if node_modules folder exists
if not exist "node_modules\" (
    echo [INFO] node_modules bulunamadi. Bagliliklar yukleniyor...
    call npm install
    if %errorlevel% neq 0 (
        echo [HATA] Bagliliklar yuklenirken bir sorun olustu.
        pause
        exit /b %errorlevel%
    )
)

echo [OK] Bagliliklar hazir.
echo [START] Telegram Botu baslatiliyor (Gelistirme modu)...
echo.

call npm run dev

pause
