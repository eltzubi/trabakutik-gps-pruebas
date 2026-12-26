"""El paso «Preparar la llave de firma» del flujo, ejecutado de verdad.

Antes (hasta el 2 dic 2026) el flujo creaba la llave la primera vez y la SUBIA
al repositorio publico: solo la contraseña la protegia. Ahora la llave nueva
viene del secreto FIRMA_P12_B64, vive solo en la maquina de compilacion y el
flujo no la crea ni la sube nunca. Desde el 22 dic 2026 (1.0.63) la llave antigua del
repositorio esta retirada: sin el secreto no se compila, aunque reaparezca el fichero.

Se extrae el script del paso, se ejecuta con keytool real y se comprueban los
tres casos. Hace falta keytool (JDK), que el flujo ya trae.
"""
import base64, os, re, shutil, subprocess, sys, tempfile
from pathlib import Path

RAIZ = Path(__file__).resolve().parents[1]
flujo = (RAIZ / '.github/workflows/android-apk.yml').read_text()
gradle = (RAIZ / 'android/app/build.gradle.kts').read_text()

# --- el texto del flujo --------------------------------------------------------
assert 'keytool -genkeypair' not in flujo, 'el flujo ya no crea la llave'
assert not re.search(r'git add\s+"?\$?\{?LLAVE|git add\s+\S*firma', flujo), 'y nunca la sube al repositorio'
assert 'FIRMA_P12_B64' in flujo and 'base64 -d' in flujo, 'la llave nueva sale del secreto'
assert 'FIRMA_P12=' in flujo and 'GITHUB_ENV' in flujo, 'y se la pasa a Gradle por una variable'
assert 'System.getenv("FIRMA_P12")' in gradle, 'Gradle lee esa variable'
pro = (RAIZ / '.github/workflows/pro-apk.yml').read_text()
for nombre, texto in (('gradle', gradle), ('android-apk', flujo), ('pro-apk', pro)):
    assert 'firma/trabakutik.p12' not in texto, nombre + ' no vuelve a la llave antigua del repositorio'
subidos = subprocess.run(['git', 'ls-files'], cwd=RAIZ, capture_output=True, text=True, check=True).stdout.splitlines()
assert not [f for f in subidos if f.lower().endswith(('.p12', '.jks', '.keystore', '.pfx'))], 'ninguna llave de firma en el repositorio'
# Dentro de android {} «java» es la extension de Gradle, no el paquete: java.io.File(...) no compila
# («Unresolved reference: io», roto el APK en f1a8050). Se importa y se usa File a secas.
assert 'isDebuggable = false' in gradle.split(' if (pro) {\n  defaultConfig')[0], 'la publica tampoco sale depurable (fuera del if de la Pro)'
assert gradle.lstrip().startswith('import java.io.File'), 'build.gradle.kts importa java.io.File al principio'
assert 'java.io.File(' not in gradle, 'y no usa java.io.File(...) cualificado dentro del bloque android'

# --- el script del paso, de verdad -----------------------------------------------
a = flujo.index('- name: Preparar la llave de firma')
r = flujo.index('run: |\n', a) + len('run: |\n')
fin = flujo.index('- name: Compilar APK de prueba', r)
cuerpo = '\n'.join(l[10:] if l.startswith(' ' * 10) else l.strip() for l in flujo[r:fin].split('\n'))


def llave(clave, destino):
    subprocess.run(['keytool', '-genkeypair', '-keystore', str(destino), '-storetype', 'PKCS12', '-storepass', clave,
                    '-keypass', clave, '-alias', 'trabakutik', '-keyalg', 'RSA', '-keysize', '2048',
                    '-validity', '100', '-dname', 'CN=prueba'], check=True, capture_output=True)


def corre(entorno, repo):
    tmp = Path(tempfile.mkdtemp())
    (tmp / 'env').write_text('')
    e = {**os.environ, 'RUNNER_TEMP': str(tmp), 'GITHUB_ENV': str(tmp / 'env'), **entorno}
    p = subprocess.run(['bash', '-e', '-c', cuerpo], cwd=repo, env=e, capture_output=True, text=True)
    return p, tmp


with tempfile.TemporaryDirectory() as t:
    t = Path(t)
    # 1. Con el secreto nuevo: se decodifica a la carpeta temporal, no hay git y no se toca el repositorio.
    nuevo = t / 'nuevo.p12'
    llave('clave-nueva-1234', nuevo)
    repo1 = t / 'repo1'; repo1.mkdir()
    p, tmp = corre({'FIRMA_CLAVE': 'clave-nueva-1234', 'FIRMA_P12_B64': base64.b64encode(nuevo.read_bytes()).decode()}, repo1)
    assert p.returncode == 0, 'con el secreto nuevo debe pasar: ' + p.stderr[-400:]
    assert (tmp / 'trabakutik.p12').exists() and 'FIRMA_P12=' + str(tmp / 'trabakutik.p12') in (tmp / 'env').read_text(), 'FIRMA_P12 apunta a la llave temporal'
    assert (tmp / 'llave.der').exists(), 'y exporta el certificado para comprobar el APK'
    assert not (repo1 / 'firma').exists() and list(repo1.iterdir()) == [], 'el repositorio queda intacto: la llave no se escribe en el'
    # 2. Con el secreto nuevo pero la contraseña equivocada: para con un mensaje claro.
    p, _ = corre({'FIRMA_CLAVE': 'otra', 'FIRMA_P12_B64': base64.b64encode(nuevo.read_bytes()).decode()}, repo1)
    assert p.returncode != 0 and 'no abre' in (p.stdout + p.stderr), 'una contraseña que no abre la llave para el flujo con aviso claro'
    # 3. Sin secreto nuevo y SIN llave antigua: no la crea, para y dice como hacerla.
    repo3 = t / 'repo3'; repo3.mkdir()
    p, _ = corre({'FIRMA_CLAVE': 'x', 'FIRMA_P12_B64': ''}, repo3)
    assert p.returncode != 0 and 'crea-llave-firma' in (p.stdout + p.stderr), 'sin ninguna llave no la inventa: dice que se cree con el script'
    assert not (repo3 / 'firma').exists(), 'y no deja nada en el repositorio'
    # 4. Sin secreto pero con una llave en el repositorio: tampoco se usa, para.
    repo4 = t / 'repo4'; (repo4 / 'firma').mkdir(parents=True)
    llave('clave-vieja-1234', repo4 / 'firma' / 'trabakutik.p12')
    p, tmp = corre({'FIRMA_CLAVE': 'clave-vieja-1234', 'FIRMA_P12_B64': ''}, repo4)
    assert p.returncode != 0 and 'FIRMA_P12=' not in (tmp / 'env').read_text(), 'la llave antigua no se usa aunque este en el repositorio'
print('OK firma_flujo')
