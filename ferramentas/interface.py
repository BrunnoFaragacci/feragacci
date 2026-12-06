"""Fatia a folha de ícones da interface (grade 3x3 sobre fundo magenta) em imagens/interface.

Uso, na pasta do projeto: python ferramentas/interface.py
Requer as bibliotecas Pillow e NumPy.
"""
from pathlib import Path

import numpy as np
from PIL import Image

import quadros
from quadros import caixa, recortar

quadros.OPACO, quadros.VAZIO = 140, 220

raiz = Path(__file__).resolve().parent.parent
NOMES = ['nav-fazenda', 'nav-animais', 'nav-batalhar', 'nav-loja', 'hud-presente', 'hud-regar', 'hud-colher', 'hud-mapa', 'hud-construir']
LADO, UTIL = 160, 152


def main():
    folha = np.array(Image.open(raiz / 'imagens' / 'originais' / 'folha-interface.png').convert('RGB'))
    celula = folha.shape[0] / 3
    destino = raiz / 'imagens' / 'interface'
    destino.mkdir(exist_ok=True)
    total = 0
    for n, nome in enumerate(NOMES):
        x, y = round((n % 3) * celula), round((n // 3) * celula)
        desenho = recortar(folha[y:round(y + celula), x:round(x + celula)])
        x0, y0, x1, y1 = caixa(desenho)
        recorte = Image.fromarray(desenho).crop((max(0, x0 - 2), max(0, y0 - 2), x1 + 2, y1 + 2))
        escala = UTIL / max(recorte.size)
        recorte = recorte.convert('RGBa').resize(tuple(round(v * escala) for v in recorte.size), Image.LANCZOS).convert('RGBA')
        quadro = Image.new('RGBA', (LADO, LADO))
        quadro.paste(recorte, ((LADO - recorte.width) // 2, (LADO - recorte.height) // 2))
        arquivo = destino / (nome + '.webp')
        quadro.save(arquivo, 'WEBP', quality=90, method=6)
        total += arquivo.stat().st_size
    print(len(NOMES), 'ícones,', total // 1024, 'KB')


if __name__ == '__main__':
    main()
