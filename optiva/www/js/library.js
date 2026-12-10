'use strict';
/* OPTIVA library: storage, gallery, viewer, editor, settings, navigation */
const DB={db:null,ok:false,mem:[],async open(){try{this.db=await new Promise((res,rej)=>{const r=indexedDB.open('optiva',1);r.onupgradeneeded=()=>r.result.createObjectStore('media',{keyPath:'id'});r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error)});this.ok=true}catch(e){this.ok=false}},
 rq(m,f){return new Promise((res,rej)=>{const q=f(this.db.transaction('media',m).objectStore('media'));q.onsuccess=()=>res(q.result);q.onerror=()=>rej(q.error)})},
 all(){return this.ok?this.rq('readonly',s=>s.getAll()):Promise.resolve([])},put(o){return this.ok?this.rq('readwrite',s=>s.put(o)):Promise.resolve()},del(id){return this.ok?this.rq('readwrite',s=>s.delete(id)):Promise.resolve()},clear(){return this.ok?this.rq('readwrite',s=>s.clear()):Promise.resolve()}};
let ITEMS=[];const G={album:'All',q:'',asc:false};
const urlOf=it=>it.url||(it.url=URL.createObjectURL(it.blob)),posterOf=it=>it.poster?(it.purl||(it.purl=URL.createObjectURL(it.poster))):null;
const pad=n=>String(n).padStart(2,'0');
function newName(blob,pre='OPTIVA'){const d=new Date(),e=blob.type.includes('png')?'png':blob.type.includes('mp4')?'mp4':blob.type.includes('webm')?'webm':'jpg';return`${pre}_${d.getFullYear()}${pad(d.getMonth()+1)}${pad(d.getDate())}_${pad(d.getHours())}${pad(d.getMinutes())}${pad(d.getSeconds())}${Math.floor(Math.random()*90+10)}.${e}`}
async function addMedia(blob,type,w,h,album,meta={},pre){const poster=meta.poster||null;delete meta.poster;const it={id:Date.now().toString(36)+Math.random().toString(36).slice(2,6),name:newName(blob,pre),type,blob,poster,w,h,t:Date.now(),fav:false,album,meta,saved:NATIVE?false:undefined};
 ITEMS.unshift(it);try{await DB.put(it)}catch(e){toast('Saved for this session only (storage is full or blocked).')}refreshThumb();queuePhone(it);if($('#t1').classList.contains('on'))renderGallery();return it}
/* automatic saving to the phone gallery (Android app only, via the native OptivaGallery plugin) */
let gq=Promise.resolve();
const nat=(m,o)=>{const C=window.Capacitor;return C.nativePromise?C.nativePromise('OptivaGallery',m,o):C.Plugins.OptivaGallery[m](o)};
async function saveToPhone(it){const mime=(it.blob.type||'').split(';')[0]||(it.type==='image'?'image/jpeg':'video/mp4'),{id}=await nat('begin',{name:it.name,mime});
 try{const CH=786432;for(let o=0;o<it.blob.size;o+=CH)await nat('chunk',{id,data:await b64(it.blob.slice(o,o+CH))});await nat('end',{id})}catch(e){try{await nat('abort',{id})}catch(x){}throw e}}
function queuePhone(it,quiet){if(!NATIVE||!CFG.autosave||it.saved)return;gq=gq.then(()=>saveToPhone(it)).then(async()=>{it.saved=true;try{await DB.put(it)}catch(e){}if(!quiet)toast('Saved to your phone gallery (DCIM/OPTIVA)')}).catch(e=>{if(!quiet)toast('Could not save to the phone gallery: '+((e&&e.message)||e)+'. It will be retried next time you open OPTIVA.',5200)})}
function unsaved(){return ITEMS.filter(i=>i.saved===false)}
function retryUnsaved(){const L=unsaved().reverse();if(!L.length||!NATIVE||!CFG.autosave)return;L.forEach(i=>queuePhone(i,true));gq=gq.then(()=>{const n=L.filter(i=>i.saved).length;if(n)toast('Saved '+n+' item'+(n>1?'s':'')+' to your phone gallery')})}
function refreshThumb(){const l=ITEMS.slice().sort((a,b)=>b.t-a.t)[0];$('#thumb').style.backgroundImage=l?`url(${l.type==='image'?urlOf(l):posterOf(l)||''})`:'none'}

