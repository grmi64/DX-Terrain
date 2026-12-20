from pathlib import Path
s=Path('shell.html').read_text(encoding="utf-8")
for k,f in [('PLATFORM','platform'),('ENGINE','engine'),('UI','ui'),('DATA','terrain-data'),('SETUP','setup')]:
 s=s.replace(k+'_HERE',Path(f+'.js').read_text(encoding="utf-8"))
Path('DX-Terrain.html').write_text(s, encoding="utf-8")
