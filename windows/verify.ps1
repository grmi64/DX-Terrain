[CmdletBinding(DefaultParameterSetName='Folder')]
param(
    [Parameter(Mandatory, ParameterSetName='Folder')][string]$Folder,
    [Parameter(Mandatory, ParameterSetName='Install')][switch]$Install
)
$ErrorActionPreference = 'Stop'
function Assert-DXSignature([string]$Path) {
    $sig = Get-AuthenticodeSignature -LiteralPath $Path
    if ($sig.Status -ne 'Valid' -or !$sig.TimeStamperCertificate -or
        $sig.SignerCertificate.GetNameInfo('SimpleName', $false) -cne 'Gregory Miller') {
        throw "Invalid signature, publisher or timestamp for $Path ($($sig.Status))"
    }
    Write-Host "Verified Gregory Miller signature and timestamp on $Path"
}
if ($Install) {
    $setup = 'dist\DX-Terrain-Windows-x64-Setup.exe'
    Assert-DXSignature $setup
    $Folder = Join-Path $env:RUNNER_TEMP 'DXTerrainTest'
    $log = Join-Path $env:RUNNER_TEMP 'DXTerrainSetup.log'
    $process = Start-Process -FilePath $setup -ArgumentList "/VERYSILENT /SUPPRESSMSGBOXES /NORESTART /LOG=`"$log`" /DIR=`"$Folder`"" -Wait -PassThru
    if ($process.ExitCode -ne 0) { throw "Installation failed ($($process.ExitCode))" }
    if (!(Test-Path $log) -or (Select-String -Path $log -SimpleMatch 'Running [Run] section entry' -Quiet) -or
        (Get-Process -Name DXTerrain -ErrorAction SilentlyContinue)) {
        throw 'Could not verify silent installation without launching DX Terrain'
    }
    Write-Host 'Silent installation skipped application launch'
}
foreach ($file in 'DXTerrain.exe','DXTerrain.dll') {
    $path = Join-Path $Folder $file
    Assert-DXSignature $path
    if ($Install -and (Get-FileHash $path).Hash -ne (Get-FileHash "publish\$file").Hash) {
        throw "Installed file differs from signed payload ($file)"
    }
}
$page = Join-Path $Folder 'www/index.html'
$html = Get-Content -LiteralPath $page -Raw -Encoding utf8
foreach ($text in 'Credits and license','Developed by Gregory Miller, NY6C','DX Terrain Public License 1.0',"/archive/$env:GITHUB_SHA.zip") {
    if (!$html.Contains($text)) { throw "Missing in $page - $text" }
}
if ($Install) {
    if ((Get-FileHash $page).Hash -ne (Get-FileHash 'publish/www/index.html').Hash) {
        throw 'Installed HTML differs from the tested build'
    }
    $test = Start-Process -FilePath (Join-Path $Folder 'DXTerrain.exe') -ArgumentList '--self-test' -Wait -PassThru
    if ($test.ExitCode -ne 0) { throw 'Installed package self-test failed' }
    Write-Host 'Installed application self-test passed'
}
