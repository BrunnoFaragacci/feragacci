"""Transforma vídeos de fundo magenta em folhas de animação (imagens/<nome>-anim.webp)
e grava as medidas em js/animacoes.js.

Uso, na pasta do projeto: python ferramentas/quadros.py [nomes]
Sem nomes, refaz todas as folhas; com nomes, somente as indicadas, mantendo as demais.
Requer as bibliotecas Pillow e NumPy e o programa ffmpeg.
Os vídeos ficam em imagens/originais (fora do Git). Os trechos abaixo são em segundos.
"""
import json
import re
import subprocess
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageFilter

# Vídeos baixados do Gemini: o fundo sai rosado, com sombra no chão, e pede outro recorte.
FAZENDA = {'chave': 'rosa', 'corpo': 150, 'quadros_golpe': 24, 'aparar': False}
# Movimento fluido: mais quadros na caminhada e no golpe, com efeitos de corpo no duelo.
FLUIDO = {'fluido': True, 'quadros_golpe': 20}
VIDEOS = {
    'galo': {'arquivo': 'galo.mkv', 'andar': (5.4, 9.7), 'golpe': (10.2, 11.15)},
    # A lança passa do limite comum; o rastro branco do vídeo é apagado.
    'cabra': {'arquivo': 'cabra.mkv', 'andar': (4.5, 8.9), 'golpe': (9.75, 10.65), 'aparar_em': 47, 'rastro': True, **FLUIDO},
    'falcao': {'arquivo': 'falcao.mp4', 'andar': (0.4, 6.4), 'golpe': (7.1, 8.3), 'chave': 'rosa'},
    'touro': {'arquivo': 'touro.mp4', 'andar': (0.4, 5.8), 'golpe': (7.0, 8.3), 'chave': 'rosa'},
    # Aparências dos níveis 5, 10 e 15: o nome do animal seguido de 1, 2 ou 3.
    # Com lança na horizontal, o tamanho é medido pela altura, para o corpo não encolher.
    'galo-1': {'arquivo': 'galo-1.mp4', 'andar': (0.4, 6.4), 'golpe': (6.7, 8.3), 'chave': 'rosa', 'aparar': False, 'por_altura': True},
    'cabra-1': {'arquivo': 'cabra-1.mp4', 'andar': (0.4, 6.4), 'golpe': (7.8, 9.3), 'chave': 'rosa', 'aparar': False, 'por_altura': True, **FLUIDO},
    'falcao-1': {'arquivo': 'falcao-1.mp4', 'andar': (0.4, 6.2), 'golpe': (6.7, 8.1), 'chave': 'rosa', 'aparar': False},
    # Gravação da tela: o primeiro trecho vem depois de o vídeo começar a rodar.
    'touro-1': {'arquivo': 'touro-1.mkv', 'andar': (5.8, 12.0), 'golpe': (12.3, 13.8), 'chave': 'rosa', 'aparar': False, 'por_altura': True},
    'galo-2': {'arquivo': 'galo-2.mkv', 'andar': (3.2, 9.2), 'golpe': (10.4, 12.3), 'chave': 'rosa', 'aparar': False, 'por_altura': True},
    'cabra-2': {'arquivo': 'cabra-2.mkv', 'andar': (2.4, 9.4), 'golpe': (10.0, 12.4), 'chave': 'rosa', 'aparar': False, 'por_altura': True, **FLUIDO},
    'falcao-2': {'arquivo': 'falcao-2.mkv', 'andar': (3.2, 9.9), 'golpe': (10.4, 11.9), 'chave': 'rosa', 'aparar': False},
    'touro-2': {'arquivo': 'touro-2.mkv', 'andar': (2.0, 9.6), 'golpe': (10.0, 11.5), 'chave': 'rosa', 'aparar': False, 'por_altura': True},
    'galo-3': {'arquivo': 'galo-3.mkv', 'andar': (3.0, 10.0), 'golpe': (10.7, 12.8), 'chave': 'rosa', 'aparar': False, 'por_altura': True, 'limite_chave': 38},
    'cabra-3': {'arquivo': 'cabra-3.mkv', 'andar': (5.6, 12.2), 'golpe': (12.7, 14.9), 'chave': 'rosa', 'aparar': False, 'por_altura': True, **FLUIDO},
    'falcao-3': {'arquivo': 'falcao-3.mkv', 'andar': (6.0, 12.9), 'golpe': (13.5, 15.5), 'chave': 'rosa', 'aparar': False},
    'touro-3': {'arquivo': 'touro-3.mkv', 'andar': (2.4, 9.8), 'golpe': (10.2, 12.6), 'chave': 'rosa', 'aparar': False, 'por_altura': True},
    # Fusão entre o galo e o falcão.
    'galcao': {'arquivo': 'galcao.mkv', 'andar': (2.4, 9.4), 'golpe': (9.6, 11.2), 'chave': 'rosa', 'aparar': False, 'por_altura': True},
    # Harpia (Google Flow): o bater de asas do vídeo perde os braços, por isso o movimento é a pose parada.
    'harpia': {'arquivo': 'gaviao-real-2.mp4', 'andar': (0.0, 1.9), 'golpe': [(3.95, 4.75), (5.55, 5.9)], 'parado': 0.0, 'chave': 'rosa', 'aparar': False, **FLUIDO},
    # Boitatá (Google Flow): ondula no lugar e, no golpe, sopra fogo.
    'boitata': {'arquivo': 'boitata.mp4', 'andar': (0.0, 4.7), 'golpe': (4.85, 6.0), 'parado': 0.0, 'chave': 'rosa', 'aparar': False, 'corpo': 168, **FLUIDO},
    # Google Flow: o golpe junta trechos que saltam o risco da garra, o clarão na borda e o rastro rosado da espada.
    'onca': {'arquivo': 'onca.mp4', 'andar': (0.0, 4.0), 'golpe': [(4.5, 4.95), (5.07, 5.6)], 'parado': 0.0, 'chave': 'rosa', 'aparar': False, **FLUIDO},
    'jacare': {'arquivo': 'jacare.mp4', 'andar': (0.0, 4.0), 'golpe': (4.35, 5.45), 'parado': 0.0, 'chave': 'rosa', 'aparar': False, **FLUIDO},
    'mico': {'arquivo': 'mico.mp4', 'andar': (2.7, 3.95), 'golpe': [(4.2, 4.75), (5.4, 5.65)], 'parado': 3.73, 'chave': 'rosa', 'aparar': False, **FLUIDO},
    'guara': {'arquivo': 'lobo-guara.mp4', 'andar': (0.0, 4.0), 'golpe': [(4.55, 5.12), (5.33, 5.8)], 'parado': 0.0, 'chave': 'rosa', 'aparar': False, **FLUIDO},
    # Google Flow, seis Feramons de origens variadas. O Kraken ataca com o corpo; os humanoides com arma medem-se pela altura.
    'kraken': {'arquivo': 'kraken.mp4', 'andar': (0.0, 4.0), 'golpe': (4.2, 5.6), 'parado': 0.0, 'chave': 'rosa', 'aparar': False, **FLUIDO},
    'lobo': {'arquivo': 'lobo-tempestade.mp4', 'andar': (0.0, 4.0), 'golpe': (4.2, 5.5), 'parado': 0.0, 'chave': 'rosa', 'aparar': False, **FLUIDO},
    'tigre': {'arquivo': 'tigre.mp4', 'andar': (0.0, 4.0), 'golpe': (4.25, 6.0), 'parado': 0.0, 'chave': 'rosa', 'aparar': False, 'por_altura': True, **FLUIDO},
    'chacal': {'arquivo': 'chacal.mp4', 'andar': (0.0, 4.0), 'golpe': (4.5, 5.9), 'parado': 0.0, 'chave': 'rosa', 'aparar': False, 'por_altura': True, **FLUIDO},
    'golem': {'arquivo': 'golem.mp4', 'andar': (0.0, 4.0), 'golpe': (4.6, 6.0), 'parado': 0.0, 'chave': 'rosa', 'aparar': False, **FLUIDO},
    'komodo': {'arquivo': 'komodo.mp4', 'andar': (0.0, 4.0), 'golpe': (4.5, 5.9), 'parado': 0.0, 'chave': 'rosa', 'aparar': False, **FLUIDO},
    # Fazenda: o segundo trecho é a ação (ciscar, pastar, plantar), mostrada por inteiro.
    'galinha': {'arquivo': 'galinha.mp4', 'andar': (0.4, 6.5), 'golpe': (7.4, 9.0), **FAZENDA},
    'vaca': {'arquivo': 'vaca.mp4', 'andar': (0.4, 6.4), 'golpe': (7.0, 9.9), **FAZENDA},
    'ovelha': {'arquivo': 'ovelha.mp4', 'andar': (0.4, 6.4), 'golpe': (6.9, 9.5), **FAZENDA},
    'capi': {'arquivo': 'capi.mp4', 'andar': (0.4, 6.6), 'golpe': (7.1, 9.4), **FAZENDA},
    # Personagens da loja: no lugar da Capi, com os mesmos movimentos (andar e cavar).
    'astronauta': {'arquivo': 'astronauta.mkv', 'andar': (3.0, 8.7), 'golpe': (9.7, 12.3), **FAZENDA},
    # "parado": instante do quadro de espera, quando a ação não começa com o personagem em pé.
    'cavaleira': {'arquivo': 'cavaleira.mkv', 'andar': (1.4, 7.0), 'golpe': (7.8, 10.7), 'parado': 0.9, **FAZENDA},
}
CORPO = 180                 # maior lado do personagem na folha, em pontos
QUADROS_ANDAR, QUADROS_GOLPE = 16, 12
MAXIMO_FLUIDO = 30          # quadros da caminhada no movimento fluido
LARGURA_MAXIMA = 16383      # limite do formato WebP
OPACO, VAZIO = 60, 140      # intensidade de magenta (ver recortar.py)
FPS = 30

