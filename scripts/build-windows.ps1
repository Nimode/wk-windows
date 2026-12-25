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

# apps/web/.env.production bakes runtime placeholders ("KANEO_API_URL", ...)
# into the bundle; Docker's env.sh replaces them at container start. The
# desktop sidecar serves the web app same-origin on a random port, so clear
# them here (like env.awk does for unset values) and let the app fall back to
# window.location.origin. Left as-is, the API URL resolves to the relative
# path "KANEO_API_URL/api" and the app renders a blank window.
$PlaceholderPattern = '(["''`])KANEO_(?:API_URL|CLIENT_URL|TURNSTILE_SITE_KEY|SENTRY_DSN)(/[-A-Za-z0-9_./]*)?\1'
$Utf8NoBom = New-Object System.Text.UTF8Encoding($false)
$PatchedAssets = 0
Get-ChildItem -Recurse -File -Path (Join-Path $ResDir "web-dist") -Include *.js, *.mjs | ForEach-Object {
  $content = [System.IO.File]::ReadAllText($_.FullName, $Utf8NoBom)
  $updated = [regex]::Replace($content, $PlaceholderPattern, '$1$2$1')
  if ($updated -ne $content) {
    [System.IO.File]::WriteAllText($_.FullName, $updated, $Utf8NoBom)
    $PatchedAssets++
  }
}
$Leftover = Get-ChildItem -Recurse -File -Path (Join-Path $ResDir "web-dist") -Include *.js, *.mjs |
  Select-String -Pattern '["''`]KANEO_(?:API_URL|CLIENT_URL)["''`/$]' -CaseSensitive -List
if ($Leftover) {
  # A config value is the whole literal, optionally followed by a path or a
  # template expression. i18n copy such as "Set KANEO_CLIENT_URL" (en-US) or
  # "KANEO_CLIENT_URL ayarlayin" (tr-TR) legitimately mentions the names.
  throw "Unreplaced KANEO_* placeholders remain in web-dist: $($Leftover.Path -join ', ')"
}
Write-Host "  Cleared runtime placeholders in $PatchedAssets web asset(s)"

# PGlite 资源必须与 apps/api 实际依赖的版本一致。node_modules 里同时存在
# 多个版本（drizzle-orm 的 peer 旧版等），递归找第一个会拿错版本，
# 运行时报 "Invalid FS bundle size"。直接取 apps/api 自己的依赖目录。
$PgliteDistDir = Join-Path $RepoRoot "apps\api\node_modules\@electric-sql\pglite\dist"
if (-not (Test-Path (Join-Path $PgliteDistDir "pglite.wasm"))) {
  $PgliteDistDir = Join-Path $RepoRoot "node_modules\@electric-sql\pglite\dist"
}
foreach ($asset in @("pglite.wasm", "pglite.data", "initdb.wasm")) {
  $src = Join-Path $PgliteDistDir $asset
  if (-not (Test-Path $src)) {
    throw "未找到 PGlite 资源 $src，请确认 pnpm install 执行成功。"
  }
  Copy-Item -Force $src (Join-Path $ResDir "pglite\$asset")
  Write-Host "  PGlite asset: $asset ($((Get-Item $src).Length) bytes)"
}

# Built-in plugins (Gantt). The compiled sidecar loads them from
# resources/plugins/node_modules/<package> (see WK_PLUGINS_DIR).
$PluginsDir = Join-Path $ResDir "plugins"
foreach ($plugin in @(@{ Name = "@kaneo/gantt"; Source = "plugins\gantt" })) {
  $pluginSrc = Join-Path $RepoRoot $plugin.Source
  if (-not (Test-Path (Join-Path $pluginSrc "dist\index.js"))) {
    throw "Built-in plugin $($plugin.Name) is not built: $pluginSrc\dist (run pnpm build:dependencies)"
  }
  $pluginDest = Join-Path $PluginsDir ("node_modules\" + ($plugin.Name -replace '/', '\'))
  New-Item -ItemType Directory -Force -Path $pluginDest | Out-Null
  Copy-Item -Force (Join-Path $pluginSrc "package.json") $pluginDest
  Copy-Item -Recurse -Force (Join-Path $pluginSrc "dist") $pluginDest
  Write-Host "  Plugin: $($plugin.Name)"
}
Set-Content -Path (Join-Path $PluginsDir "package.json") -Value '{"name":"wk-plugins","private":true}' -Encoding utf8

Write-Host "`n[4/5] 使用 Bun 编译本地后端单文件引擎 (wk-sidecar)..." -ForegroundColor Green
$SidecarOut = Join-Path $BinDir "wk-sidecar-x86_64-pc-windows-msvc.exe"
bun build (Join-Path $RepoRoot "apps\api\src\sidecar-entry.ts") `
  --compile `
  --target=bun-windows-x64 `
  --minify `
  --windows-icon=(Join-Path $TauriDir "icons\icon.ico") `
  --windows-title="WK 本地服务" `
  --windows-description="WK 本地服务" `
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
