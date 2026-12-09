"""Verify the two local distributions. The optional, pinned Atelier archive stays on disk."""
import argparse
import base64
import hashlib
import json
import re
from html.parser import HTMLParser
from pathlib import Path
from zipfile import ZipFile

ROOT = Path(__file__).resolve().parents[1]

def sha(data):
    return hashlib.sha256(data).hexdigest()

class Document(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=False)
        self.script = False
        self.scripts = []
        self.policy = ''
        self.external_scripts = []
    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if tag == 'meta' and a.get('http-equiv', '').lower() == 'content-security-policy':
            self.policy = a.get('content', '')
        if tag == 'script' and a.get('type') != 'text/plain':
            if 'src' in a:
                self.external_scripts.append(a['src'])
            else:
                self.scripts.append('')
                self.script = True
    def handle_endtag(self, tag):
        if tag == 'script':
            self.script = False
    def handle_data(self, data):
        if self.script:
            self.scripts[-1] += data

def run(archive=None):
    assets = {p.relative_to(ROOT).as_posix(): p.read_bytes()
              for p in sorted((ROOT / 'dist').rglob('*')) if p.is_file()}
    standalone = 'release/CYPHR-GRATICULE.html'
    assets[standalone] = (ROOT / standalone).read_bytes()
    fingerprints = {
        'private-key': rb'-----BEGIN (?:RSA |EC |OPENSSH |DSA )?PRIVATE KEY-----',
        'cloud-access-key': rb'\b(?:AKIA|ASIA)[A-Z0-9]{16}\b',
        'code-host-token': rb'\b(?:gh[pousr]_[A-Za-z0-9]{30,}|github_pat_[A-Za-z0-9_]{30,})',
        'model-provider-key': rb'\bsk-(?:proj-)?[A-Za-z0-9_-]{32,}\b',
        'database-url': rb'(?:postgres(?:ql)?|mongodb(?:\+srv)?|mysql)://[^\s"\'<>]{3,}',
        'slack-token': rb'\bxox[bpars]-[a-zA-Z0-9-]{10,}',
    }
    hits = [(name, label) for name, body in assets.items()
            for label, pattern in fingerprints.items() if re.search(pattern, body)]
    for name, body in assets.items():
        for token in re.findall(rb'eyJ[A-Za-z0-9_-]+\.(eyJ[A-Za-z0-9_-]+)\.[A-Za-z0-9_-]+', body):
            try:
                claims = json.loads(base64.urlsafe_b64decode(token + b'=' * (-len(token) % 4)))
            except (ValueError, UnicodeError):
                continue
            if isinstance(claims, dict) and claims.get('role') == 'service_role':
                hits.append((name, 'service-role-token'))
    if hits:
        raise ValueError('Review these asset names and credential classes locally: ' + str(hits))
    web, single = Document(), Document()
    web.feed(assets['dist/index.html'].decode())
    single.feed(assets[standalone].decode())
    assert web.external_scripts and not web.scripts and "script-src 'self'" in web.policy
    assert len(single.scripts) == 1 and not single.external_scripts
    digest = base64.b64encode(hashlib.sha256(single.scripts[0].encode()).digest()).decode()
    assert "script-src 'sha256-" + digest + "'" in single.policy and "connect-src https://api.kraken.com wss://ws.kraken.com wss://api.derivws.com" in single.policy.split("; ")
    assert "connect-src 'self' https://api.kraken.com wss://ws.kraken.com wss://api.derivws.com" in web.policy.split("; ")
    assert all("script-src-attr 'none'" in doc.policy for doc in [web, single])
    emblem = base64.b64encode(assets['dist/wireframe.webp'])
    assert b'data:image/webp;base64,' + emblem in assets[standalone], 'Standalone emblem differs from the public artwork'
    assert not any(k.endswith(('.map', '.bak')) for k in assets)
    result = {'filesChecked': len(assets), 'standaloneBytes': len(assets[standalone]),
              'standaloneSHA256': sha(assets[standalone]), 'credentialPatternMatches': 0,
              'standaloneScriptHashVerified': True, 'sameEmblemInBothEditions': True,
              'sourceMapsOrBackups': 0}
    if archive:
        with ZipFile(archive) as source:
            old = source.read('index.html')
        assert sha(old) == '2d1dd77c68c6a3d3a815aa97216aadbe9aaf1c94b673753665a65f9f63714b9e', 'Unknown Atelier source'
        fallback = re.search(rb"let TDKEY=.*?\|\|'([A-Za-z0-9_-]{32})'", old.splitlines()[761]).group(1)
        candidates = (fallback, base64.b64encode(fallback))
        assert not any(key in body for key in candidates for body in assets.values()), 'Archived fallback found in release'
        result['legacy'] = {'archiveSHA256': sha(Path(archive).read_bytes()), 'source': 'index.html:762',
                            'providerFallbackConfirmed': True, 'shippedFallbackMatches': 0,
                            'providerRevocation': 'unverified'}
    return result

if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--atelier', type=Path)
    args = parser.parse_args()
    print(json.dumps(run(args.atelier), indent=2))
