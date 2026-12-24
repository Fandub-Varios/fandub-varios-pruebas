'use strict';
(()=>{
const C=window.FV_SUPABASE||{}, base=(C.url||'').trim().replace(/\/$/,'');
let configured=false;
try{const u=new URL(base);configured=u.protocol==='https:'&&!!C.key&&(C.key.startsWith('sb_publishable_')||C.key.split('.').length===3);if(C.key.split('.').length===3){const payload=JSON.parse(atob(C.key.split('.')[1].replace(/-/g,'+').replace(/_/g,'/')));configured=configured&&payload.role==='anon';}}catch{}
const el=(tag,text='',cls='')=>{const x=document.createElement(tag);if(text)x.textContent=text;if(cls)x.className=cls;return x;};
const add=(x,...rest)=>{x.append(...rest.filter(Boolean));return x;};
const btn=(text,fn,cls='button secondary')=>{const b=el('button',text,cls);b.type='button';b.addEventListener('click',fn);return b;};
const block=(title)=>add(el('section','','community'),el('h2',title,'section-title'));
const message=(text)=>{const m=el('p',text,'community-status');m.setAttribute('role','status');return m;};
const field=(label,control)=>add(el('label','','community-field'),el('span',label),control);
const input=(type,max,required=true)=>{const e=el('input');e.type=type;e.maxLength=max;e.required=required;return e;};
const area=(max)=>{const e=el('textarea');e.required=true;e.maxLength=max;e.rows=4;return e;};
const option=(v,t)=>{const e=el('option',t);e.value=v;return e;};
const formatDate=(v)=>{const d=new Date(v);return Number.isNaN(d.getTime())?'':d.toLocaleDateString('es');};
const fieldset=(legend,...children)=>add(el('fieldset','','community-form'),el('legend',legend),...children);
const storage=(k,v)=>{try{if(v===undefined)return JSON.parse(sessionStorage.getItem(k)||'null');if(v===null)sessionStorage.removeItem(k);else sessionStorage.setItem(k,JSON.stringify(v));}catch{}};
let guest=storage('fv_guest'),staff=storage('fv_staff');
async function request(path,{method='GET',data,token,headers={}}={}){
 if(!configured)throw Error('Servicio no configurado');
 const h={apikey:C.key,'Content-Type':'application/json',...headers};if(token)h.Authorization='Bearer '+token;else if(C.key.startsWith('eyJ'))h.Authorization='Bearer '+C.key;
 const r=await fetch(base+path,{method,headers:h,body:data===undefined?undefined:JSON.stringify(data),referrerPolicy:'no-referrer'});
 const t=await r.text();let value;try{value=JSON.parse(t)}catch{value=t;}
 if(!r.ok)throw Error(typeof value==='object'&&value&&(value.message||value.msg||value.error_description)||'No fue posible completar la solicitud.');
 return value;
}
const save=(mode,s)=>{if(s&&!s.expires_at&&s.expires_in)s.expires_at=Date.now()/1000+s.expires_in;if(mode==='guest')guest=s;else staff=s;storage('fv_'+mode,s);return s;};
async function token(mode,create=false){
 let s=mode==='guest'?guest:staff;
 if(s&&s.access_token&&s.expires_at>Date.now()/1000+45)return s.access_token;
 if(s&&s.refresh_token)try{s=await request('/auth/v1/token?grant_type=refresh_token',{method:'POST',data:{refresh_token:s.refresh_token}});save(mode,s);return s.access_token;}catch{save(mode,null);}
 if(mode==='guest'&&create){s=await request('/auth/v1/signup',{method:'POST',data:{data:{}}});if(!s.access_token)throw Error('La sesión anónima no está habilitada.');save(mode,s);return s.access_token;}
 return undefined;
}
async function rpc(name,data,mode='guest',create=false){return request('/rest/v1/rpc/'+name,{method:'POST',data,token:await token(mode,create)});}
const query=(table,params={})=>'/rest/v1/'+table+'?'+new URLSearchParams(params).toString();
const cols='id,episode_key,parent_id,alias,body,created_at,hidden';
function unavailable(panel){add(panel,message('La comunidad aún no está conectada. Los contenidos del sitio siguen disponibles; los comentarios y audiciones estarán disponibles al configurar el servicio.'),el('p','Por ahora no puedes enviar información.','muted'));}
function formButton(form,text){const b=el('button',text,'button');b.type='submit';form.append(b);return b;}
function submit(form,button,status,callback){
 form.addEventListener('submit',async e=>{e.preventDefault();if(button.disabled)return;button.disabled=true;status.textContent='Enviando…';try{await callback();}catch(err){status.textContent=err.message||'Ocurrió un error.';}finally{button.disabled=false;}});
}
function comments(parent,key){
 const panel=block('Comentarios');parent.append(panel);
 if(!configured){unavailable(panel);return;}
 const status=message('Cargando comentarios…'),list=el('div','','comment-list'),form=el('form','','community-form'),alias=input('text',50),body=area(1200);
 alias.minLength=2;alias.autocomplete='nickname';body.placeholder='Comparte tu opinión con respeto.';
 let reply=null;const target=message('Comentario nuevo.');
 const cancel=btn('Cancelar respuesta',()=>{reply=null;target.textContent='Comentario nuevo.';cancel.hidden=true;});cancel.hidden=true;
 add(form,target,cancel,field('Nombre o alias público',alias),field('Comentario',body),el('p','Usa un alias. Tu comentario es público: no compartas nombres completos, direcciones ni datos de contacto.','muted'));
 const pub=formButton(form,'Publicar comentario');
 add(panel,status,list,form);
 let offset=0;const more=btn('Cargar más comentarios',()=>{offset+=100;load(false);});more.hidden=true;panel.insertBefore(more,form);
 function render(rows,clear){
  if(clear)list.replaceChildren();
  
  for(const r of rows.filter(r=>!r.hidden&&!r.parent_id)){
   const card=add(el('article','','comment'),add(el('header'),el('strong',r.alias),el('time',formatDate(r.created_at),'muted')),el('p',r.body),btn('Responder',()=>{reply=r.id;target.textContent='Respuesta a '+r.alias;cancel.hidden=false;body.focus();body.scrollIntoView({block:'nearest'});},'text-button'));
   card.dataset.commentId=r.id;list.append(card);
  }
  for(const r of rows.filter(r=>!r.hidden&&r.parent_id)){
   const host=[...list.children].find(x=>x.dataset.commentId===r.parent_id);
   if(!host)continue;
   add(host,add(el('div','','comment-reply'),el('strong',r.alias),el('time',formatDate(r.created_at),'muted'),el('p',r.body)));
  }
 }
 async function load(clear=true){try{
  if(clear)offset=0;const rows=await request(query('fv_comments',{select:cols,episode_key:'eq.'+key,hidden:'eq.false',order:'created_at.asc',limit:'100',offset:String(offset)}));
  render(rows,clear);status.textContent=rows.length?'Comentarios de este capítulo.':(offset?'No hay más comentarios.':'Todavía no hay comentarios.');more.hidden=rows.length<100;
 }catch{status.textContent='No fue posible cargar los comentarios. Comprueba la conexión.';}}
 submit(form,pub,status,async()=>{await rpc('fv_post_comment',{p_episode:key,p_parent:reply,p_alias:alias.value.trim(),p_body:body.value.trim()},'guest',true);body.value='';reply=null;target.textContent='Comentario nuevo.';cancel.hidden=true;await load();status.textContent='Comentario publicado.';});
 load();
}
const safeSample=(url)=>{try{return new URL(url).protocol==='https:'}catch{return false}};
const CAST_BUCKET='fv-casting-images', MAX_IMAGE=2097152;
const imageExt={'image/jpeg':'jpg','image/png':'png','image/webp':'webp'};
const safeImagePath=p=>typeof p==='string'&&/^portraits\/[0-9a-f-]{36}\.(jpg|png|webp)$/.test(p);
function imageUrlPath(p){return p.split('/').map(encodeURIComponent).join('/');}
function imageId(){const bytes=new Uint8Array(16);crypto.getRandomValues(bytes);bytes[6]=(bytes[6]&15)|64;bytes[8]=(bytes[8]&63)|128;const h=[...bytes].map(b=>b.toString(16).padStart(2,'0')).join('');return h.slice(0,8)+'-'+h.slice(8,12)+'-'+h.slice(12,16)+'-'+h.slice(16,20)+'-'+h.slice(20);}
async function validatePortrait(f){
 if(!f||!imageExt[f.type]||f.size<=0||f.size>MAX_IMAGE)throw Error('La imagen debe ser JPG, PNG o WebP, hasta 2 MB.');
 const b=new Uint8Array(await f.slice(0,12).arrayBuffer()),t=f.type;
 const jpg=b[0]===255&&b[1]===216&&b[2]===255;
 const png=[137,80,78,71,13,10,26,10].every((v,i)=>b[i]===v);
 const webp=b[0]===82&&b[1]===73&&b[2]===70&&b[3]===70&&b[8]===87&&b[9]===69&&b[10]===66&&b[11]===80;
 if(!(t==='image/jpeg'&&jpg||t==='image/png'&&png||t==='image/webp'&&webp))throw Error('El contenido del archivo no coincide con un formato de imagen permitido.');
}
async function uploadPortrait(f){
 await validatePortrait(f);const t=await token('staff');if(!t)throw Error('Sesión administrativa finalizada.');
 const path='portraits/'+imageId()+'.'+imageExt[f.type];
 const r=await fetch(base+'/storage/v1/object/'+CAST_BUCKET+'/'+imageUrlPath(path),{method:'POST',headers:{apikey:C.key,Authorization:'Bearer '+t,'Content-Type':f.type,'x-upsert':'false'},body:f,referrerPolicy:'no-referrer'});
 if(!r.ok){let error;try{error=await r.json();}catch{}throw Error('No se pudo cargar la imagen: '+(error?.message||error?.error||r.status));}
 return path;
}
async function deletePortrait(path){
 if(!safeImagePath(path))return;
 const t=await token('staff');if(!t)throw Error('Sesión administrativa finalizada.');
 await request('/storage/v1/object/'+CAST_BUCKET,{method:'DELETE',token:t,data:{prefixes:[path]}});
}
async function signedPortrait(path,mode){
 if(!safeImagePath(path))throw Error('Ruta de imagen inválida');
 const t=mode==='staff'?await token('staff'):await token('guest',false);
 const response=await request('/storage/v1/object/sign/'+CAST_BUCKET+'/'+imageUrlPath(path),{method:'POST',token:t,data:{expiresIn:300}});
 const signed=response.signedURL||response.signedUrl;
 if(!signed)throw Error('No se recibió enlace de imagen');
 const u=new URL(signed.startsWith('/object/')?base+'/storage/v1'+signed:signed,base);
 if(u.origin!==new URL(base).origin||!u.pathname.startsWith('/storage/v1/object/sign/'+CAST_BUCKET+'/'))throw Error('Enlace de imagen inválido');
 return u.href;
}
function portrait(role,path,mode='guest'){
 const item=el('div','','character-tile');
 if(safeImagePath(path)){
  const img=el('img','','character-portrait');img.alt='Imagen de '+role;img.loading='lazy';img.hidden=true;item.append(img);
  signedPortrait(path,mode).then(url=>{img.src=url;img.hidden=false;}).catch(()=>{});
  img.addEventListener('error',()=>{img.hidden=true;});
 }
 item.append(el('strong',role));return item;
}
function gallery(c,mode='guest'){const g=el('div','','character-gallery');for(const role of c.characters||[])g.append(portrait(role,(c.character_images||{})[role],mode));return g;}
function fileInput(){const f=el('input');f.type='file';f.accept='image/jpeg,image/png,image/webp';return f;}
function casting(parent,root){
 const panel=block('Audiciones / Casting');parent.append(panel);
 add(panel,el('p','Conoce los proyectos con audiciones abiertas y los personajes disponibles. Las postulaciones y las muestras de voz son privadas para el equipo autorizado.'));
 if(!configured){unavailable(panel);return;}
 const status=message('Cargando audiciones…'),list=el('div','','casting-list');add(panel,status,list);
 request(query('fv_casting',{select:'id,title,description,requirements,demo_url,characters,character_images,status,created_at',order:'created_at.desc'})).then(rows=>{
  status.textContent=rows.length?'':'No hay audiciones publicadas por el momento.';
  for(const c of rows){
   const roles=c.characters||[],single=roles.length===1,hasPhoto=roles.some(role=>safeImagePath((c.character_images||{})[role]));
   const card=el('article','','casting-card casting-public-card'),head=el('div','','casting-overview'+(hasPhoto?' casting-has-portrait':''));
   const info=add(el('div','','casting-info'),el('span',c.status==='open'?'ABIERTA':'CERRADA','eyebrow'),
    el('h3',single?roles[0]:c.title,'casting-character-name'),el('p','Proyecto: '+c.title,'casting-project'));
   if(!single&&roles.length)add(info,el('p','Personajes: '+roles.join(', '),'muted'));
   add(info,el('h4','Descripción'),el('p',c.description,'casting-copy'));
   if(c.requirements)add(info,el('h4','Requisitos'),el('p',c.requirements,'casting-copy'));
   const actions=el('div','','casting-actions');
   if(safeSample(c.demo_url)){
    const demo=el('a','Ver demo/material de audición','button secondary');demo.href=c.demo_url;demo.target='_blank';demo.rel='noopener noreferrer';actions.append(demo);
   }
   if(hasPhoto){
    const portraits=el('div','','casting-portraits'+(single?' casting-one-portrait':''));
    for(const role of roles.filter(r=>safeImagePath((c.character_images||{})[r])))portraits.append(portrait(role,c.character_images[role]));
    head.append(portraits);
   }
   add(info,actions);head.append(info);card.append(head);list.append(card);
   if(c.status!=='open')continue;
   const form=el('form','','community-form casting-application'),alias=input('text',80),contact=input('text',200),character=el('select'),sample=input('url',1000),consent=input('checkbox',1);
   form.id='postulacion-'+c.id;form.hidden=true;
   const toggle=btn('Postularme',()=>setOpen(form.hidden),'button');toggle.id='abrir-'+c.id;toggle.setAttribute('aria-controls',form.id);toggle.setAttribute('aria-expanded','false');
   form.setAttribute('aria-labelledby',toggle.id);actions.append(toggle);
   function setOpen(open){form.hidden=!open;toggle.setAttribute('aria-expanded',String(open));toggle.textContent=open?'Cerrar postulación':'Postularme';if(open)alias.focus();else toggle.focus();}
   alias.minLength=2;contact.minLength=3;contact.placeholder='Correo o medio de contacto';sample.placeholder='https://…';sample.pattern='https://.*';character.required=true;
   if(roles.length===1){character.append(option(roles[0],roles[0]));character.value=roles[0];}else character.append(option('','Selecciona un personaje'),...roles.map(x=>option(x,x)));
   add(form,el('h4','Tu postulación'),field('Nombre artístico / alias',alias),field('Contacto privado',contact),field('Personaje',character),field('Enlace privado a tu muestra de voz (HTTPS)',sample),el('p','Compartí un enlace a tu grabación de voz o video, con acceso autorizado al equipo de Fandub Varios. No envíes documentos de identidad, dirección ni información de otras personas.','muted'),field('Autorizo que Fandub Varios consulte mi muestra y me contacte exclusivamente por esta audición.',consent));
   const send=formButton(form,'Enviar candidatura'),result=message('');result.setAttribute('aria-live','polite');result.setAttribute('aria-atomic','true');add(form,btn('Cancelar / cerrar',()=>setOpen(false),'text-button'),result);card.append(form);
   submit(form,send,result,async()=>{if(!safeSample(sample.value))throw Error('Ingresa un enlace HTTPS válido.');await rpc('fv_apply_casting',{p_casting:c.id,p_alias:alias.value.trim(),p_contact:contact.value.trim(),p_character:character.value,p_sample:sample.value.trim(),p_consent:consent.checked},'guest',true);form.reset();result.textContent='Candidatura enviada al equipo autorizado.';});
  }
 }).catch(()=>{status.textContent='No fue posible consultar las audiciones.';});
}
async function admin(parent,root){
 const panel=block('Administración privada');parent.append(panel);if(!configured){unavailable(panel);return;}
 const content=el('div'),status=message('');add(panel,status,content);
 async function isAdmin(){try{return !!(await token('staff'))&&(await rpc('fv_is_admin',{},'staff'))===true;}catch{return false;}}
 async function login(){
 content.replaceChildren();const form=el('form','','community-form'),mail=input('email',200),pass=input('password',200);
 mail.autocomplete='username';mail.value=storage('fv_admin_email')||'';pass.autocomplete='current-password';
 const reveal=btn('Mostrar contraseña',()=>{const visible=pass.type==='password';pass.type=visible?'text':'password';reveal.textContent=visible?'Ocultar contraseña':'Mostrar contraseña';reveal.setAttribute('aria-pressed',String(visible));},'text-button');reveal.setAttribute('aria-pressed','false');
 add(form,field('Correo de administrador',mail),field('Contraseña',pass),reveal,el('p','Usa la contraseña de tu usuario de Authentication → Users, no la contraseña del proyecto ni de la base de datos.','muted'));
 const b=formButton(form,'Iniciar sesión');content.append(form);
 submit(form,b,status,async()=>{
  const email=mail.value.trim().toLowerCase();mail.value=email;storage('fv_admin_email',email);
  if(!email||!pass.value)throw Error('Escribe el correo y la contraseña de la cuenta.');
  let session;
  try{session=await request('/auth/v1/token?grant_type=password',{method:'POST',data:{email,password:pass.value}});}catch(e){save('staff',null);throw Error('Autenticación rechazada por Supabase: '+(e.message||'Revisa el correo y la contraseña.'));}finally{pass.value='';pass.type='password';reveal.textContent='Mostrar contraseña';reveal.setAttribute('aria-pressed','false');}
  save('staff',session);
  let allowed;
  try{allowed=await rpc('fv_is_admin',{},'staff');}catch(e){save('staff',null);throw Error('Correo y contraseña aceptados, pero no se pudo verificar el rol administrativo: '+e.message);}
  if(allowed!==true){save('staff',null);throw Error('Correo y contraseña aceptados. Esta cuenta no tiene permiso de administración.');}
  await dashboard();status.textContent='Sesión de administración activa.';
 });
 }
 async function staffReq(path,opts={}){const t=await token('staff');if(!t)throw Error('Sesión finalizada.');return request(path,{...opts,token:t});}
 function download(rows){if(!rows.length)return;const esc=v=>'"'+String(v??'').replace(/^[=+@\-\t\r]/,"'$&").replace(/"/g,'""')+'"';const keys=['casting_id','alias','contact','character','sample_url','consent','created_at'];const blob=new Blob(['\ufeff'+keys.join(',')+'\r\n'+rows.map(r=>keys.map(k=>esc(r[k])).join(',')).join('\r\n')],{type:'text/csv;charset=utf-8'});const a=el('a');const u=URL.createObjectURL(blob);a.href=u;a.download='candidaturas-privadas.csv';a.click();setTimeout(()=>URL.revokeObjectURL(u),1000);}
 async function dashboard(){
 content.replaceChildren();if(!await isAdmin()){await login();return;}
 add(content,btn('Cerrar sesión',async()=>{const t=await token('staff');if(t)try{await request('/auth/v1/logout',{method:'POST',token:t});}catch{}save('staff',null);status.textContent='Sesión cerrada.';await login();}));
 const mod=block('Moderar comentarios'),commentList=el('div'),filter=input('text',160,false),pageStatus=message('');let offset=0;const prev=btn('Anterior',()=>{offset=Math.max(0,offset-100);loadComments();}),next=btn('Siguiente',()=>{offset+=100;loadComments();});
 add(mod,field('Filtrar ruta de capítulo (opcional)',filter),btn('Buscar / actualizar',()=>{offset=0;loadComments();}),pageStatus,commentList,prev,next);
 async function loadComments(){try{const params={select:cols,order:'created_at.desc',limit:'100',offset:String(offset)};if(filter.value.trim())params.episode_key='eq.'+filter.value.trim();const rows=await staffReq(query('fv_comments',params));commentList.replaceChildren();pageStatus.textContent=rows.length?'Mostrando '+(offset+1)+'–'+(offset+rows.length):'No hay comentarios en esta página.';prev.disabled=offset===0;next.disabled=rows.length<100;
  for(const r of rows){const card=add(el('article','','comment'),el('p',r.episode_key+' · '+formatDate(r.created_at)+(r.hidden?' · OCULTO':''),'muted'),el('strong',r.alias),el('p',r.body));
  add(card,btn(r.hidden?'Mostrar':'Ocultar',async()=>{try{await staffReq(query('fv_comments',{id:'eq.'+r.id}),{method:'PATCH',data:{hidden:!r.hidden}});await loadComments();}catch(e){pageStatus.textContent=e.message;}}),btn('Eliminar',async()=>{if(!confirm('Eliminar permanentemente este comentario y sus respuestas?'))return;try{await staffReq(query('fv_comments',{id:'eq.'+r.id}),{method:'DELETE'});await loadComments();}catch(e){pageStatus.textContent=e.message;}}));commentList.append(card);}
 }catch(e){pageStatus.textContent=e.message;}}
 const cast=block('Administrar audiciones'),castList=el('div'),castForm=el('form','','community-form'),
 title=input('text',150),character=input('text',150),description=area(4000),requirements=area(4000),demo=input('url',1000),state=el('select'),photo=fileInput(),preview=el('img','','character-portrait'),photoStatus=message('Sin imagen');
 title.minLength=2;character.minLength=1;demo.placeholder='https://…';demo.pattern='https://.*';preview.alt='Vista previa de la imagen del personaje';preview.hidden=true;state.append(option('open','Abierta'),option('closed','Cerrada'));
 let selected=null, previewUrl='';
 function clearPhoto(){selected=null;if(previewUrl)URL.revokeObjectURL(previewUrl);previewUrl='';photo.value='';preview.hidden=true;photoStatus.textContent='Sin imagen';}
 photo.addEventListener('change',async()=>{const file=photo.files?.[0];if(!file)return;try{await validatePortrait(file);if(previewUrl)URL.revokeObjectURL(previewUrl);selected=file;previewUrl=URL.createObjectURL(file);preview.src=previewUrl;preview.hidden=false;photoStatus.textContent=file.name;}catch(e){photo.value='';photoStatus.textContent=e.message;}});
 const photoBox=add(el('div','','character-tile editor'),field('Imagen del personaje (opcional)',photo),preview,photoStatus,btn('Quitar imagen',clearPhoto,'text-button'));
 add(castForm,fieldset('Nueva audición',field('Proyecto',title),field('Nombre del personaje',character),photoBox,field('Descripción',description),field('Requisitos',requirements),field('Enlace HTTPS a demo/material de audición',demo),el('p','El demo es material de referencia público; no incluyas la muestra privada de un postulante.','muted'),field('Estado',state)));
 const publish=formButton(castForm,'Guardar audición');add(cast,castForm,castList);
 submit(castForm,publish,status,async()=>{
  const role=character.value.trim();if(!role||role.length>150)throw Error('Escribe el nombre del personaje.');
  if(!safeSample(demo.value.trim()))throw Error('El demo debe ser un enlace HTTPS válido.');
  const images=Object.create(null);let inserted=false;
  try{if(selected){status.textContent='Cargando imagen de '+role+'…';images[role]=await uploadPortrait(selected);}
   await staffReq('/rest/v1/fv_casting',{method:'POST',data:{title:title.value.trim(),description:description.value.trim(),requirements:requirements.value.trim(),demo_url:demo.value.trim(),characters:[role],character_images:images,status:state.value}});inserted=true;
  }catch(e){if(!inserted)await Promise.allSettled(Object.values(images).map(deletePortrait));throw e;}
  clearPhoto();castForm.reset();status.textContent='Audición guardada.';await loadCasting();
 });
 async function loadCasting(){try{const rows=await staffReq(query('fv_casting',{select:'id,title,description,requirements,demo_url,characters,character_images,status,created_at',order:'created_at.desc'}));castList.replaceChildren();
 for(const c of rows){const card=add(el('article','','casting-card'),el('h3',c.title),el('p','Personaje(s): '+c.characters.join(', '),'muted'),el('p',c.description),el('strong','Estado: '+c.status));
 const info=el('details','','character-editor'),infoSummary=el('summary','Requisitos y material de audición'),req=area(4000),demoField=input('url',1000,false);req.required=false;req.value=c.requirements||'';demoField.value=c.demo_url||'';demoField.pattern='https://.*';
 add(info,infoSummary,field('Requisitos',req),field('Enlace HTTPS a demo/material',demoField),btn('Guardar requisitos y material',async()=>{const value=demoField.value.trim();if(value&&!safeSample(value)){status.textContent='El demo debe ser HTTPS.';return;}try{await staffReq(query('fv_casting',{id:'eq.'+c.id}),{method:'PATCH',data:{requirements:req.value.trim(),demo_url:value}});status.textContent='Material actualizado.';await loadCasting();}catch(e){status.textContent=e.message;}}));card.append(info);
 const edit=el('details','','character-editor'),summary=el('summary','Imágenes de personajes');edit.append(summary);
 const grid=el('div','','character-gallery');
 for(const role of c.characters||[]){
  const old=(c.character_images||{})[role],tile=portrait(role,old,'staff'),f=fileInput(),msg=message('');
  const replace=btn('Guardar imagen',async()=>{const file=f.files?.[0];if(!file){msg.textContent='Selecciona primero una imagen.';return;}replace.disabled=true;let path;
   try{path=await uploadPortrait(file);const map={...(c.character_images||{}),[role]:path};
    await staffReq(query('fv_casting',{id:'eq.'+c.id}),{method:'PATCH',data:{character_images:map}});c.character_images=map;
    if(old&&old!==path)try{await deletePortrait(old);}catch{}
    msg.textContent='Imagen guardada.';await loadCasting();
   }catch(e){if(path&&c.character_images?.[role]!==path)try{await deletePortrait(path);}catch{}msg.textContent=e.message;}finally{replace.disabled=false;}
  });
  add(tile,field('Cargar o reemplazar imagen',f),replace,msg);
  if(old)add(tile,btn('Quitar imagen',async()=>{if(!confirm('¿Quitar imagen de '+role+'?'))return;try{const map={...(c.character_images||{})};delete map[role];await staffReq(query('fv_casting',{id:'eq.'+c.id}),{method:'PATCH',data:{character_images:map}});c.character_images=map;try{await deletePortrait(old);}catch{}await loadCasting();}catch(e){msg.textContent=e.message;}}));
  grid.append(tile);
 }
 add(edit,grid);card.append(edit);
 for(const [v,t] of [['open','Abrir'],['closed','Cerrar'],['draft','Volver a borrador']])if(c.status!==v)add(card,btn(t,async()=>{try{await staffReq(query('fv_casting',{id:'eq.'+c.id}),{method:'PATCH',data:{status:v}});await loadCasting();}catch(e){status.textContent=e.message;}}));
 const result=el('div');add(card,btn('Ver candidaturas privadas',async()=>{try{const rows=await staffReq(query('fv_applications',{select:'id,casting_id,alias,contact,character,sample_url,consent,created_at',casting_id:'eq.'+c.id,order:'created_at.desc',limit:'1000'}));result.replaceChildren();if(!rows.length)result.append(el('p','Sin candidaturas.'));else{add(result,btn('Descargar CSV privado',()=>download(rows)));for(const r of rows){const row=add(el('article','','comment'),el('strong',r.alias+' · '+r.character),el('p','Contacto: '+r.contact),el('p',formatDate(r.created_at),'muted'));if(safeSample(r.sample_url)){const a=el('a','Abrir muestra (sitio externo)','text-button');a.href=r.sample_url;a.target='_blank';a.rel='noopener noreferrer';row.append(a);}row.append(btn('Eliminar candidatura',async()=>{if(!confirm('¿Eliminar estos datos privados?'))return;try{await staffReq(query('fv_applications',{id:'eq.'+r.id}),{method:'DELETE'});row.remove();}catch(e){status.textContent=e.message;}}));result.append(row);}}}catch(e){status.textContent=e.message;}}),result);castList.append(card);}
 }catch(e){status.textContent=e.message;}}
 add(content,mod,cast);await Promise.all([loadComments(),loadCasting()]);
 }
 if(await isAdmin())await dashboard();else await login();
}
window.FVCommunity={comments,casting,admin,configured};
})();
