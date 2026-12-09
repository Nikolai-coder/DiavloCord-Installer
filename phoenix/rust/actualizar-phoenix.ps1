# DiavloCord Phoenix - actualizar (git pull) y compilar la version Rust.
# Todo en ASCII a proposito (PowerShell 5.1 lee mal los acentos sin BOM).
# No borra nada, no hace reset ni force: si git pull no puede avanzar limpio, se para y te lo dice.

$ErrorActionPreference = 'Continue'
$Host.UI.RawUI.WindowTitle = 'DiavloCord Phoenix - actualizar y compilar'
$RepoUrl = 'https://github.com/Nikolai-coder/DiavloCord-Installer.git'

function Paso($t)   { Write-Host ''; Write-Host ">> $t" -ForegroundColor Magenta }
function Salir($c)  { Write-Host ''; Read-Host 'Pulsa Enter para cerrar' | Out-Null; exit $c }
function Fallo($t)  { Write-Host ''; Write-Host "[X] $t" -ForegroundColor Red; Salir 1 }
function Tiene($c)  { return [bool](Get-Command $c -ErrorAction SilentlyContinue) }

function Buscar-Repo {
    $raices = @(
        "$env:USERPROFILE\Documents", "$env:USERPROFILE\Desktop", "$env:USERPROFILE\Downloads",
        "$env:USERPROFILE\source", "$env:USERPROFILE\repos", 'D:\gitia', 'D:\', 'C:\gitia', 'C:\dev'
    )
    foreach ($r in $raices) {
        if (-not (Test-Path $r)) { continue }
        $f = Get-ChildItem -Path $r -Recurse -Depth 6 -Filter 'Cargo.toml' -ErrorAction SilentlyContinue |
             Where-Object { $_.FullName -like '*\phoenix\rust\src-tauri\Cargo.toml' -and $_.FullName -notlike '*\target\*' } |
             Select-Object -First 1
        if ($f) { return $f.Directory.Parent.Parent.Parent.FullName }
    }
    return $null
}

try {
    Paso 'Comprobando herramientas'
    foreach ($c in @('git', 'cargo')) {
        if (-not (Tiene $c)) { Fallo "No encuentro '$c' en el PATH. Instala Git / Rust (rustup.rs) o abre una terminal nueva." }
    }

    Paso 'Buscando tu copia del repositorio (puede tardar un minuto)'
    $repo = Buscar-Repo
    if ($repo -and -not (Test-Path (Join-Path $repo '.git'))) {
        Write-Host "Encontre $repo pero no es un clon de git. Usare una copia nueva (no toco la tuya)."
        $repo = $null
    }
    if (-not $repo) {
        $repo = Join-Path $env:USERPROFILE 'Documents\DiavloCord-Installer'
        if (Test-Path (Join-Path $repo '.git')) {
            Write-Host "Usando $repo"
        } else {
            Paso "Clonando el repositorio en $repo"
            git clone $RepoUrl $repo
            if ($LASTEXITCODE -ne 0) { Fallo 'git clone fallo (red o carpeta ocupada).' }
        }
    }
    Write-Host "Repo: $repo" -ForegroundColor Cyan

    Paso 'git pull'
    git -C $repo pull --ff-only
    if ($LASTEXITCODE -ne 0) { Fallo 'git pull no pudo avanzar (cambios locales o sin red). No he tocado nada. Mira el mensaje de arriba.' }
    $commit = git -C $repo log -1 --format='%h %s'
    Write-Host "Version: $commit" -ForegroundColor Green

    $rust     = Join-Path $repo 'phoenix\rust'
    $tauriDir = Join-Path $rust 'src-tauri'
    $exe      = Join-Path $tauriDir 'target\release\diavlocord-phoenix.exe'

    while (Get-Process -Name 'diavlocord-phoenix' -ErrorAction SilentlyContinue) {
        Write-Host 'DiavloCord Phoenix esta abierto. Cierralo (tambien en la bandeja) y pulsa Enter.' -ForegroundColor Yellow
        Read-Host | Out-Null
    }

    Paso 'Compilando (la primera vez tarda varios minutos; las siguientes, mucho menos)'
    Push-Location $rust
    cargo tauri --version *> $null
    if ($LASTEXITCODE -eq 0) {
        cargo tauri build --no-bundle
    } else {
        Write-Host 'No hay tauri-cli: compilo con cargo directamente.'
        Push-Location $tauriDir
        cargo build --release
        Pop-Location
    }
    $codigo = $LASTEXITCODE
    Pop-Location
    if ($codigo -ne 0) { Fallo 'La compilacion fallo. Copia el ultimo error de arriba y mandamelo.' }
    if (-not (Test-Path $exe)) { Fallo "No aparece $exe" }

    $info = Get-Item $exe
    Write-Host ('Listo: {0}  ({1:N1} MB, {2})' -f $info.FullName, ($info.Length / 1MB), $info.LastWriteTime) -ForegroundColor Green

    Paso 'Acceso directo en el Escritorio (clic derecho > Anclar a la barra de tareas)'
    $lnk = Join-Path ([Environment]::GetFolderPath('Desktop')) 'DiavloCord Phoenix.lnk'
    $ws = New-Object -ComObject WScript.Shell
    $s = $ws.CreateShortcut($lnk)
    $s.TargetPath = $exe
    $s.WorkingDirectory = Split-Path $exe
    $s.Description = 'DiavloCord Phoenix'
    $s.Save()
    Write-Host "Creado: $lnk"

    $ahorro = Join-Path ([Environment]::GetFolderPath('Desktop')) 'DiavloCord Phoenix (modo ahorro).cmd'
    $lineas = @('@echo off', 'rem Modo ahorro de RAM. Puede afectar a las camaras de otros: si fallan, usa el acceso directo normal.', 'set DIAVLO_LOWEND=1', ('start "" "' + $exe + '"'))
    Set-Content -Path $ahorro -Value $lineas -Encoding ASCII
    Write-Host "Creado: $ahorro"

    Paso 'Abriendo DiavloCord Phoenix'
    Start-Process $exe
    Salir 0
}
catch {
    Fallo $_.Exception.Message
}
