@echo off
chcp 65001 >nul
title WK Windows 桌面端一键打包
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0scripts\build-windows.ps1"
if %errorlevel% neq 0 (
  echo.
  echo [构建未完成] 请查看上方提示信息。
  pause
  exit /b %errorlevel%
)
echo.
echo 按任意键打开安装包输出目录...
pause >nul
explorer "%~dp0dist-windows"