/* ---------- gallery ---------- */
const ALB=['All','Favorites','Recent','Camera','Night','Documents','Videos','Edited'];
$('#ga').innerHTML=ALB.map(a=>`<button class="chip${a==='All'?' on':''}" data-a="${a}">${a}</button>`).join('');
$('#ga').onclick=e=>{const a=e.target.dataset.a;if(!a)return;G.album=a;$$('#ga .chip').forEach(b=>b.classList.toggle('on',b.dataset.a===a));renderGallery()};
$('#gq').oninput=e=>{G.q=e.target.value.trim().toLowerCase();renderGallery()};
$('#gs').onclick=()=>{G.asc=!G.asc;$('#gs').textContent=G.asc?'Oldest':'Newest';renderGallery()};
function galList(){const wk=Date.now()-7*864e5;let l=ITEMS.filter(i=>(G.album==='All'||(G.album==='Favorites'?i.fav:G.album==='Recent'?i.t>wk:G.album==='Videos'?i.type==='video':i.album===G.album))&&(!G.q||i.name.toLowerCase().includes(G.q)||new Date(i.t).toLocaleDateString().includes(G.q)));return l.sort((a,b)=>G.asc?a.t-b.t:b.t-a.t)}
function renderGallery(){const L=G.list=galList(),g=$('#gal');if(!L.length){g.innerHTML=`<div class="empty">${ITEMS.length?'No matches here.':'No photos or videos yet.<br>Capture something and it will be kept here.'}</div>`;return}
 g.innerHTML=L.map((it,i)=>`<div class="tl" data-i="${i}">${it.type==='image'?`<img loading="lazy" alt="" src="${urlOf(it)}">`:posterOf(it)?`<img loading="lazy" alt="" src="${posterOf(it)}">`:`<video muted playsinline preload="metadata" src="${urlOf(it)}#t=0.1"></video>`}${it.type==='video'?'<em>▶ video</em>':''}${it.fav?'<u>★</u>':''}</div>`).join('')}
$('#gal').onclick=e=>{const t=e.target.closest('.tl');if(t)openViewer(G.list,+t.dataset.i)};

/* ---------- viewer ---------- */
const V={list:[],i:0,info:false};
const ICON={share:'share',fav:'star',info:'info',edit:'edit',ren:'pencil',del:'trash',close:'close'};
$('#vbar').innerHTML=Object.entries(ICON).map(([k,i])=>`<button class="ibtn" data-v="${k}" aria-label="${k}"><svg><use href="#i-${i}"/></svg></button>`).join('');
function openViewer(list,i){V.list=list;V.i=i;V.info=false;$('#vw').classList.add('on');showItem()}
function showItem(){const it=V.list[V.i];if(!it)return closeViewer();const m=$('#vm');m.innerHTML='';const e=document.createElement(it.type==='image'?'img':'video');e.src=urlOf(it);if(it.type==='video'){e.controls=true;e.playsInline=true}else e.alt=it.name;m.appendChild(e);
 const d=new Date(it.t),b=`${d.toLocaleString()} · ${it.w}×${it.h} · ${sizeStr(it.blob.size)}`,x=it.meta||{};
 $('#vi').innerHTML=esc(b)+(NATIVE?(it.saved?'<br>✓ Saved in your phone gallery':'<br>Not yet saved to the phone gallery'):'')+(V.info?`<br>${esc(it.name)}<br>Album: ${esc(it.album)}${x.lens?'<br>Lens: '+esc(x.lens):''}${x.iso?'<br>ISO: '+x.iso:''}${x.shutter?'<br>Shutter: '+esc(x.shutter):''}${x.ev!=null?'<br>Exposure: '+x.ev+' EV':''}${x.zoom?'<br>Zoom: '+x.zoom+'×':''}${x.fps?'<br>Frame rate: '+x.fps+' fps · '+esc(x.bitrate||''):''}${x.filter&&x.filter!=='natural'?'<br>Filter: '+esc(FN[x.filter]||x.filter):''}${x.gps?'<br>Location: '+x.gps.lat.toFixed(5)+', '+x.gps.lon.toFixed(5):'<br>Location: not recorded'}`:'');
 $$('#vbar [data-v=edit]')[0].style.display=it.type==='image'?'':'none';$('#vbar [data-v=fav]').style.color=it.fav?'#ffd60a':'';$('#vprev').style.display=V.i>0?'':'none';$('#vnext').style.display=V.i<V.list.length-1?'':'none'}
