"""Monta folhas de poses a partir de uma imagem com 4 poses em grade 2 x 2 e fundo magenta.

Uso, na pasta do projeto: python ferramentas/poses.py
Requer as bibliotecas Pillow e NumPy.
Grava imagens/<nome>-poses.webp (quadros lado a lado) e as medidas em js/poses.js.
"""
import json
from pathlib import Path

import numpy as np
from PIL import Image

from quadros import caixa, recortar, unir

# Poses na ordem: parado, parado com movimento, preparo do golpe e golpe.
# avanco: deslocamento à direita, em pontos do original; altura: distância dos pés ao chão.
# Nenhum personagem usa mais folha de poses; o chacal guardião usa a de animação.
FOLHAS = {
}
CORPO = 180                 # altura da primeira pose na folha, em pontos

raiz = Path(__file__).resolve().parent.parent


def encaixar(base, outra):
    """Deslocamento que melhor sobrepõe a segunda pose à primeira (o corpo não deve pular)."""
    a, b = base[::4, ::4, 3] > 128, outra[::4, ::4, 3] > 128
    melhor = max(((np.logical_and(a, np.roll(b, (dy, dx), (0, 1))).sum(), dx * 4, dy * 4)
                  for dy in range(-12, 13) for dx in range(-30, 31)))
    return melhor[1], melhor[2]


medidas = {}
for nome, f in FOLHAS.items():
    original = np.array(Image.open(raiz / 'imagens' / 'originais' / f['arquivo']).convert('RGB'))
    lado = original.shape[0] // 2
    cortes = [(0, lado, 2 * lado), (0, f.get('divisao', lado), 2 * lado)]
    poses = [recortar(original[j * lado:(j + 1) * lado, cortes[j][i]:cortes[j][i + 1]]) for j in range(2) for i in range(2)]
    # Posição de cada pose em um mesmo plano: pés da primeira em y = 0, centro em x = 0.
    x0, _, x1, y1 = caixa(poses[0])
    centro, chao = (x0 + x1) // 2, y1
    posicoes = []
    for n, pose in enumerate(poses):
        if f['avanco'][n] is None:
            dx, dy = encaixar(poses[0], pose)
            posicoes.append((dx - centro, dy - chao))
        else:
            c = caixa(pose)
            posicoes.append((f['avanco'][n] - (c[0] + c[2]) // 2, -f['altura'][n] - c[3]))
    limites = []
    for pose, (px, py) in zip(poses, posicoes):
        c = caixa(pose)
        limites.append((c[0] + px, c[1] + py, c[2] + px, c[3] + py))
    e, t, d, b = unir(limites)
    e, t, d, b = e - 4, t - 4, d + 4, b + 4
    topo = limites[0][1]
    escala = CORPO / -topo
    w, h = round((d - e) * escala), round((b - t) * escala)
    folha = Image.new('RGBA', (w * len(poses), h))
    for n, (pose, (px, py)) in enumerate(zip(poses, posicoes)):
        plano = Image.new('RGBA', (int(d - e), int(b - t)))
        plano.paste(Image.fromarray(pose), (int(px - e), int(py - t)))
        folha.paste(plano.convert('RGBa').resize((w, h), Image.LANCZOS).convert('RGBA'), (n * w, 0))
    destino = raiz / 'imagens' / (nome + '-poses.webp')
    folha.save(destino, 'WEBP', quality=90, method=6)
    medidas[nome] = {'l': w, 'a': h, 'n': len(poses), 'x': round(-e * escala), 'y': round(-t * escala), 'corpo': CORPO}
    print(nome, 'posições', [(int(x), int(y)) for x, y in posicoes], '| folha', folha.size, destino.stat().st_size, 'bytes')

(raiz / 'js' / 'poses.js').write_text(
    '/* Gerado por ferramentas/poses.py: não editar à mão. */\nwindow.POSES = ' + json.dumps(medidas) + ';\n', encoding='utf-8')
