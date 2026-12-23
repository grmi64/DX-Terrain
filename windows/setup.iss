[Setup]
AppName=DX Terrain
AppVersion=0.5.5
AppId=DXTerrain
DefaultDirName={localappdata}\Programs\DX Terrain
PrivilegesRequired=lowest
ArchitecturesAllowed=x64compatible
ArchitecturesInstallIn64BitMode=x64compatible
UninstallDisplayIcon={app}\DXTerrain.exe
SetupIconFile=Terrain.ico
OutputDir=..\dist
OutputBaseFilename=DX-Terrain-Windows-x64-Setup
Compression=lzma2/fast
SolidCompression=yes
[Files]
Source: "..\publish\*"; DestDir: "{app}"; Flags: ignoreversion recursesubdirs createallsubdirs
[Icons]
Name: "{userprograms}\DX Terrain"; Filename: "{app}\DXTerrain.exe"

[Run]
Filename: "{app}\DXTerrain.exe"; WorkingDir: "{app}"; Description: "Launch DX Terrain"; Flags: postinstall nowait skipifsilent
