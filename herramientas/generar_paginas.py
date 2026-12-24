"""Regenera solo las páginas gestionadas por el catálogo. Python 3 sin dependencias."""
from pathlib import Path
from html import escape
import json
ROOT=Path(__file__).resolve().parents[1]
source=(ROOT/'data/catalogo.js').read_text(encoding='utf-8')
CAT=json.loads(source.split('window.FANDUB_CATALOGO = ',1)[1].strip().removesuffix(';'))
SOC=[('YouTube','https://www.youtube.com/c/fandubvariosfv'),('YouTube alternativo','https://www.youtube.com/channel/UCqZP8UJ80haDot_y__Y-_SQ'),('Facebook','https://www.facebook.com/FV2021'),('Instagram','https://www.instagram.com/fandubvarios'),('TikTok','https://www.tiktok.com/@fandubvarios')]
SECTIONS=[('en_emision','En emisión'),('finalizados','Finalizados'),('peliculas','Películas'),('proximamente','Próximamente')]
def write(rel,kind,title,project='',episode=''):
 path=ROOT/rel;path.parent.mkdir(parents=True,exist_ok=True)
 prefix='../'*(len(Path(rel).parts)-1)
 links=''.join(f'<li><a href="{prefix}proyectos/{k}.html">{n}</a></li>' for k,n in SECTIONS)
 social=''.join(f'<li><a href="{u}" target="_blank" rel="noopener noreferrer">{n}</a></li>' for n,u in SOC)
 slug=escape(project,quote=True); ep=escape(episode,quote=True)
 markup=f'''<!doctype html>
<html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="description" content="Fandub Varios | Doblaje aficionado en español latino"><title>{escape(title)} | Fandub Varios</title><link rel="icon" href="{prefix}img/logo-title.png"><link rel="stylesheet" href="{prefix}css/style.css"><script defer src="{prefix}data/catalogo.js"></script><script defer src="{prefix}js/supabase-config.js"></script><script defer src="{prefix}js/comunidad.js"></script><script defer src="{prefix}js/site.js"></script></head>
<body data-root="{prefix}" data-view="{kind}" data-project="{slug}" data-episode="{ep}">
<a class="skip" href="#contenido">Saltar al contenido</a>
<header class="site-header"><div class="wrap head"><a class="brand" href="{prefix}index.html"><img src="{prefix}img/Logos.png" alt="Fandub Varios" width="160" height="72"></a><nav aria-label="Menú principal"><a href="{prefix}index.html">Inicio</a><details><summary>Proyectos</summary><ul>{links}</ul></details><details><summary>Redes sociales</summary><ul>{social}</ul></details><a href="{prefix}quienes-somos.html">Quiénes somos</a><a href="{prefix}audiciones.html">Audiciones</a></nav></div></header>
<main id="contenido" class="wrap page"><noscript><p>Activa JavaScript para consultar el catálogo. Los enlaces del menú siguen disponibles.</p></noscript><div id="app" aria-live="polite"><p class="loading">Cargando catálogo…</p></div></main>
<footer><div class="wrap footer-inner"><a href="{prefix}index.html"><img src="{prefix}img/Logos.png" alt="Inicio de Fandub Varios" width="130" height="60"></a><p>Doblaje aficionado en español latino · Fandub Varios<br><small>Proyectos sin fines comerciales. Los derechos de las obras pertenecen a sus titulares.</small></p><a href="#contenido">Volver arriba ↑</a></div></footer></body></html>'''
 path.write_text(markup,encoding='utf-8')
write('index.html','home','Inicio')
write('quienes-somos.html','about','Quiénes somos')
write('audiciones.html','casting','Audiciones')
write('administracion.html','admin','Administración')
for k,n in SECTIONS:write(f'proyectos/{k}.html',k,n)
for p in CAT:
 if p['status']=='proximamente':continue
 write(f"proyectos/{p['id']}/SINOPSIS.html",'project',p['title'],p['id'])
 for e in p['episodes']:write(f"proyectos/{p['id']}/{e['file']}",'episode',p['title']+' · '+e['title'],p['id'],e['file'])
# Legacy root aliases, no fabricated content.
for old,new in [('inicio.html','index.html'),('quienes somos.html','quienes-somos.html')]:
 (ROOT/old).write_text(f'<!doctype html><html lang="es"><head><meta charset="utf-8"><meta http-equiv="refresh" content="0;url={new}"><link rel="canonical" href="{new}"><title>Fandub Varios</title></head><body><p><a href="{new}">Ir a la página actual</a></p></body></html>',encoding='utf-8')
print(f'Páginas de {len(CAT)} proyectos regeneradas.')
