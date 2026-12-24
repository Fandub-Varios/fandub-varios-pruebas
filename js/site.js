'use strict';
(()=>{
 const root=document.body.dataset.root, view=document.body.dataset.view, app=document.getElementById('app');
 const labels={en_emision:'En emisión',finalizados:'Finalizados',peliculas:'Películas',proximamente:'Próximamente'};
 const node=(tag,cls='',text='')=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text)n.textContent=text;return n;};
 const add=(parent,...children)=>{parent.append(...children.filter(Boolean));return parent;};
 const link=(text,url,cls='')=>{const a=node('a',cls,text);a.href=root+url;return a;};
 const external=(text,url)=>{const a=node('a','button secondary',text);a.href=url;a.target='_blank';a.rel='noopener noreferrer';return a;};
 const path=(p,e)=>'proyectos/'+p.id+'/'+(e?e.file:'SINOPSIS.html');
 const image=(url,alt,cls='')=>{const i=node('img',cls);i.src=root+url;i.alt=alt;i.loading='lazy';i.decoding='async';return i;};
 const badges=(p)=>add(node('div','genres'),...p.genres.map(g=>node('span','',g)));
 const published=(all,field)=>all.flatMap(p=>p.episodes.filter(e=>e[field]===true).map(e=>({p,e}))).sort((a,b)=>(b.e.fecha||'').localeCompare(a.e.fecha||''));
 const alphabetical=(list,dir='az')=>[...list].sort((a,b)=>(dir==='za'?-1:1)*a.title.localeCompare(b.title,'es',{sensitivity:'base'}));
 const heading=(text)=>node('h2','section-title',text);
 function card(p,e){
   const item=node('article','card'), pic=image(p.poster,'Portada de '+p.title,'poster');
   const media=node('div','poster-wrap');
   const count=p.capitulosTotales?String(p.episodes.filter(x=>/^CAPITUL/i.test(x.file)||p.tipoConteo==='OVAS'||p.status==='peliculas').length)+' / '+p.capitulosTotales+(p.tipoConteo?' '+p.tipoConteo:''):'';
   const badge=e?'ESTRENO':(p.status==='en_emision'?count:labels[p.status].toUpperCase());
   add(media,pic,node('span','status',badge));
   const body=add(node('div','card-body'),badges(p),node('h3','',p.title));
   if(e)add(body,node('p','muted',e.title));
   if(p.status!=='proximamente')add(item,add(link('',path(p,e),'card-link'),media,body));
   else add(item,media,body);
   return item;
 }
 function cards(list){return add(node('div','cards'),...list.map(x=>card(x.p||x,x.e)));}
 function sidebar(all,excluded=''){
   const side=node('aside','sidebar');
   for(const [name,rows] of [['Estrenos',published(all,'estreno')],['Nuevos capítulos',published(all,'nuevo')],['Más fandubs',alphabetical(all.filter(p=>p.status!=='proximamente'&&p.id!==excluded)).map(p=>({p}))]]){
    const section=add(node('section','side-block'),heading(name));
    if(!rows.length)add(section,node('p','muted','Todavía no hay publicaciones destacadas.'));
    for(const {p,e} of rows.slice(0,name==='Más fandubs'?7:5)){
     const a=link('',path(p,e),'side-item');
     add(a,image(p.poster,'','side-thumb'),add(node('div'),node('strong','',p.title),node('span','muted',e?e.title:labels[p.status])));
     section.append(a);
    }side.append(section);
   }return side;
 }
 function layout(content,all,excluded=''){return add(node('div','layout'),content,sidebar(all,excluded));}
 function home(all){
   const content=node('div');
   const featured=all.filter(p=>p.banner&&p.status!=='proximamente').sort((a,b)=>(a.bannerOrden||99)-(b.bannerOrden||99));
   if(featured.length){
    const carousel=node('section','hero-carousel'),hero=node('div','hero');
    carousel.setAttribute('aria-label','Proyectos destacados');
    carousel.setAttribute('aria-roledescription','carrusel');
    let index=0;
    const button=(name,cls,fn)=>{const b=node('button',cls,name);b.type='button';b.addEventListener('click',fn);return b;};
    const previous=button('‹','hero-arrow',()=>show(index-1));previous.setAttribute('aria-label','Banner anterior');
    const next=button('›','hero-arrow',()=>show(index+1));next.setAttribute('aria-label','Banner siguiente');
    previous.classList?.add('hero-prev');next.classList?.add('hero-next');
    previous.className='hero-arrow hero-prev';next.className='hero-arrow hero-next';
    function show(i){
     index=(i+featured.length)%featured.length;const p=featured[index];
     const e=p.bannerEpisodio?p.episodes.find(item=>item.file===p.bannerEpisodio):null;
     const im=image(p.banner,'Arte destacado de '+p.title,'hero-art');im.loading='eager';
     const title=p.bannerTitulo||p.title;
     const copyClass=title.length>28?'hero-copy hero-copy-long':'hero-copy';
     hero.replaceChildren(im,add(node('div',copyClass),node('span','eyebrow','DESTACADO'),node('h1','',title),node('p','',p.bannerSubtitulo||''),badges(p),link('Ver ahora',path(p,e),'button')));
     if(featured.length>1)hero.append(previous,next);
    }
    show(0);add(carousel,hero);app.append(carousel);
   }
   const news=published(all,'nuevo');
   add(content,heading('Nuevos capítulos'),news.length?cards(news):node('p','muted','No hay nuevos capítulos destacados.'),heading('Próximos estrenos'),cards(all.filter(p=>p.status==='proximamente')));
   app.append(layout(content,all));
 }
 function section(all){
   const list=all.filter(p=>p.status===view), content=node('section');
   const label=node('label','sort-label','Ordenar por '), select=node('select');select.setAttribute('aria-label','Orden de proyectos');
   for(const [v,t] of [['def','Orden definido'],['az','A–Z'],['za','Z–A']]){const o=node('option','',t);o.value=v;select.append(o);}
   label.append(select);
   const bar=add(node('div','section-bar'),heading(labels[view]),label), grid=node('div');
   const refresh=()=>grid.replaceChildren(cards(select.value==='def'?list:alphabetical(list,select.value)));
   select.addEventListener('change',refresh);refresh();add(content,bar,grid);app.append(layout(content,all));
 }
 function crumbs(p,ep){return add(node('nav','crumbs'),link('Inicio','index.html'),node('span','','/'),link(labels[p.status],'proyectos/'+p.status+'.html'),node('span','','/'),ep?link(p.title,path(p)):node('span','',p.title),ep?node('span','','/'):null,ep?node('span','',ep.title):null);}
 function project(all,p){
   app.append(crumbs(p));const content=node('section');
   const details=add(node('div','project-intro'),image(p.poster,'Portada de '+p.title,'detail-poster'),add(node('div'),node('span','eyebrow',labels[p.status]),node('h1','',p.title),badges(p),node('p','synopsis',p.synopsis||'Información próximamente.')));
   const right=details.lastChild;
   if(p.credits.length)add(right,add(node('ul','credits'),...p.credits.map(x=>node('li','',x))));
   if(p.trailer)add(right,external('Ver tráiler',p.trailer));
   add(content,details,heading(p.status==='peliculas'?'Película':'Capítulos disponibles'));
   const eps=node('div','episode-list');
   for(const e of p.episodes)add(eps,add(link('',path(p,e),'episode-row'),node('span','',e.title),node('span','muted',e.servers.length?'Ver opciones →':'Sin servidor registrado')));
   add(content,eps);app.append(layout(content,all,p.id));
 }
 function episode(all,p,e){
   app.append(crumbs(p,e)); const content=node('section','watch');
   add(content,node('span','eyebrow',p.title),node('h1','',e.title),heading('Servidores'));
   const buttons=node('div','server-buttons'), player=add(node('div','player'),node('p','',e.servers.length?'Selecciona un servidor para cargar el reproductor externo.':'No hay servidores registrados para este capítulo.'));
   const status=node('p','muted','Disponibilidad de servidores externos no verificada.');
   add(content,buttons,player,status);
   e.servers.forEach((s,i)=>{
    const b=node('button','button secondary','Opción '+(i+1));b.type='button';b.setAttribute('aria-pressed','false');
    b.addEventListener('click',()=>{
      for(const other of buttons.children)other.setAttribute('aria-pressed','false');
      b.setAttribute('aria-pressed','true');
      const f=node('iframe');f.title=p.title+' — '+e.title+' — Opción '+(i+1);f.loading='lazy';f.allowFullscreen=true;f.referrerPolicy='strict-origin-when-cross-origin';f.src=s.url;player.replaceChildren(f);
      status.textContent='Servidor seleccionado: Opción '+(i+1)+'. Si no funciona, elige otra opción.';
    });buttons.append(b);
   });
   const idx=p.episodes.indexOf(e), prev=p.episodes[idx-1], next=p.episodes[idx+1];
   add(content,add(node('nav','episode-nav'),prev?link('← Anterior',path(p,prev),'button secondary'):null,link('Listado de capítulos',path(p),'button'),next?link('Siguiente →',path(p,next),'button secondary'):null));
   app.append(content);
   if(window.FVCommunity)window.FVCommunity.comments(content,p.id+'/'+e.file);
 }
 function about(){
   const section=add(node('section','about'),
    node('span','eyebrow','Nuestra historia'),
    node('h1','','Quiénes somos'),
    node('p','','Fandub Varios nació en 2017 de una inquietud sencilla: disfrutar una historia en nuestro idioma y descubrir qué podíamos crear a través de las voces. Lo que comenzó como una afición personal se convirtió, poco a poco, en un espacio de encuentro para quienes compartían la pasión por el doblaje.'),
    heading('El comienzo de una idea'),
    node('p','','En 2017, su fundador, hoy conocido como Yorokobi, empezó a explorar el anime de temporada. Entre las recomendaciones que recibió, descubrió Tsuki ga Kirei, una historia de romance tierna y pausada que despertó su interés. Quiso verla en español, pero no encontró un doblaje disponible.'),
    node('p','','Tiempo después, al ver Digimon Adventure tri. con voces distintas, descubrió el mundo del fandub: aficionados que, desde sus hogares, podían interpretar personajes y trabajar en sus propias versiones. Aquella experiencia le abrió una puerta hacia una actividad que hasta entonces desconocía.'),
    node('p','','Comenzó a aprender mediante tutoriales y sus primeras prácticas en Adobe Audition. Buscó colaboradores en grupos de Facebook y así nació el primer proyecto de Fandub Varios: Tsuki ga Kirei.'),
    heading('Perseverancia y evolución'),
    node('p','','El camino no fue sencillo. Durante el primer mes de reconstrucción del proyecto, una falla en su computadora provocó la pérdida del trabajo realizado. La frustración dio lugar a una pausa, pero no al final de la idea.'),
    node('p','','Con una computadora prestada por su hermano menor y pocas horas disponibles, retomó el proyecto. En el proceso conoció a más personas que compartían su entusiasmo. Lo que había empezado como una iniciativa individual comenzó a crecer gracias al esfuerzo y la colaboración.'),
    heading('De Fandub Varios a Yorokobi'),
    node('p','','En sus primeros años, el fundador se presentaba individualmente como Fandub Varios. Incluso saludaba a sus seguidores con una frase cercana: «Hola, soy tu amigo Fandub Varios». Con el crecimiento del proyecto y la incorporación de otras personas, aquel nombre dejó de representar únicamente a su creador y pasó a identificar a una comunidad de la que todos formaban parte.'),
    node('p','','Así surgió la necesidad de una identidad individual. Una amiga le aconsejó elegir una característica propia y traducirla a otro idioma. Su carácter alegre y su afición por el anime lo llevaron a escoger la palabra alegría en japonés: Yorokobi. Desde entonces, Yorokobi identifica al fundador, mientras que Fandub Varios representa al grupo y su trabajo colectivo.'),
    heading('Nuestra identidad y misión'),
    node('p','','Hoy, Fandub Varios es un grupo de doblaje aficionado en español latino que apuesta por la interpretación humana. Buscamos compartir historias en nuestro idioma, fortalecer el aprendizaje colaborativo y desarrollar cada proyecto con dedicación, desde la actuación de voz hasta la dirección, respetando la personalidad y las emociones de los personajes.'),
    heading('Proyectos y alianzas'),
    node('p','','Desarrollamos proyectos propios y colaboramos con otros equipos mediante alianzas de producción y distribución. Estas experiencias nos permiten compartir distintas propuestas creativas, aprender unos de otros y acercar el trabajo del fandoblaje a una comunidad más amplia.'),
    heading('Una comunidad que comparte historias'),
    node('p','','Fandub Varios existe gracias a quienes disfrutan del doblaje y acompañan nuestras iniciativas. Esta página reúne nuestros proyectos en emisión, finalizados, películas y futuros estrenos. En nuestras redes sociales compartimos las novedades de cada proyecto y celebramos el esfuerzo creativo que hay detrás de las voces.'),
    node('p','','Gracias por acompañarnos y formar parte de esta historia.'),
    link('Explorar proyectos','proyectos/en_emision.html','button'));
   app.append(section);
 }
 // Dropdown keyboard friendly and close when focus moves away.
 const menus=[...document.querySelectorAll('.head details')];
 for(const menu of menus)menu.addEventListener('toggle',()=>{if(menu.open)for(const other of menus)if(other!==menu)other.open=false;});
 document.addEventListener('click',e=>{for(const m of menus)if(!m.contains(e.target))m.open=false;});
 document.addEventListener('keydown',e=>{if(e.key==='Escape')for(const m of menus){if(m.open)m.querySelector('summary').focus();m.open=false;}});
 if(view==='about'){app.replaceChildren();about();return;}
 if(view==='casting'||view==='admin'){app.replaceChildren();if(window.FVCommunity)window.FVCommunity[view](app,root);else app.append(node('p','','No se pudo cargar el módulo de comunidad.'));return;}
 try {
  const all=window.FANDUB_CATALOGO;
  if(!Array.isArray(all))throw Error('Catálogo ausente o inválido');
  app.replaceChildren();
  if(view==='home')home(all);else if(labels[view])section(all);
  else{const p=all.find(p=>p.id===document.body.dataset.project);
   if(!p)throw Error('Proyecto no disponible');
   if(view==='project')project(all,p);
   else{const e=p.episodes.find(e=>e.file===document.body.dataset.episode);if(!e)throw Error('Capítulo no disponible');episode(all,p,e);}
  }
 } catch(error) {app.replaceChildren(add(node('section','error'),node('h1','','No se pudo cargar el catálogo'),node('p','','Comprueba que hayas extraído todos los archivos y que data/catalogo.js esté dentro de la carpeta del sitio. Consulta LEEME.'),link('Volver al inicio','index.html','button')));}
})();
