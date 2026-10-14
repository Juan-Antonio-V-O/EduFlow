@echo off
setlocal enabledelayedexpansion

echo 1. Agregando archivos modificados...
git add .

echo.
set /p commit_msg="Ingresa el mensaje para tu avance (o presiona Enter para usar por defecto): "
if "%commit_msg%"=="" set commit_msg=chore: avances en Selerium

echo.
echo 2. Guardando commit...
git commit -m "%commit_msg%"

echo.
echo 3. Sincronizando cambios remotos...
git pull origin main --rebase

echo.
echo 4. Subiendo a GitHub...
git push origin main

echo.
echo ¡Listo! Los cambios fueron subidos correctamente.
pause