function closeViewer(){$('#vw').classList.remove('on');$('#vm').innerHTML='';renderGallery()}
const step=d=>{const n=V.i+d;if(n>=0&&n<V.list.length){V.i=n;showItem()}};$('#vprev').onclick=()=>step(-1);$('#vnext').onclick=()=>step(1);
let sx=null;$('#vm').addEventListener('pointerdown',e=>sx=e.clientX);$('#vm').addEventListener('pointerup',e=>{if(sx!==null&&Math.abs(e.clientX-sx)>60)step(e.clientX<sx?1:-1);sx=null});
addEventListener('keydown',e=>{if(!$('#vw').classList.contains('on'))return;if(e.key==='ArrowLeft')step(-1);if(e.key==='ArrowRight')step(1);if(e.key==='Escape')closeViewer()});
$('#vbar').onclick=async e=>{const k=e.target.closest('[data-v]');if(!k)return;const it=V.list[V.i],a=k.dataset.v;
 if(a==='close')closeViewer();
 if(a==='share')exportMedia(it);
 if(a==='fav'){it.fav=!it.fav;await DB.put(it);showItem()}
 if(a==='info'){V.info=!V.info;showItem()}
 if(a==='edit'){closeViewer();loadEditor(it);go(2)}
 if(a==='ren'){const ext=it.name.slice(it.name.lastIndexOf('.')),r=await dialog(`<h3>Rename</h3><input type="text" value="${esc(it.name.slice(0,-ext.length))}">`);if(r.i===1){const n=r.v.trim().replace(/[\\/:*?"<>|]/g,'');if(n){it.name=n+ext;await DB.put(it);showItem()}}}
 if(a==='del'){const r=await dialog('<h3>Delete this item?</h3><p>It will be removed from OPTIVA. This cannot be undone.</p>',[['Cancel'],['Delete','go']]);if(r.i===1){await DB.del(it.id);ITEMS=ITEMS.filter(x=>x!==it);if(it.url)URL.revokeObjectURL(it.url);V.list.splice(V.i,1);if(V.i>=V.list.length)V.i=V.list.length-1;refreshThumb();showItem()}}};

/* ---------- editor ---------- */
const E0={rot:0,st:0,ar:0,zoom:1,exp:0,bri:0,con:0,sat:0,hi:0,sh:0,sharp:0,temp:0,tint:0,vig:0,blur:0,filt:'natural',fi:.8,text:'',tsize:7,tcolor:'#ffffff',tx:.5,ty:.8,stamp:false,logo:false};
const EA=[['Original',0],['1:1',1],['4:3',4/3],['3:4',3/4],['16:9',16/9],['9:16',9/16]];
const ADJ=[['exp','Exposure',-2,2,.05],['bri','Brightness',-.5,.5,.01],['con','Contrast',-.5,.5,.01],['sat','Saturation',-1,1,.02],['hi','Highlights',-1,1,.02],['sh','Shadows',-1,1,.02],['sharp','Sharpness',0,1,.02],['temp','Temperature',-1,1,.02],['tint','Tint',-1,1,.02],['vig','Vignette',0,1,.02],['blur','Blur',0,10,.2]];
const E={item:null,img:null,p:{...E0},undo:[],redo:[],snap:'',tab:'Adjust'},ec=$('#ec'),eview=$('#eview');
function loadEditor(it,blob){const b=blob||it.blob,im=new Image();im.onload=()=>{E.item=it;E.img=im;E.p={...E0};E.undo=[];E.redo=[];E.snap=JSON.stringify(E.p);buildDock();drawEdit()};im.onerror=()=>toast('That image could not be opened.');im.src=URL.createObjectURL(b)}
function renderEdit(out,max){const p=E.p,img=E.img;let iw=img.naturalWidth,ih=img.naturalHeight;const sc=Math.min(1,max/Math.max(iw,ih));iw=Math.round(iw*sc);ih=Math.round(ih*sc);
 const q=p.rot%2,bw=q?ih:iw,bh=q?iw:ih,t=document.createElement('canvas');t.width=bw;t.height=bh;const c=t.getContext('2d'),a=p.st*Math.PI/180,k=Math.abs(Math.cos(a))+Math.abs(Math.sin(a))*Math.max(bw/bh,bh/bw);
 c.translate(bw/2,bh/2);c.rotate(p.rot*Math.PI/2+a);c.scale(k,k);if(FILTER_OK)c.filter=`brightness(${1+p.bri}) contrast(${1+p.con}) saturate(${1+p.sat}) blur(${p.blur*bw/1200}px) ${F[p.filt](p.fi)}`;c.drawImage(img,-iw/2,-ih/2,iw,ih);
 const ar=EA[p.ar][1]||bw/bh;let cw=bw/bh>ar?bh*ar:bw,ch=bw/bh>ar?bh:bw/ar;cw/=p.zoom;ch/=p.zoom;out.width=Math.max(2,Math.round(cw));out.height=Math.max(2,Math.round(ch));
 const o=out.getContext('2d',{willReadFrequently:true}),W=out.width,H=out.height;o.clearRect(0,0,W,H);o.drawImage(t,(bw-cw)/2,(bh-ch)/2,cw,ch,0,0,W,H);
 if(p.exp||p.hi||p.sh||p.temp||p.tint||p.sharp){const im=o.getImageData(0,0,W,H),d=im.data,g=Math.pow(2,p.exp),rg=1+p.temp*.18,bg=1-p.temp*.18,gg=1-p.tint*.12;
  for(let i=0;i<d.length;i+=4){let r=d[i]*g*rg,gr=d[i+1]*g*gg,b=d[i+2]*g*bg;const L=(.2126*r+.7152*gr+.0722*b)/255,ad=p.hi*60*Math.max(0,(L-.5)*2)+p.sh*60*Math.max(0,(.5-L)*2);d[i]=r+ad;d[i+1]=gr+ad;d[i+2]=b+ad}
  if(p.sharp){const s=new Uint8ClampedArray(d),m=p.sharp*1.2,rw=W*4;for(let y=1;y<H-1;y++)for(let x=1;x<W-1;x++){const i=y*rw+x*4;for(let h=0;h<3;h++){const j=i+h;d[j]=s[j]+m*(4*s[j]-s[j-4]-s[j+4]-s[j-rw]-s[j+rw])}}}
  o.putImageData(im,0,0)}
 if(p.vig){const g=o.createRadialGradient(W/2,H/2,Math.min(W,H)*.3,W/2,H/2,Math.hypot(W,H)/2);g.addColorStop(0,'rgba(0,0,0,0)');g.addColorStop(1,`rgba(0,0,0,${p.vig*.85})`);o.fillStyle=g;o.fillRect(0,0,W,H)}
 if(p.text){o.save();o.font=`600 ${W*p.tsize/100}px Jost,Arial,sans-serif`;o.textAlign='center';o.textBaseline='middle';o.fillStyle=p.tcolor;o.shadowColor='rgba(0,0,0,.6)';o.shadowBlur=W*.006;o.fillText(p.text,p.tx*W,p.ty*H);o.restore()}
 const d=new Date(E.item?E.item.t:Date.now());if(p.stamp)drawStamp(o,W,H,WM,d);else if(p.logo)drawStamp(o,W,H,{...WM,on:true,date:false,time:false,text:'',loc:'',brand:false,logo:true},d)}
let rq=0;function drawEdit(){if(!E.img)return;cancelAnimationFrame(rq);rq=requestAnimationFrame(()=>{renderEdit(ec,1280);fitEdit()})}
function fitEdit(){const r=$('#estage').getBoundingClientRect(),a=ec.width/ec.height||1;let w=r.width-16,h=w/a;if(h>r.height-16){h=r.height-16;w=h*a}eview.style.width=Math.max(10,Math.floor(w))+'px';eview.style.height=Math.max(10,Math.floor(h))+'px'}
const commit=()=>{const s=JSON.stringify(E.p);if(s!==E.snap){E.undo.push(E.snap);if(E.undo.length>60)E.undo.shift();E.redo=[];E.snap=s}};
function undoRedo(u){const from=u?E.undo:E.redo,to=u?E.redo:E.undo;if(!from.length)return;to.push(JSON.stringify(E.p));E.p=JSON.parse(from.pop());E.snap=JSON.stringify(E.p);buildDock();drawEdit()}
$('#eu').onclick=()=>undoRedo(true);$('#er').onclick=()=>undoRedo(false);$('#e0').onclick=()=>{if(!E.img)return;E.p={...E0};commit();buildDock();drawEdit()};
const ETABS=['Adjust','Filter','Crop','Overlay'];
function buildDock(){const d=$('#edock');if(!E.img){d.innerHTML=`<div class="empty" style="padding:30px 10px">Open a photo from the Gallery and tap Edit, or pick one from your device.<button class="big" id="eopen">Open from device</button></div>`;$('#eopen').onclick=pickFile;eview.style.width=eview.style.height='0px';return}
 const p=E.p,sl=(k,l,a,b,s)=>`<label class="r"><span>${l}</span><input type="range" data-e="${k}" min="${a}" max="${b}" step="${s}" value="${p[k]}"></label>`;let h=`<div class="sub">${ETABS.map(t=>`<button class="chip${t===E.tab?' on':''}" data-et="${t}">${t}</button>`).join('')}</div>`;
 if(E.tab==='Adjust')h+=ADJ.map(a=>sl(...a)).join('');
 if(E.tab==='Filter')h+=`<div class="sub" style="flex-wrap:wrap">${Object.keys(FN).map(k=>`<button class="chip${k===p.filt?' on':''}" data-ef="${k}">${FN[k]}</button>`).join('')}</div>${sl('fi','Intensity',0,1,.05)}${FILTER_OK?'':'<div class="r n">Filters are not supported by this browser engine.</div>'}`;
 if(E.tab==='Crop')h+=`<div class="sub">${EA.map((a,i)=>`<button class="chip${i===p.ar?' on':''}" data-ea="${i}">${a[0]}</button>`).join('')}<button class="chip" data-rot="1">Rotate 90°</button></div>${sl('zoom','Crop zoom',1,3,.02)}${sl('st','Straighten (°)',-15,15,.5)}`;
 if(E.tab==='Overlay')h+=`<label class="r"><span>Text</span><input type="text" data-e="text" value="${esc(p.text)}" placeholder="Add text"></label>${sl('tsize','Text size',2,16,.5)}<label class="r"><span>Text color</span><input type="color" data-e="tcolor" value="${p.tcolor}"></label><label class="r"><span>Date, time and logo stamp</span><input type="checkbox" data-e="stamp" ${p.stamp?'checked':''}></label><label class="r"><span>OPTIVA logo only</span><input type="checkbox" data-e="logo" ${p.logo?'checked':''}></label><div class="r n">Drag on the photo to move the text. The stamp uses your Camera stamp settings and the photo’s capture time.</div>`;
 h+=`<button class="big" id="esave">Save copy</button><button class="big ghost" id="eover">Replace original</button>`;d.innerHTML=h}
$('#edock').addEventListener('input',e=>{const k=e.target.dataset.e;if(!k)return;E.p[k]=e.target.type==='checkbox'?e.target.checked:e.target.type==='range'?+e.target.value:e.target.value;drawEdit()});
$('#edock').addEventListener('change',e=>{if(e.target.dataset.e){commit();if(e.target.type==='checkbox'||e.target.type==='text')buildDock()}});
$('#edock').addEventListener('click',async e=>{const d=e.target.dataset,id=e.target.id;
 if(d.et){E.tab=d.et;return buildDock()}
 if(d.ef){E.p.filt=d.ef;commit();buildDock();return drawEdit()}
 if(d.ea!==undefined){E.p.ar=+d.ea;commit();buildDock();return drawEdit()}
 if(d.rot){E.p.rot=(E.p.rot+1)%4;commit();return drawEdit()}
 if(id==='esave'||id==='eover'){if(id==='eover'){const r=await dialog('<h3>Replace the original?</h3><p>The edited version will overwrite this photo. This cannot be undone.</p>',[['Cancel'],['Replace','go']]);if(r.i!==1)return}
  const out=document.createElement('canvas');try{renderEdit(out,Math.max(E.img.naturalWidth,E.img.naturalHeight));const b=await outBlob(out);
   if(id==='esave'){await addMedia(b,'image',out.width,out.height,'Edited',{...(E.item&&E.item.meta||{})},'EDIT');toast('Saved a copy to Gallery')}
   else if(E.item&&ITEMS.includes(E.item)){const it=E.item;if(it.url)URL.revokeObjectURL(it.url);it.url=null;it.blob=b;it.w=out.width;it.h=out.height;await DB.put(it);refreshThumb();toast('Original replaced')}else toast('Open the photo from the Gallery to replace it.')}catch(er){toast('Could not save: '+(er.message||er))}}});
let edr=false;eview.addEventListener('pointerdown',e=>{if(E.tab!=='Overlay'||!E.img)return;edr=true;eview.setPointerCapture(e.pointerId);mv(e)});eview.addEventListener('pointermove',e=>{if(edr)mv(e)});eview.addEventListener('pointerup',()=>{if(edr){edr=false;commit()}});
function mv(e){const r=eview.getBoundingClientRect();E.p.tx=clamp((e.clientX-r.left)/r.width,0,1);E.p.ty=clamp((e.clientY-r.top)/r.height,0,1);drawEdit()}
function pickFile(){const i=document.createElement('input');i.type='file';i.accept='image/*';i.onchange=()=>{const f=i.files[0];if(f)loadEditor({t:f.lastModified||Date.now(),meta:{},name:f.name},f)};i.click()}
addEventListener('resize',()=>{fitEdit()});

/* ---------- settings ---------- */
const SETUI=[['s','Theme','theme',[['dark','Dark'],['light','Light']]],['s','Default mode','mode',MODES],['s','Default aspect ratio','ari',AR.map((a,i)=>[String(i),a[0]])],['s','Default grid','grid',GD.map((g,i)=>[String(i),g])],['c','Mirror front camera','mirror'],['c','Shutter sound','sound'],...(NATIVE?[['c','Save to phone gallery automatically','autosave']]:[]),['s','Photo format','fmt',[['jpeg','JPEG (high quality)'],['png','PNG (lossless, large)']]]];
async function buildSettings(){const r=$('#set');let est={usage:0,quota:0};try{est=await navigator.storage.estimate()}catch(e){}
 const perm=async n=>{try{return (await navigator.permissions.query({name:n})).state}catch(e){return 'unknown'}},[pc,pm,pl]=await Promise.all([perm('camera'),perm('microphone'),perm('geolocation')]),c=CAM.cap||{},y=v=>v?'available':'not exposed by this camera';
 r.innerHTML=`<div class="sec" style="margin-top:6px">Camera</div><div class="grp">${SETUI.map(rowHTML).join('')}<div class="r n">Stamp, date format, font and color defaults are saved from Camera → Stamp.</div></div>
 ${NATIVE&&unsaved().length?`<button class="big ghost" id="rsv">Save ${unsaved().length} unsaved item${unsaved().length>1?'s':''} to the phone gallery</button>`:''}
 <div class="sec">Storage</div><div class="grp"><div class="kv">Library: <b>${ITEMS.length}</b> items · <b>${sizeStr(ITEMS.reduce((s,i)=>s+i.blob.size,0))}</b><br>Used by OPTIVA: <b>${sizeStr(est.usage||0)}</b> of <b>${est.quota?sizeStr(est.quota):'unknown'}</b></div></div><button class="big ghost" id="clr">Delete all media</button>
 <div class="sec">Permissions</div><div class="grp"><div class="kv">Camera: <b>${pc}</b><br>Microphone: <b>${pm}</b><br>Location: <b>${pl}</b> (only used if you insert GPS coordinates)<br>Each permission is requested separately, only when needed.</div></div>
 <div class="sec">This device</div><div class="grp"><div class="kv">Camera: <b>${esc((CAM.track&&CAM.track.label)||'not started')}</b><br>Largest photo size: <b>${CAM.maxPhoto||'not reported'}</b><br>Zoom: <b>${y(c.zoom)}</b><br>Flash (torch): <b>${y(c.torch)}</b><br>Exposure compensation: <b>${y(c.exposureCompensation)}</b><br>Manual ISO / shutter: <b>${y(c.iso||c.exposureTime)}</b><br>Manual focus: <b>${y(c.focusDistance)}</b><br>Tap-to-focus: <b>${y((c.focusMode||[]).includes('single-shot'))}</b><br>Live filters: <b>${FILTER_OK?'supported':'not supported'}</b><br>Video recording: <b>${window.MediaRecorder?'supported':'not supported'}</b></div></div>
 <div class="sec">Not available in this version</div><div class="grp"><div class="kv">RAW and HEIF capture, 8K, 120/240 fps, hardware stabilization, portrait depth blur, macro lens control, volume-button shutter and the level indicator need native camera APIs, so they are not shown as controls.</div></div>
 <div class="sec">Privacy</div><div class="grp"><div class="kv">Photos and videos stay on this device. OPTIVA does not upload anything.</div></div>
 ${aboutHTML()}`;
 bindRows(r,CFG,k=>{if(k==='autosave'&&CFG.autosave)retryUnsaved();if(k==='theme')document.documentElement.dataset.theme=CFG.theme;document.documentElement.classList.toggle('cam',$('#t0').classList.contains('on'));CFG.ari=+CFG.ari;CFG.grid=+CFG.grid;saveCfg();refreshTools();gridDraw()});
 wireAbout(r);const rs=$('#rsv');if(rs)rs.onclick=()=>{CFG.autosave=true;saveCfg();retryUnsaved();toast('Saving to the phone gallery…')};$('#clr').onclick=async()=>{const d=await dialog('<h3>Delete all media?</h3><p>Every photo and video in OPTIVA will be removed. This cannot be undone.</p>',[['Cancel'],['Delete all','go']]);if(d.i===1){await DB.clear();ITEMS.forEach(i=>{i.url&&URL.revokeObjectURL(i.url)});ITEMS=[];refreshThumb();buildSettings();toast('Library cleared')}}}

/* ---------- navigation and startup ---------- */
function aboutHTML(){const A=APP,u=A.upi.trim();return`<div class="sec">About OPTIVA</div><div class="ab"><img src="assets/logo.png" alt=""><div>OPTIVA</div><small>${esc(A.tagline)}</small><small>Version ${esc(A.version)}</small></div>
 <div class="kv" style="text-align:center;padding:4px 6px 0">OPTIVA is a premium photo and video camera with live filters, a fully customizable date, time and logo stamp that is burned into every photo and video, pro readouts, night and document modes, a built-in photo editor and a private gallery. Everything stays on your phone.</div>
 <div class="card2"><small>DEVELOPED BY</small><b>${esc(A.developer)}</b></div>
 ${u?`<div class="card2"><small>SUPPORT THE DEVELOPER</small><p>OPTIVA is free and independently built. If it helps you, you can support its development with any amount through UPI. Thank you!</p><b id="upi" style="user-select:text;-webkit-user-select:text">${esc(u)}</b><div class="row2"><button class="chip on" id="cpu">Copy UPI ID</button><a class="chip on" id="pay" href="upi://pay?pa=${encodeURIComponent(u)}&pn=${encodeURIComponent(A.developer)}&cu=INR&tn=${encodeURIComponent('Support OPTIVA')}">Pay with a UPI app</a></div></div>`:''}`}
function wireAbout(r){const c=$('#cpu',r);if(c)c.onclick=async()=>{try{await navigator.clipboard.writeText(APP.upi.trim());toast('UPI ID copied')}catch(e){toast('Copy it manually: '+APP.upi.trim(),5000)}}}
function go(i){document.documentElement.classList.toggle('cam',i===0);$$('.tab').forEach((t,j)=>t.classList.toggle('on',i===j));$$('#nav button').forEach((b,j)=>b.classList.toggle('on',i===j));
 if(i!==0&&!CAM.rec&&CAM.stream){stopStream()}if(i===0&&!CAM.stream&&!CAM.busy)startCamera();else if(i===0)layout();
 if(i===1)renderGallery();if(i===2){if(!E.img)buildDock();else{buildDock();drawEdit()}}if(i===3)buildSettings()}
$$('#nav button').forEach(b=>b.onclick=()=>go(+b.dataset.t));
(async()=>{await DB.open();try{ITEMS=await DB.all()}catch(e){ITEMS=[]}refreshThumb();retryUnsaved()})();
startCamera();
setTimeout(()=>{const s=$('#splash');s.style.opacity=0;setTimeout(()=>s.remove(),700)},1800);
