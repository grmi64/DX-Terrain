#!/bin/bash
set -eu
cd "$(dirname "$0")"
d="DX Terrain.app/Contents"
python3 build.py
mkdir -p "$d/MacOS" "$d/Resources"
clang -arch arm64 -arch x86_64 -mmacosx-version-min=13.0 -fmodules-cache-path="$TMPDIR/ny6c-compiler" -fobjc-arc -O2 -framework Cocoa -framework WebKit Terrain.m -o "$d/MacOS/Terrain"
python3 - <<'PY'
from pathlib import Path
import plistlib
d=Path("DX Terrain.app/Contents")
(d/'Info.plist').write_bytes(plistlib.dumps(dict(CFBundleDisplayName="DX Terrain",CFBundleName="DX Terrain",CFBundleExecutable="Terrain",CFBundleIdentifier="com.ny6c.dxterrain",CFBundleIconFile="Terrain.icns",CFBundleShortVersionString="0.5.5",CFBundleVersion="10",CFBundlePackageType="APPL",LSMinimumSystemVersion="13.0",NSHighResolutionCapable=True,NSPrincipalClass="NSApplication")))
s=Path("DX-Terrain.html").read_text()
(d/'Resources/terrain.html').write_text(s)
PY
cp Terrain.icns "$d/Resources/"
codesign --force --sign - "DX Terrain.app"
codesign --verify --strict --verbose=2 "DX Terrain.app"
