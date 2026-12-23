# WK Windows 单机桌面端一键编译脚本 (Tauri v2 + Bun Sidecar + PGlite)
$ErrorActionPreference = "Stop"

[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
$RepoRoot = (Resolve-Path (Join-Path $PSScriptRoot "..")).Path
Set-Location $RepoRoot

Write-Host "====================================================" -ForegroundColor Cyan
Write-Host "  WK Windows 单机桌面端打包流程 (x86_64-pc-windows-msvc)" -ForegroundColor Cyan
Write-Host "====================================================" -ForegroundColor Cyan

function Assert-Tool($Name, $InstallHint) {
  if (-not (Get-Command $Name -ErrorAction SilentlyContinue)) {
    Write-Host "[缺少依赖工具] 未检测到 $Name" -ForegroundColor Red
    Write-Host "安装提示：$InstallHint" -ForegroundColor Yellow
    exit 1
  }
}

Assert-Tool "node" "请安装 Node.js 24 LTS: https://nodejs.org/"
Assert-Tool "pnpm" "请运行: corepack enable && corepack prepare pnpm@12.18.0 --activate"
Assert-Tool "bun" "请在 PowerShell 运行: powershell -c `"irm bun.sh/install.ps1 | iex`""
Assert-Tool "cargo" "请安装 Rust (MSVC 工具链): https://rustup.rs/"

Write-Host "`n[1/5] 安装工作区依赖..." -ForegroundColor Green
pnpm install --frozen-lockfile
if ($LASTEXITCODE -ne 0) { throw "依赖安装失败 (pnpm install)" }

Write-Host "`n[2/5] 编译内部共享库与前端界面 (@kaneo/web)..." -ForegroundColor Green
# sidecar (apps/api) imports @kaneo/email, @kaneo/importers, @kaneo/mcp,
# @kaneo/plugin-loader etc. via their dist/ exports; building only
# @kaneo/web does not build those, so build workspace packages first.
pnpm build:dependencies
if ($LASTEXITCODE -ne 0) { throw "内部共享库编译失败 (pnpm build:dependencies)" }
pnpm --filter @kaneo/web build
if ($LASTEXITCODE -ne 0) { throw "前端编译失败 (@kaneo/web build)" }

Write-Host "`n[3/5] 归集嵌入式资源 (Web 静态包 / 数据库迁移脚本 / PGlite WASM)..." -ForegroundColor Green
$TauriDir = Join-Path $RepoRoot "apps\desktop\src-tauri"
$ResDir = Join-Path $TauriDir "resources"
$BinDir = Join-Path $TauriDir "binaries"

if (Test-Path $ResDir) { Remove-Item -Recurse -Force $ResDir }
New-Item -ItemType Directory -Force -Path (Join-Path $ResDir "web-dist") | Out-Null
New-Item -ItemType Directory -Force -Path (Join-Path $ResDir "drizzle") | Out-Null
New-Item -ItemType Directory -Force -Path (Join-Path $ResDir "pglite") | Out-Null
New-Item -ItemType Directory -Force -Path $BinDir | Out-Null

Copy-Item -Recurse -Force (Join-Path $RepoRoot "apps\web\dist\*") (Join-Path $ResDir "web-dist")
Copy-Item -Recurse -Force (Join-Path $RepoRoot "apps\api\drizzle\*") (Join-Path $ResDir "drizzle")

# 查找 @electric-sql/pglite 编译产物中的 pglite.wasm 与 pglite.data
$PgliteWasm = Get-ChildItem -Path (Join-Path $RepoRoot "node_modules") -Filter "pglite.wasm" -Recurse -ErrorAction SilentlyContinue | Select-Object -First 1
if (-not $PgliteWasm) {
  $PgliteWasm = Get-ChildItem -Path (Join-Path $RepoRoot "apps\api\node_modules") -Filter "pglite.wasm" -Recurse -ErrorAction SilentlyContinue | Select-Object -First 1
}
if (-not $PgliteWasm) {
  throw "未能在 node_modules 中定位到 pglite.wasm，请确认 pnpm install 执行成功。"
}

$PgliteDistDir = $PgliteWasm.Directory.FullName
Copy-Item -Force (Join-Path $PgliteDistDir "pglite.wasm") (Join-Path $ResDir "pglite\pglite.wasm")
Copy-Item -Force (Join-Path $PgliteDistDir "pglite.data") (Join-Path $ResDir "pglite\pglite.data")

Write-Host "`n[4/5] 使用 Bun 编译本地后端单文件引擎 (wk-sidecar)..." -ForegroundColor Green
$SidecarOut = Join-Path $BinDir "wk-sidecar-x86_64-pc-windows-msvc.exe"
bun build (Join-Path $RepoRoot "apps\api\src\sidecar-entry.ts") `
  --compile `
  --target=bun-windows-x64 `
  --minify `
  --outfile $SidecarOut

if (-not (Test-Path $SidecarOut)) {
  throw "Bun Sidecar 编译失败，未生成 $SidecarOut"
}

Write-Host "`n[5/5] 使用 Tauri v2 打包 Windows 安装程序 (.exe)..." -ForegroundColor Green
pnpm --filter @wk/desktop build:win
if ($LASTEXITCODE -ne 0) { throw "Tauri 打包失败 (@wk/desktop build:win)" }

$OutDir = Join-Path $RepoRoot "dist-windows"
if (Test-Path $OutDir) { Remove-Item -Recurse -Force $OutDir }
New-Item -ItemType Directory -Force -Path $OutDir | Out-Null

$NsisBundleDir = Join-Path $TauriDir "target\x86_64-pc-windows-msvc\release\bundle\nsis"
if (Test-Path $NsisBundleDir) {
  Copy-Item -Force (Join-Path $NsisBundleDir "*.exe") $OutDir
}

Write-Host "`n====================================================" -ForegroundColor Cyan
Write-Host "  打包完成！Windows 安装包已输出至: $OutDir" -ForegroundColor Green
Write-Host "====================================================" -ForegroundColor Cyan
