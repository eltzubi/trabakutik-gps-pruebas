"""Texto de las fichas para leer sin cobertura. Solo se conserva texto plano."""
import json
import re
from html import unescape
import subprocess
import sys
import tempfile
from pathlib import Path
from html.parser import HTMLParser

ROOT = Path(__file__).resolve().parents[1]


class Relato(HTMLParser):
    def __init__(self):
        super().__init__()
        self.depth = 0
        self.text = None
        self.parrafos = []

    def handle_starttag(self, tag, attrs):
        if tag == 'div':
            if self.depth or 'body-copy' in dict(attrs).get('class', '').split():
                self.depth += 1
        if self.depth and tag in ('p', 'h3', 'li'):
            self.text = []
        if tag == 'br' and self.text is not None:
            self.text.append(' ')

    def handle_data(self, data):
        if self.text is not None:
            self.text.append(data)

    def handle_endtag(self, tag):
        if tag == 'div' and self.depth:
            self.depth -= 1
        if tag in ('p', 'h3', 'li') and self.text is not None:
            texto = ' '.join(''.join(self.text).split())
            if texto:
                self.parrafos.append(texto)
            self.text = None


def generar(src):
    catalogo = json.loads((ROOT/'data/rutas.json').read_text())
    relatos = {}
    for clave, ruta in catalogo['es'].items():
        idiomas = {}
        esfuerzo = None
        for lang, sufijo in [('es', ''), ('eu', '.eu')]:
            ficha = src / (clave + '_tail' + sufijo + '.html')
            if not ficha.is_file():
                continue
            parser = Relato()
            html = ficha.read_text()
            parser.feed(html)
            if lang == 'es':
                nivel = re.search(r'<span class="v">([^<]+)</span>\s*<span class="k">Esfuerzo</span>', html)
                if nivel:
                    esfuerzo = unescape(nivel.group(1)).strip()
            if parser.parrafos:
                idiomas[lang] = parser.parrafos
        if idiomas:
            idiomas['titulos'] = {lang: catalogo[lang][clave]['n'] for lang in idiomas}
            if esfuerzo:
                idiomas['esfuerzo'] = esfuerzo
            relatos[ruta['h']] = idiomas
    destino = ROOT/'data/descripciones.json'
    if destino.exists():
        anterior = json.loads(destino.read_text())
        for href, idiomas in anterior.items():
            if href in {r['h'] for r in catalogo['es'].values()}:
                relatos[href] = {**idiomas, **relatos.get(href, {})}
    if not relatos:
        raise ValueError('No se encontraron relatos')
    destino.write_text(json.dumps(relatos, ensure_ascii=False, indent=1)+'\n')
    print(len(relatos), 'rutas con descripción')


if __name__ == '__main__':
    if len(sys.argv)>1:
        generar(Path(sys.argv[1]))
    else:
        with tempfile.TemporaryDirectory() as tmp:
            subprocess.run(['git','clone','-q','--depth=1','--filter=blob:none','--no-checkout',
                            'https://github.com/eltzubi/Rutas-Mallabia.git',tmp],check=True,timeout=90)
            subprocess.run(['git','restore','--source=HEAD','--worktree','--','src/*_tail*.html'],
                           cwd=tmp,check=True,timeout=120)
            generar(Path(tmp)/'src')