raiz = Path(__file__).resolve().parent.parent


def ler(caminho, inicio, fim):
    # O ffmpeg descreve o vídeo na saída de erro; dali vêm as dimensões.
    texto = subprocess.run(['ffmpeg', '-hide_banner', '-i', str(caminho)], capture_output=True, text=True, errors='replace').stderr
    largura, altura = map(int, re.search(r'Video:.*?, (\d{2,5})x(\d{2,5})', texto).groups())
    bruto = subprocess.run(
        ['ffmpeg', '-v', 'error', '-ss', str(inicio), '-t', str(fim - inicio), '-i', str(caminho),
         '-vf', 'fps=%d' % FPS, '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], capture_output=True, check=True).stdout
    return np.frombuffer(bruto, np.uint8).reshape(-1, altura, largura, 3)


def recortar(quadro, chave='magenta', limite=45):
    """Troca o fundo magenta por transparência e retira o reflexo das bordas.

    Na chave "rosa", vale a proporção de magenta em relação ao brilho: assim a sombra do chão,
    que é o mesmo tom mais escuro, sai junto com o fundo. Os contornos escuros permanecem.
    O limite é a proporção a partir da qual o ponto some; é reduzido quando o fundo sai avermelhado.
    """
    r, g, b = (quadro[..., i].astype(np.int32) for i in range(3))
    magenta = np.maximum(np.minimum(r, b) - g, 0)
    if chave == 'rosa':
        base = np.minimum(r, b)
        parte = np.where(base < 70, 0, magenta * 100 // np.maximum(base, 1))
        alfa = np.clip((limite - parte) * 255 // 20, 0, 255).astype(np.uint8)
    else:
        alfa = np.clip((VAZIO - magenta) * 255 // (VAZIO - OPACO), 0, 255).astype(np.uint8)
    borda = np.array(Image.fromarray(alfa).filter(ImageFilter.MinFilter(7))) < 250
    r = np.where(borda, r - magenta, r)
    b = np.where(borda, b - magenta, b)
    return np.dstack([np.clip(r, 0, 255), np.clip(g, 0, 255), np.clip(b, 0, 255), alfa]).astype(np.uint8)


def caixa(imagem):
    ys, xs = np.nonzero(imagem[..., 3] > 128)
    return xs.min(), ys.min(), xs.max() + 1, ys.max() + 1


def unir(caixas):
    c = np.array(caixas)
    return c[:, 0].min(), c[:, 1].min(), c[:, 2].max(), c[:, 3].max()


def achar_ciclo(quadros):
    """Escolhe o trecho com mais movimento cujo fim se parece com o começo, para repetir sem solavanco."""
    pequenos = quadros[:, ::4, ::4].astype(np.int16)
    melhor = None
    for tamanho in range(24, 64):
        for i in range(len(pequenos) - tamanho - 2):
            emenda = sum(np.abs(pequenos[i + k] - pequenos[i + tamanho + k]).mean() for k in range(3)) / 3
            amplitude = max(np.abs(pequenos[i + k] - pequenos[i]).mean() for k in range(4, tamanho, 3))
            nota = emenda / amplitude
            if melhor is None or nota < melhor[0]:
                melhor = (nota, i, tamanho)
    return melhor


def apagar_rastro(quadros, base):
    """Retira o risco claro de velocidade à frente do corpo, que ficaria cortado em linha reta."""
    corte = base[0] + (base[2] - base[0]) * 72 // 100
    for q in quadros:
        r, g, b = (q[:, corte:, i].astype(int) for i in range(3))
        rastro = ((r > 212) & (b > 212)) | ((r > 140) & (r - g > 28) & (b - g > 4)) | (q[:, corte:, 3] < 190)
        q[:, corte:, 3][rastro] = 0
        # Riscos finos que sobram além do corpo: some o que tem menos de 7 pontos de espessura.
        alfa = Image.fromarray(q[:, :, 3])
        grosso = np.array(alfa.filter(ImageFilter.MinFilter(7)).filter(ImageFilter.MaxFilter(7)))
        q[:, base[2]:, 3] = np.minimum(q[:, :, 3], grosso)[:, base[2]:]


def montar(nomes=()):
    medidas = {}
    destino_das_medidas = raiz / 'js' / 'animacoes.js'
    if nomes:
        medidas = json.loads(destino_das_medidas.read_text(encoding='utf-8').split('window.ANIMACOES = ')[1].strip().rstrip(';'))
    for nome, v in VIDEOS.items():
        if nomes and nome not in nomes:
            continue
        origem = raiz / 'imagens' / 'originais' / v['arquivo']
        caminhada = ler(origem, *v['andar'])
        chave, corpo, limite_chave = v.get('chave', 'magenta'), v.get('corpo', CORPO), v.get('limite_chave', 45)
        quadros_golpe = v.get('quadros_golpe', QUADROS_GOLPE)
        custo, inicio, tamanho = achar_ciclo(caminhada)
        quadros_andar = min(tamanho, MAXIMO_FLUIDO) if v.get('fluido') else QUADROS_ANDAR
        andar = [recortar(caminhada[inicio + round(k * tamanho / quadros_andar)], chave, limite_chave) for k in range(quadros_andar)]
        base = unir([caixa(q) for q in andar])
        largura_base = base[2] - base[0]

        # O golpe pode juntar mais de um trecho do vídeo, para saltar a pose parada no auge.
        trechos = v['golpe'] if isinstance(v['golpe'][0], tuple) else [v['golpe']]
        ataque = [recortar(q, chave, limite_chave) for t in trechos for q in ler(origem, *t)]
        # No golpe, o risco de velocidade muito além do corpo é aparado.
        if v.get('aparar', True):
            limite = base[2] + largura_base * v.get('aparar_em', 25) // 100
            for q in ataque:
                q[:, limite:, 3] = 0
        golpe = [ataque[round(k * (len(ataque) - 1) / (quadros_golpe - 1))] for k in range(quadros_golpe)]
        if v.get('rastro'):
            apagar_rastro(golpe, base)
        if 'parado' in v:
            golpe[0] = recortar(ler(origem, v['parado'], v['parado'] + 0.1)[0], chave, limite_chave)

        x0, y0, x1, y1 = unir([base] + [caixa(q) for q in golpe])
        x0, y0, x1, y1 = x0 - 4, max(0, y0 - 4), x1 + 4, y1 + 4
        altura_base = base[3] - base[1]
        escala = corpo / (altura_base if v.get('por_altura') else max(largura_base, altura_base))
        w, h = round((x1 - x0) * escala), round((y1 - y0) * escala)
        assert w * (quadros_andar + quadros_golpe) <= LARGURA_MAXIMA, 'folha larga demais: ' + nome
        folha = Image.new('RGBA', (w * (quadros_andar + quadros_golpe), h))
        for n, q in enumerate(andar + golpe):
            recorte = Image.fromarray(q).crop((x0, y0, x1, y1)).convert('RGBa')
            folha.paste(recorte.resize((w, h), Image.LANCZOS).convert('RGBA'), (n * w, 0))
        destino = raiz / 'imagens' / (nome + '-anim.webp')
        folha.save(destino, 'WEBP', quality=86, method=6)
        medidas[nome] = {
            'l': w, 'a': h, 'andar': quadros_andar, 'golpe': quadros_golpe, 'ciclo': round(tamanho * 1000 / FPS),
            'duracao': round(sum(fim - ini for ini, fim in trechos) * 1000),
            # Centro e pés do personagem dentro de cada quadro, e o tamanho do corpo.
            'x': round(((base[0] + base[2]) / 2 - x0) * escala), 'y': round((base[3] - y0) * escala), 'corpo': corpo,
        }
        if v.get('fluido'):
            medidas[nome]['fluido'] = True
        print(nome, 'ciclo de', tamanho, 'quadros, diferença', round(float(custo), 2), '| quadros no golpe', len(ataque),
              '| folha', folha.size, destino.stat().st_size, 'bytes')

    destino_das_medidas.write_text(
        '/* Gerado por ferramentas/quadros.py: não editar à mão. */\nwindow.ANIMACOES = ' + json.dumps(medidas) + ';\n', encoding='utf-8')


if __name__ == '__main__':
    montar(sys.argv[1:])
