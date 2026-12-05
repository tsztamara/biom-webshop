#!/usr/bin/env python3
"""Build and package three clean main commits. Never deploys to the live server."""
import argparse, datetime, hashlib, json, shutil, subprocess, zipfile
from pathlib import Path

parser = argparse.ArgumentParser()
parser.add_argument('--api', type=Path, required=True)
parser.add_argument('--admin', type=Path, required=True)
parser.add_argument('--output', type=Path, required=True)
a = parser.parse_args()
repos = {'webshop': Path(__file__).resolve().parents[1], 'api': a.api.resolve(), 'admin': a.admin.resolve()}
out = a.output.resolve()

def git(path, *args):
    return subprocess.check_output(['git', *args], cwd=path, text=True).strip()

def assert_clean():
    for name, path in repos.items():
        if git(path, 'branch', '--show-current') != 'main':
            raise SystemExit(f'{name}: only main may produce a release')
        if git(path, 'status', '--porcelain', '--untracked-files=normal'):
            raise SystemExit(f'{name}: uncommitted changes; commit and verify first')
        if path == out or path in out.parents:
            raise SystemExit('Output must be outside all source checkouts')

assert_clean()
if out.exists():
    raise SystemExit('Choose a new, empty release output path')
commits = {name: git(path, 'rev-parse', 'HEAD') for name, path in repos.items()}
metadata = {'sourceBranch': 'main', 'sourceCommits': commits, 'builtAtUtc': datetime.datetime.now(datetime.timezone.utc).isoformat(), 'liveDeployed': False}
for name, path in repos.items():
    # Install first with npm ci in each checkout. These builds do not load/copy production .env.
    subprocess.run(['npm', 'run', 'build' if name == 'api' else 'build:release'], cwd=path, check=True)
    subprocess.run(['npm', 'test', '--', '--runInBand'] if name == 'api' else ['npm', 'run', 'test:release'], cwd=path, check=True)
assert_clean()
if commits != {name: git(path, 'rev-parse', 'HEAD') for name, path in repos.items()}:
    raise SystemExit('Source commits changed while building')
out.mkdir(parents=True)
api = out / 'api'
api.mkdir()
for folder in ['dist', 'prisma']:
    shutil.copytree(repos['api']/folder, api/folder, ignore=shutil.ignore_patterns('*.tsbuildinfo'))
for file in ['package.json', 'package-lock.json']:
    shutil.copy2(repos['api']/file, api/file)
for folder in ['@prisma', '.prisma']:
    shutil.copytree(repos['api']/'node_modules'/folder, api/'node_modules'/folder)
# Normalize flat Nest output to the production start:prod / Passenger entry.
# Copy the whole module tree, not only main.js, so relative imports stay current.
if not (api/'dist/src/main.js').is_file():
    if not (repos['api']/'dist/main.js').is_file():
        raise SystemExit('Missing compiled API entry point')
    shutil.copytree(repos['api']/'dist', api/'dist/src', ignore=shutil.ignore_patterns('*.tsbuildinfo'))
(api/'dist/main.js').write_text("require('./src/main.js');\n")
for required in ['dist/src/main.js', 'dist/src/app.module.js', 'dist/src/workshops/gift-cards.dto.js']:
    if not (api/required).is_file():
        raise SystemExit(f'Missing production module: {required}')

shutil.copytree(repos['webshop']/'dist/biom-webshop/browser', out/'weboldal')
shutil.copytree(repos['admin']/'dist/flour-inventory-admin/browser', out/'admin')
shutil.copytree(repos['api']/'deployment/sql', out/'sql')
for name in ['api', 'weboldal', 'admin']:
    folder = out/name
    (folder/'release-info.json').write_text(json.dumps(metadata, ensure_ascii=False, indent=2)+'\n')
    with zipfile.ZipFile(out/f'BIOM-{name.upper()}-MAIN.zip', 'w', zipfile.ZIP_DEFLATED, compresslevel=6) as archive:
        for file in sorted(folder.rglob('*')):
            if not file.is_file() or file.name == '.DS_Store':
                continue
            relative = file.relative_to(folder)
            if any(part == '.git' or part == '.env' or part.startswith('.env.') or part == 'uploads' for part in relative.parts):
                raise SystemExit(f'Private/local file in release: {relative}')
            archive.write(file, str(relative))
    with zipfile.ZipFile(out/f'BIOM-{name.upper()}-MAIN.zip') as archive:
        assert archive.testzip() is None
# Exact source archives are useful even when staging directories disappear.
for name, path in repos.items():
    subprocess.run(['git', 'archive', '--format=zip', '-o', str(out/f'FORRAS-{name.upper()}.zip'), commits[name]], cwd=path, check=True)
metadata['sha256'] = {file.name: hashlib.sha256(file.read_bytes()).hexdigest() for file in out.glob('*.zip')}
(out/'KIADAS-MANIFEST.json').write_text(json.dumps(metadata, ensure_ascii=False, indent=2)+'\n')
(out/'TELEPITES.txt').write_text('''BIOM – main commitokból készült kiadás

A három pontos commitazonosító a KIADAS-MANIFEST.json fájlban szerepel.
A csomag készítése nem módosította az éles oldalt.

1. Készíts mentést a jelenlegi fájlokról és az adatbázisról.
2. Ha a liszt-ajándékkártyás SQL még nem futott, phpMyAdminban a webshop
   adatbázisán futtasd az sql/flour-gift.sql fájlt. Ismételhető bővítés.
   A teljes régi migrációsort ne futtasd újra ellenőrizetlenül.
3. BIOM-API-MAIN.zip: az API gyökerébe (/home/yicefcxb/biom-api).
   A rejtett node_modules/.prisma mappa is szükséges. Indítófájl:
   dist/src/main.js. Ezután Node.js alkalmazás újraindítása.
4. BIOM-ADMIN-MAIN.zip: a weboldal admin mappájába.
5. BIOM-WEBOLDAL-MAIN.zip: a biomliszt.hu webgyökerébe, az index.html mellé.

A meglévő .env, uploads és adminadatok megmaradjanak. A csomag nem tartalmaz
éles jelszót, kulcsot vagy környezeti beállítást. Kosáremlékeztetők tiltva.
A fuvarozói automatizálás nincs benne. A működő MPL/GLS szállítás megmarad.

Frissítés után ellenőrizd a /release-info.json commitazonosítóit, az Egyéb
kategóriában az ajándékkártyákat, az adminos átutalás-jóváhagyást és a csak
lisztekre érvényes beváltást. Éles pénzmozgást a helyi tesztek nem végeztek.
A FORRAS-*.zip fájlok fejlesztői mentések; ezeket nem kell élesre feltölteni.
''')
print(out)
