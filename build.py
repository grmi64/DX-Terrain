import html, os, re
from pathlib import Path
s=Path('shell.html').read_text(encoding="utf-8")
for k,f in [('PLATFORM','platform'),('ENGINE','engine'),('UI','ui'),('DATA','terrain-data'),('SETUP','setup')]:
 s=s.replace(k+'_HERE',Path(f+'.js').read_text(encoding="utf-8"))
source = 'https://github.com/grmi64/DX-Terrain'
revision = os.environ.get('GITHUB_SHA', '')
if re.fullmatch('[0-9a-f]{40}', revision):
    source += '/archive/' + revision + '.zip'
s = s.replace('SOURCE_URL_HERE', source)
s = s.replace('LICENSE_HERE', html.escape(Path('LICENSE.md').read_text(encoding='utf-8'), quote=False))
Path('DX-Terrain.html').write_text(s, encoding="utf-8")
