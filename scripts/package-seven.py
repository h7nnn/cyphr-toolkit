"""Package a verified checkout after building, generating the register and running test:seven and test:cards."""
import hashlib
import json
import os
import subprocess
from pathlib import Path
from zipfile import ZIP_DEFLATED, ZipFile

root = Path(__file__).resolve().parents[1]
out = root / 'release'
proof = Path(os.environ.get('CYPHR_QA_PROOF', root / 'proof/core-seven')).resolve()
prefix = 'CYPHR-Toolkit-' + json.loads((root / 'package.json').read_text())['version']
web = out / (prefix + '-DEPLOY.zip')
full = out / (prefix + '.zip')
source = out / (prefix + '-Source.zip')
captures = sorted(proof.glob('[0-9][0-9]-*.png'))
if len(captures) != 12:
    raise SystemExit('Expected twelve verified captures from npm run test:seven')
with ZipFile(web, 'w', ZIP_DEFLATED, compresslevel=9) as archive:
    for path in sorted((root / 'dist').rglob('*')):
        if path.is_file():
            archive.write(path, path.relative_to(root / 'dist'))
    assert 'index.html' in archive.namelist() and archive.testzip() is None

# A clean tree can also be packaged from the staged index before publication.
tree = subprocess.check_output(['git', 'write-tree'], cwd=root, text=True).strip()
subprocess.run(['git', 'archive', '--format=zip', '--prefix=cyphr-toolkit/', '-o', str(source), tree],
               cwd=root, check=True)
items = [
    (root / 'START-HERE.md', 'START-HERE.md'),
    (root / 'CYPHR-Master-Prompt-v8.md', 'CYPHR-Master-Prompt-v8.md'),
    (out / 'CYPHR-53-Methods.md', 'CYPHR-53-Methods.md'),
    (out / 'CYPHR-Preview.html', 'CYPHR-Preview.html'),
    (out / 'CYPHR-GRATICULE.html', 'CYPHR-GRATICULE.html'),
    (source, source.name), (web, web.name),
    (root / 'LICENSE', 'LICENSE'), (root / 'CHANGELOG.md', 'CHANGELOG.md'),
]
items.extend((p, 'docs/' + p.name) for p in sorted((root / 'docs').glob('*.md')))
items.extend((p, 'Screens/' + p.name) for p in captures)
for name in ('golden-node', 'golden-portrait', 'chart-noir', 'table-square', 'study-noir'):
    path = root / 'proof/exports' / (name + '.png')
    if not path.is_file():
        raise SystemExit('Missing card from npm run test:cards: ' + name)
    items.append((path, 'Cards/' + path.name))
def digest(p):
    return hashlib.sha256(p.read_bytes()).hexdigest()
with ZipFile(full, 'w', ZIP_DEFLATED, compresslevel=9) as archive:
    for p, name in items:
        archive.write(p, name)
    archive.writestr('SHA256SUMS.txt', ''.join(digest(p) + '  ' + name + '\n' for p, name in items))
    assert archive.testzip() is None
for path in [full, source, web]:
    print(path.name, path.stat().st_size, digest(path))
