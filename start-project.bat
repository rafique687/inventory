
@echo off
title Gemstone Inventory Software

echo ==================================
echo Starting Gemstone Inventory System
echo ==================================

:: Start Laravel Backend
start "Laravel Backend" cmd /k "cd /d E:\xampp\htdocs\gemstone\backend && php artisan serve"

:: Start React Frontend
start "React Frontend" cmd /k "cd /d E:\xampp\htdocs\gemstone\frontend && npm run dev"

echo.
echo Backend and Frontend are starting...
echo.

pause
