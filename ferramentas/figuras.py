"""Fatia as folhas de figuras da fazenda (grades sobre fundo magenta) em imagens/fazenda
e grava as medidas em js/figuras.js.

Uso, na pasta do projeto: python ferramentas/figuras.py
Requer as bibliotecas Pillow e NumPy.
"""
import json
import re
from pathlib import Path

import numpy as np
from PIL import Image, ImageFilter

from quadros import caixa, recortar

# Cada folha: arquivo, colunas, pontos por célula na saída e nomes na ordem de leitura.
CULTURAS = ['cenoura', 'trigo', 'milho', 'batata', 'tomate', 'morango', 'girassol', 'abobora']
FOLHAS = [
    ('folha-maduras.jpg', 3, 256, ['planta-' + c for c in CULTURAS] + ['muda']),
    ('folha-brotos.jpg', 3, 256, ['broto-' + c for c in CULTURAS] + ['brotinhos']),
    ('folha-enfeites.jpg', 3, 256, ['flor', 'arvore', 'pinheiro', 'lanterna', 'barraca', 'fonte', 'estatua', 'casa', 'cerca']),
    ('folha-construcoes.jpg', 3, 256, ['torre', 'canhao', 'colmeia', 'horta', 'quiosque', 'livraria', 'escola', 'museu', 'foguete']),
    ('folha-icones.jpg', 4, 128, ['item-' + n for n in CULTURAS + ['ovo', 'leite', 'la', 'mel', 'adubo', 'agua', 'folha', 'brilho']]),
]
# Figuras de que só se aproveita o desenho principal: saem sobras e fumaça que invadem a célula
# (a fumaça é desenhada pelo próprio site, em movimento).
SO_PRINCIPAL = {'torre', 'casa', 'barraca', 'museu', 'quiosque', 'item-morango'}
# Restos rosados a apagar (fumaça de chaminé e halo de luz): parte de cima da figura afetada
# e diferença mínima de magenta.
ROSADO = {'casa': (0.22, 8), 'museu': (0.22, 8), 'lanterna': (1.0, 20)}
# Figuras cujas partes soltas e pequenas viram uma figura própria, animada à parte.
SEPARAR = {'colmeia': 'abelhinha'}
# Retratos para as listas, tirados do primeiro quadro das folhas de animação ou de poses.
RETRATOS = {'galinha': 'anim', 'vaca': 'anim', 'ovelha': 'anim', 'chacal': 'anim'}

raiz = Path(__file__).resolve().parent.parent


def partes(mascara):
    """Separa a máscara em regiões ligadas (em meia resolução), da maior para a menor."""
    m = mascara[::2, ::2].copy()
    altura, largura = m.shape
    achadas = []
    for y0, x0 in zip(*np.nonzero(m)):
        if not m[y0, x0]:
            continue
        m[y0, x0] = False
        pilha, pontos = [(y0, x0)], []
        while pilha:
            y, x = pilha.pop()
            pontos.append((y, x))
            for j in range(max(0, y - 2), min(altura, y + 3)):
                for i in range(max(0, x - 2), min(largura, x + 3)):
                    if m[j, i]:
                        m[j, i] = False
                        pilha.append((j, i))
        regiao = np.zeros((altura, largura), bool)
        regiao[tuple(np.array(pontos).T)] = True
        achadas.append((len(pontos), np.kron(regiao, np.ones((2, 2), bool))))
    return [r for _, r in sorted(achadas, key=lambda a: -a[0])]


def gravar(nome, desenho, celula, saida, medidas):
    x0, y0, x1, y1 = caixa(desenho)
    recorte = Image.fromarray(desenho).crop((max(0, x0 - 4), max(0, y0 - 4), x1 + 4, y1 + 4))
    escala = saida / celula
    w, h = round(recorte.width * escala), round(recorte.height * escala)
    destino = raiz / 'imagens' / 'fazenda' / (nome + '.webp')
    recorte.convert('RGBa').resize((w, h), Image.LANCZOS).convert('RGBA').save(destino, 'WEBP', quality=90, method=6)
    # Largura e altura em centésimos da célula, para manter a proporção entre as figuras.
    medidas[nome] = [round(recorte.width * 100 / celula), round(recorte.height * 100 / celula)]
    return destino.stat().st_size


def montar():
    (raiz / 'imagens' / 'fazenda').mkdir(exist_ok=True)
    medidas, total = {}, 0
    for arquivo, colunas, saida, nomes in FOLHAS:
        folha = np.array(Image.open(raiz / 'imagens' / 'originais' / arquivo).convert('RGB'))
        lado = folha.shape[0] / colunas
        for n, nome in enumerate(nomes):
            x, y = round((n % colunas) * lado), round((n // colunas) * lado)
            desenho = recortar(folha[y:round(y + lado), x:round(x + lado)])
            if nome in SO_PRINCIPAL or nome in SEPARAR:
                regioes = partes(desenho[..., 3] > 128)
                recortes = [r[:desenho.shape[0], :desenho.shape[1]] for r in regioes[:2]]
                if nome in SEPARAR:
                    solta = desenho.copy()
                    solta[..., 3] = np.where(recortes[1], desenho[..., 3], 0)
                    total += gravar(SEPARAR[nome], solta, lado, saida, medidas)
                # A borda suave fica em volta da região, por isso a máscara é alargada.
                larga = np.array(Image.fromarray(recortes[0]).filter(ImageFilter.MaxFilter(7)))
                desenho[..., 3] = np.where(larga, desenho[..., 3], 0)
            if nome in ROSADO:
                parte, minimo = ROSADO[nome]
                _, topo, _, base = caixa(desenho)
                r, g, b = (desenho[..., i].astype(np.int32) for i in range(3))
                rosa = np.minimum(r, b) - g > minimo
                rosa[topo + int((base - topo) * parte):] = False
                desenho[rosa, 3] = 0
            total += gravar(nome, desenho, lado, saida, medidas)
    for nome, tipo in RETRATOS.items():
        script = (raiz / 'js' / ('animacoes.js' if tipo == 'anim' else 'poses.js')).read_text(encoding='utf-8')
        m = json.loads(re.search(r'= (\{.*\});', script).group(1))[nome]
        quadro = Image.open(raiz / 'imagens' / (nome + '-' + tipo + '.webp')).convert('RGBA').crop((0, 0, m['l'], m['a']))
        lado = max(m['l'], m['a'])
        total += gravar(nome, np.array(quadro), lado, min(lado, 160), medidas)
    (raiz / 'js' / 'figuras.js').write_text(
        '/* Gerado por ferramentas/figuras.py: não editar à mão. */\nwindow.FIGURAS = ' + json.dumps(medidas) + ';\n', encoding='utf-8')
    print(len(medidas), 'figuras,', total, 'bytes')


if __name__ == '__main__':
    montar()
