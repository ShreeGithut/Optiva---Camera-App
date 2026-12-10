'use strict';
/* OPTIVA camera: preview, controls, capture, recording */
const video=document.createElement('video');video.muted=true;video.playsInline=true;video.setAttribute('playsinline','');
const pv=$('#pv'),px=pv.getContext('2d'),ov=$('#ov'),ox=ov.getContext('2d'),hist=$('#hist'),hx=hist.getContext('2d'),view=$('#view'),stage=$('#stage');
const AR=[['4:3',4/3],['16:9',16/9],['1:1',1],['Full',0]],TM=[0,3,5,10],GD=['Off','3×3','4×4','Golden'],GP=[[],[100/3,200/3],[25,50,75],[38.2,61.8]];
const MODES=[['photo','Photo'],['video','Video'],['night','Night'],['doc','Document']];
const TOOLS=[['flash','bolt','Flash'],['timer','timer','Timer'],['ratio','ratio','Ratio'],['grid','grid','Grid'],['burst','burst','Burst'],['filter','filter','Filter'],['stamp','stamp','Stamp'],['pro','pro','Pro'],['vopt','video','Video']];
const CAM={stream:null,track:null,cap:{},devs:[],facing:'environment',dev:null,front:false,z:1,zmin:1,zmax:4,hw:false,dz:1,timer:0,fi:.8,filt:'natural',an:{hist:false,zebra:false,peak:false},rec:null,busy:false,pane:null,man:{exp:false,iso:0,ss:0,wb:false,k:0,focus:false,fd:0},gps:null,warned:false,live:false};
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
/* orientation: some Android WebViews deliver raw sensor frames, so rotate them ourselves when needed */
const MOB=NATIVE||/Android|iPhone|iPad|iPod/i.test(navigator.userAgent);CAM.raw=MOB&&store.get('raw',false);
function angle(){const a=(screen.orientation&&typeof screen.orientation.angle==='number')?screen.orientation.angle:(typeof window.orientation==='number'?window.orientation:0);return((a%360)+360)%360}
function curRot(){return CAM.raw?(CAM.front?(270+angle())%360:(90-angle()+360)%360):0}
function effDims(){const w=video.videoWidth||1280,h=video.videoHeight||720;return curRot()%180?[h,w]:[w,h]}
let rawTick=0,lastLand=null;
setInterval(()=>{if(!CAM.live||!video.videoWidth||!MOB)return;const sl=innerWidth>innerHeight,vl=video.videoWidth>video.videoHeight;if(sl!==lastLand){lastLand=sl;rawTick=0;return}
 if(!CAM.raw&&sl!==vl){if(++rawTick>=2){CAM.raw=true;store.set('raw',true);layout()}}else rawTick=0},700);
const relayout=()=>[0,250,700].forEach(t=>setTimeout(()=>layout(),t));
addEventListener('orientationchange',relayout);if(screen.orientation&&screen.orientation.addEventListener)screen.orientation.addEventListener('change',relayout);

/* ---------- tools and modes UI ---------- */
$('#tools').innerHTML=TOOLS.map(([id,ic,l])=>`<button class="tool" id="tl-${id}"><svg><use href="#i-${ic}"/></svg><span>${l}</span></button>`).join('');
$('#modes').innerHTML=MODES.map(([id,l])=>`<button data-m="${id}">${l}</button>`).join('');
function tool(id,{label,on,na}={}){const b=$('#tl-'+id);if(label!==undefined)$('span',b).textContent=label;if(on!==undefined)b.classList.toggle('on',!!on);if(na!==undefined)b.classList.toggle('na',!!na)}
function refreshTools(){const m=CFG.mode;tool('timer',{label:CAM.timer?CAM.timer+'s':'Timer',on:CAM.timer});tool('ratio',{label:AR[CFG.ari][0]});tool('grid',{label:'Grid',on:CFG.grid});tool('burst',{on:CFG.burst});
 tool('flash',{label:CAM.cap.torch?(CAM.torch?'On':'Off'):'Flash',on:CAM.torch,na:!CAM.cap.torch});
 $('#tl-burst').style.display=m==='photo'?'':'none';$('#tl-vopt').style.display=m==='video'?'':'none';
 $$('#modes button').forEach(b=>b.classList.toggle('on',b.dataset.m===m));$('#shut').classList.toggle('v',m==='video')}
const msgBox=$('#msg');
function showMsg(t,retry){msgBox.innerHTML=`<p>${t}</p>${retry?'<button class="big" id="retry" style="width:auto;padding:12px 28px">Retry</button>':''}`;msgBox.classList.add('on');const r=$('#retry');if(r)r.onclick=()=>startCamera()}
const hideMsg=()=>msgBox.classList.remove('on');

/* ---------- camera lifecycle ---------- */
function stopStream(){CAM.live=false;if(CAM.stream)CAM.stream.getTracks().forEach(t=>t.stop());CAM.stream=null;CAM.track=null;video.srcObject=null}
async function startCamera(){
 stopStream();hideMsg();
 if(!navigator.mediaDevices||!navigator.mediaDevices.getUserMedia){showMsg('Camera access is not available in this browser or window.');return false}
 const vm=CFG.mode==='video',q=vm?({720:[1280,720],1080:[1920,1080],2160:[3840,2160]}[CFG.vq]||[1920,1080]):[1920,1080];
 const vd={width:{ideal:q[0]},height:{ideal:q[1]},frameRate:{ideal:vm?CFG.fps:30}};if(CAM.dev)vd.deviceId={exact:CAM.dev};else vd.facingMode=CAM.facing;
 let s;try{s=await navigator.mediaDevices.getUserMedia({video:vd,audio:false})}catch(e){
  if(e.name==='OverconstrainedError'&&CAM.dev){CAM.dev=null;return startCamera()}
  showMsg(e.name==='NotAllowedError'?'Camera permission was denied. Allow camera access for OPTIVA in your device or browser settings, then tap Retry.':e.name==='NotFoundError'?'No camera was found on this device.':e.name==='NotReadableError'?'The camera is being used by another app. Close it and tap Retry.':'The camera could not start ('+esc(e.name)+').',true);return false}
 CAM.stream=s;CAM.track=s.getVideoTracks()[0];video.srcObject=s;try{await video.play()}catch(e){}
 if(!video.videoWidth)await new Promise(r=>{video.onloadedmetadata=r;setTimeout(r,2500)});
 const t=CAM.track,st=t.getSettings?t.getSettings():{};CAM.cap=t.getCapabilities?t.getCapabilities():{};CAM.front=st.facingMode==='user'||(!CAM.dev&&CAM.facing==='user');
 try{CAM.devs=(await navigator.mediaDevices.enumerateDevices()).filter(d=>d.kind==='videoinput')}catch(e){CAM.devs=[]}
 CAM.hw=!!CAM.cap.zoom;CAM.zmin=CAM.hw?CAM.cap.zoom.min:1;CAM.zmax=CAM.hw?CAM.cap.zoom.max:4;CAM.z=clamp(CAM.hw?(st.zoom||CAM.zmin):1,CAM.zmin,CAM.zmax);CAM.dz=CAM.hw?1:CAM.z;CAM.torch=false;
 t.onended=()=>{if(CAM.stream===s&&!CAM.rec){showMsg('The camera was disconnected.',true)}};
 pills();layout();refreshTools();CAM.live=true;if(CAM.pane)openPane(CAM.pane,true);return true}
$('#flip').onclick=async()=>{if(CAM.rec)return togglePause();CAM.dev=null;CAM.facing=CAM.facing==='user'?'environment':'user';await startCamera()};

/* ---------- layout and drawing ---------- */
function layout(){const[vw,vh]=effDims(),r=stage.getBoundingClientRect(),r0=AR[CFG.ari][1],land=innerWidth>innerHeight,ar=r0?(land?r0:1/r0):(r.width/Math.max(1,r.height)||.75);
 const base=Math.min(CFG.mode==='video'?CFG.vq:800,Math.min(vw,vh));let W=ar<=1?base:Math.round(base*ar),H=ar<=1?Math.round(base/ar):base;W&=~1;H&=~1;
 if(!CAM.rec&&(pv.width!==W||pv.height!==H)){pv.width=W;pv.height=H}
 const a=pv.width/pv.height;let w=r.width,h=w/a;if(h>r.height){h=r.height;w=h*a}view.style.width=Math.floor(w)+'px';view.style.height=Math.floor(h)+'px';gridDraw()}
function gridDraw(){const l='rgba(255,255,255,.38)',p=GP[CFG.grid];$('#grid').style.background=p.length?p.map(v=>`linear-gradient(90deg,transparent calc(${v}% - .5px),${l} calc(${v}% - .5px) calc(${v}% + .5px),transparent calc(${v}% + .5px))`).concat(p.map(v=>`linear-gradient(0deg,transparent calc(${v}% - .5px),${l} calc(${v}% - .5px) calc(${v}% + .5px),transparent calc(${v}% + .5px))`)).join(','):'none'}
addEventListener('resize',()=>layout());
function filterCss(){if(!FILTER_OK)return 'none';if(CFG.mode==='doc')return 'grayscale(1) contrast(1.7) brightness(1.1)';return F[CAM.filt](CAM.fi)||'none'}
function drawFrame(c,W,H,o={}){const S=o.src||video,vw=S.videoWidth||S.width,vh=S.videoHeight||S.height;c.fillStyle='#000';c.fillRect(0,0,W,H);if(!vw)return false;
 const rot=o.rot!==undefined?o.rot:(o.src?0:curRot()),q=rot%180!==0,ew=q?vh:vw,eh=q?vw:vh,vr=ew/eh,tr=W/H;let sw=ew,sh=eh;if(vr>tr)sw=eh*tr;else sh=ew/tr;sw/=CAM.dz;sh/=CAM.dz;const sx=(ew-sw)/2,sy=(eh-sh)/2;
 const M={0:[1,0,0,1,0,0],90:[0,1,-1,0,vh,0],180:[-1,0,0,-1,vw,vh],270:[0,-1,1,0,0,vw]}[rot]||[1,0,0,1,0,0];
 c.save();if(o.filter!==false)c.filter=filterCss();if(CAM.front&&CFG.mirror){c.translate(W,0);c.scale(-1,1)}c.scale(W/sw,H/sh);c.translate(-sx,-sy);c.transform(...M);c.drawImage(S,0,0);c.restore();return true}
let lastP=0,armed=0;function paint(){lastP=performance.now();if(CAM.live){drawFrame(px,pv.width,pv.height);drawStamp(px,pv.width,pv.height)}}
function arm(){if(video.requestVideoFrameCallback){const t=++armed;video.requestVideoFrameCallback(()=>{if(t!==armed)return;paint();arm()})}else requestAnimationFrame(()=>{paint();arm()})}
setInterval(()=>{if(CAM.live&&performance.now()-lastP>1200)arm()},1500);
/* analysis overlays: histogram, zebra, focus peaking (computed from real frames) */
const an=document.createElement('canvas'),ax=an.getContext('2d',{willReadFrequently:true});
setInterval(()=>{const A=CAM.an;if(!CAM.live||!(A.hist||A.zebra||A.peak)){if(ov.width)ox.clearRect(0,0,ov.width,ov.height);hist.classList.remove('on');return}
 const w=160,h=Math.round(w*pv.height/pv.width);an.width=w;an.height=h;drawFrame(ax,w,h,{filter:false});const d=ax.getImageData(0,0,w,h).data,Y=new Float32Array(w*h),hb=new Uint32Array(64);
 for(let i=0,j=0;i<d.length;i+=4,j++){const y=.2126*d[i]+.7152*d[i+1]+.0722*d[i+2];Y[j]=y;hb[y>>2]++}
 if(A.hist){hist.classList.add('on');hx.clearRect(0,0,96,36);const m=Math.max(...hb)||1;hx.fillStyle='rgba(255,255,255,.85)';for(let i=0;i<64;i++){const bh=Math.sqrt(hb[i]/m)*34;hx.fillRect(i*1.5,36-bh,1.2,bh)}}else hist.classList.remove('on');
 if(ov.width!==w||ov.height!==h){ov.width=w;ov.height=h}ox.clearRect(0,0,w,h);
 if(A.zebra||A.peak){const im=ox.createImageData(w,h),o=im.data;for(let y=1;y<h-1;y++)for(let x=1;x<w-1;x++){const j=y*w+x,k=j*4;
  if(A.zebra&&Y[j]>=245&&((x+y)&3)<2){o[k]=255;o[k+1]=60;o[k+2]=60;o[k+3]=210}
  else if(A.peak){const gx=Y[j+1]-Y[j-1],gy=Y[j+w]-Y[j-w];if(gx*gx+gy*gy>2800){o[k]=60;o[k+1]=255;o[k+2]=120;o[k+3]=230}}}ox.putImageData(im,0,0)}},180);

/* ---------- zoom, focus, gestures ---------- */
let zq=Promise.resolve();
function setZoom(z){z=clamp(z,CAM.zmin,CAM.zmax);CAM.z=z;if(CAM.hw){zq=zq.then(()=>CAM.track&&CAM.track.applyConstraints({advanced:[{zoom:z}]})).catch(()=>{})}else CAM.dz=z;pills();const r=$('#zr');if(r)r.value=z;const l=$('#zl');if(l)l.textContent=z.toFixed(1)+'×'}
function pills(){const v=[.5,1,2,3,5,10].filter(x=>x>=CAM.zmin-.001&&x<=CAM.zmax+.001);if(!v.length)v.push(CAM.zmin);$('#zp').innerHTML=v.map(x=>`<button class="pill${Math.abs(x-CAM.z)<x*.08?' on':''}" data-z="${x}">${x<1?'.5':x}×</button>`).join('');}
$('#zp').onclick=e=>{const z=+e.target.dataset.z;if(z)setZoom(z)};
const ptr=new Map();let pinch=null,moved=false,down=0;const dist=()=>{const a=[...ptr.values()];return Math.hypot(a[0].x-a[1].x,a[0].y-a[1].y)};
function dragStamp(e){const r=view.getBoundingClientRect();WM.pos='custom';WM.px=clamp((e.clientX-r.left)/r.width,0,1);WM.py=clamp((e.clientY-r.top)/r.height,0,1);if(CAM.syncStamp)CAM.syncStamp()}
view.addEventListener('pointerdown',e=>{if(e.target.closest('.pill,#msg'))return;view.setPointerCapture(e.pointerId);ptr.set(e.pointerId,{x:e.clientX,y:e.clientY,sx:e.clientX,sy:e.clientY});moved=false;down=performance.now();if(ptr.size===2)pinch={d:dist(),z:CAM.z};if(CAM.pane==='stamp')dragStamp(e)});
view.addEventListener('pointermove',e=>{const p=ptr.get(e.pointerId);if(!p)return;p.x=e.clientX;p.y=e.clientY;if(Math.hypot(p.x-p.sx,p.y-p.sy)>8)moved=true;if(ptr.size===2&&pinch)setZoom(pinch.z*dist()/pinch.d);else if(CAM.pane==='stamp')dragStamp(e)});
const up=e=>{const p=ptr.get(e.pointerId);if(!p)return;ptr.delete(e.pointerId);if(ptr.size<2)pinch=null;if(CAM.pane==='stamp'){saveWM()}else if(!moved&&ptr.size===0&&e.type==='pointerup'&&performance.now()-down<600)tapFocus(e)};
view.addEventListener('pointerup',up);view.addEventListener('pointercancel',up);
async function tapFocus(e){const r=view.getBoundingClientRect(),x=(e.clientX-r.left)/r.width,y=(e.clientY-r.top)/r.height;
 if(!CAM.track||!(CAM.cap.focusMode||[]).includes('single-shot')){if(!CAM.warned){CAM.warned=true;toast('Tap-to-focus is not supported by this camera.')}return}
 try{await CAM.track.applyConstraints({advanced:[{focusMode:'single-shot',pointsOfInterest:[{x:CAM.front&&CFG.mirror?1-x:x,y}]}]});const g=$('#ring');g.style.left=x*100+'%';g.style.top=y*100+'%';g.classList.add('on');setTimeout(()=>g.classList.remove('on'),900)}catch(er){toast('This camera rejected the focus request.')}}
$('#tl-flash').onclick=async()=>{if(!CAM.cap.torch)return toast('Flash is not available on this camera.');try{CAM.torch=!CAM.torch;await CAM.track.applyConstraints({advanced:[{torch:CAM.torch}]})}catch(e){CAM.torch=!CAM.torch;toast('Flash could not be changed.')}refreshTools()};
$('#tl-timer').onclick=()=>{CAM.timer=TM[(TM.indexOf(CAM.timer)+1)%TM.length];refreshTools()};
$('#tl-ratio').onclick=()=>{CFG.ari=(CFG.ari+1)%AR.length;saveCfg();refreshTools();layout()};
$('#tl-grid').onclick=()=>{CFG.grid=(CFG.grid+1)%GD.length;saveCfg();$('#tl-grid span').textContent=GD[CFG.grid];refreshTools();gridDraw()};
$('#tl-burst').onclick=()=>{CFG.burst=!CFG.burst;saveCfg();refreshTools();toast(CFG.burst?'Burst on: 5 photos per press':'Burst off')};

/* ---------- panels ---------- */
const STAMP_UI={Content:[['c','Stamp on','on'],['c','Date','date'],['c','Time','time'],['c','Seconds','sec'],['c','24-hour clock','h24'],['s','Date format','fmt',['DD/MM/YYYY','MM/DD/YYYY','YYYY/MM/DD','DD MMM YYYY','Custom']],['t','Custom format','cfmt','YYYY MMMM MMM MM DD ddd'],['s','Time zone','tz',[['','Device'],'UTC','Asia/Kolkata','Europe/London','America/New_York','Asia/Tokyo']],['t','Custom text','text','Note'],['t','Location text','loc','Place or coordinates'],['c','OPTIVA text','brand'],['c','OPTIVA logo','logo']],
 Style:[['s','Font','font',['Jost','Sans','Serif','Mono','Impact']],['s','Weight','wt',[['300','Light'],['400','Regular'],['600','Semi-bold'],['700','Bold']]],['r','Size','size',10,44,1],['r','Letter spacing','ls',0,10,.5],['r','Opacity','op',.2,1,.05],['k','Color','color'],['s','Background','bg',[['none','Transparent'],['semi','Semi-transparent'],['solid','Solid']]],['p','Background color','bgc'],['r','Corner radius','rad',0,1.5,.1],['r','Logo size','lsize',10,60,1],['s','Logo style','lstyle',[['silver','Silver'],['white','White']]]],
 Layout:[['g','Position'],['s','Alignment','al',[['auto','Auto'],['left','Left'],['center','Center'],['right','Right']]],['n','Drag on the preview to place the stamp anywhere.']],Presets:[]};
const PRE={'OPTIVA Signature':{logo:true,brand:true,sec:false,color:'#c0c4cc',bg:'semi',pos:'bl'},'Minimal Silver':{time:false,color:'#c0c4cc',bg:'none',pos:'br',wt:'400',size:18},'Classic Timestamp':{color:'#ffffff',bg:'none',pos:'br',wt:'700',font:'Mono'},'Professional Photographer':{time:false,logo:true,brand:true,color:'#ffffff',bg:'none',pos:'bc',wt:'300',size:18},'Cinematic Date':{sec:false,fmt:'DD MMM YYYY',color:'#d4af37',bg:'none',pos:'bl',wt:'300',size:24,ls:3},'Location & Time':{loc:'Add location',color:'#ffffff',bg:'semi',pos:'tl',size:20}};
const userPre=()=>store.get('up',{});
function presetsHTML(){const u=userPre();return`<div class="sub" style="flex-wrap:wrap">${Object.keys(PRE).map(k=>`<button class="chip" data-pr="${esc(k)}">${esc(k)}</button>`).join('')}${Object.keys(u).map(k=>`<span class="chip" data-up="${esc(k)}">${esc(k)} <b data-del="${esc(k)}" role="button" aria-label="Delete preset">×</b></span>`).join('')}</div><label class="r"><span>Save current as</span><input type="text" id="pn" placeholder="Preset name"></label><button class="big" id="ps">Save preset</button>`}
function stampPane(root){const tabs=Object.keys(STAMP_UI);root.innerHTML=`<div class="sub">${tabs.map((t,i)=>`<button class="chip${i?'':' on'}" data-tab="${t}">${t}</button>`).join('')}</div><div id="sbody"></div>`;
 const show=t=>{$$('[data-tab]',root).forEach(b=>b.classList.toggle('on',b.dataset.tab===t));const b=$('#sbody',root);b.innerHTML='<div></div>';const box=b.firstChild;
  if(t==='Presets'){box.innerHTML=presetsHTML();CAM.syncStamp=()=>{};box.onclick=e=>{const d=e.target.dataset;
    if(d.del){const u=userPre();delete u[d.del];store.set('up',u);return show(t)}
    if(d.pr!==undefined)Object.assign(WM,WM0,PRE[d.pr]);else if(d.up!==undefined)Object.assign(WM,WM0,userPre()[d.up]);
    else if(e.target.id==='ps'){const n=$('#pn',box).value.trim();if(!n)return toast('Type a preset name first.');const u=userPre();u[n]={...WM};store.set('up',u);toast('Preset saved');return show(t)}else return;saveWM();toast('Preset applied')};return}
  box.innerHTML=STAMP_UI[t].map(rowHTML).join('')+(t==='Content'?'<button class="big ghost" id="gps">Insert current GPS coordinates</button>':'');
  CAM.syncStamp=bindRows(box,WM,()=>saveWM());const g=$('#gps',box);if(g)g.onclick=()=>{if(!navigator.geolocation)return toast('Location is not available on this device.');toast('Getting location…');navigator.geolocation.getCurrentPosition(p=>{CAM.gps={lat:p.coords.latitude,lon:p.coords.longitude};WM.loc=CAM.gps.lat.toFixed(5)+', '+CAM.gps.lon.toFixed(5);saveWM();CAM.syncStamp();toast('Location added')},er=>toast(er.code===1?'Location permission was denied.':'Location is unavailable right now.'),{enableHighAccuracy:true,timeout:10000})}};
 root.querySelector('.sub').onclick=e=>{if(e.target.dataset.tab)show(e.target.dataset.tab)};show('Content')}
function filterPane(root){root.innerHTML=`<div class="sub" style="flex-wrap:wrap">${Object.keys(FN).map(k=>`<button class="chip${k===CAM.filt?' on':''}" data-f="${k}">${FN[k]}</button>`).join('')}</div><label class="r"><span>Intensity</span><input type="range" id="fi" min="0" max="1" step=".05" value="${CAM.fi}"></label><div class="r n">${FILTER_OK?'Filters are software looks applied to the live preview and to saved media.':'Live filters are not supported by this browser engine, so they are disabled.'}</div>`;
 root.onclick=e=>{const k=e.target.dataset.f;if(!k)return;if(!FILTER_OK)return toast('Filters are not supported here.');CAM.filt=k;$$('[data-f]',root).forEach(b=>b.classList.toggle('on',b.dataset.f===k))};$('#fi',root).oninput=e=>CAM.fi=+e.target.value}
function proPane(root){const c=CAM.cap,m=CAM.man,st=CAM.track?CAM.track.getSettings():{},has=a=>!!a;
 const sl=(id,l,r,v)=>`<label class="r"><span>${l}</span><input type="range" id="${id}" min="${r.min}" max="${r.max}" step="${r.step||(r.max-r.min)/100}" value="${v}"></label><div class="r n" id="${id}v" style="padding:0 0 6px;border:0"></div>`;
 const lens=CAM.devs.length>1?`<label class="r"><span>Lens / camera</span><select id="lens">${CAM.devs.map((d,i)=>`<option value="${esc(d.deviceId)}"${d.deviceId===(st.deviceId)?' selected':''}>${esc(d.label||'Camera '+(i+1))}</option>`).join('')}</select></label>`:'';
 const manual=has(c.iso)||has(c.exposureTime)||has(c.colorTemperature)||has(c.focusDistance);
 root.innerHTML=`<div class="r n" id="info"></div>${sl('zr','Zoom'+(CAM.hw?'':' (digital)'),{min:CAM.zmin,max:CAM.zmax,step:.1},CAM.z)}<div class="r n" id="zrv" style="padding:0 0 6px;border:0">Zoom <b id="zl">${CAM.z.toFixed(1)}×</b></div>${lens}
 ${c.exposureCompensation?sl('ev','Exposure compensation (EV)',c.exposureCompensation,st.exposureCompensation||0):''}
 ${has(c.iso)||has(c.exposureTime)?`<label class="r"><span>Manual exposure</span><input type="checkbox" id="mx" ${m.exp?'checked':''}></label>${has(c.iso)?sl('iso','ISO',c.iso,m.iso||st.iso||c.iso.min):''}${has(c.exposureTime)?sl('ss','Shutter speed',c.exposureTime,m.ss||st.exposureTime||c.exposureTime.min):''}`:''}
 ${has(c.colorTemperature)?`<label class="r"><span>Manual white balance</span><input type="checkbox" id="mw" ${m.wb?'checked':''}></label>${sl('wb','White balance (K)',c.colorTemperature,m.k||st.colorTemperature||c.colorTemperature.min)}`:''}
 ${has(c.focusDistance)?`<label class="r"><span>Manual focus</span><input type="checkbox" id="mf" ${m.focus?'checked':''}></label>${sl('fd','Focus distance',c.focusDistance,m.fd||st.focusDistance||c.focusDistance.min)}`:''}
 ${manual?'':'<div class="r n">This camera does not expose manual ISO, shutter, white balance or focus to apps, so those controls are not shown.</div>'}
 <label class="r"><span>Histogram</span><input type="checkbox" data-an="hist" ${CAM.an.hist?'checked':''}></label><label class="r"><span>Zebra (over-exposure)</span><input type="checkbox" data-an="zebra" ${CAM.an.zebra?'checked':''}></label><label class="r"><span>Focus peaking</span><input type="checkbox" data-an="peak" ${CAM.an.peak?'checked':''}></label>`;
 const T=CAM.track,ap=(o)=>T&&T.applyConstraints({advanced:[o]}).catch(()=>toast('This camera rejected that setting.'));
 const man=()=>{const s=[];if(c.exposureMode)ap({exposureMode:m.exp?'manual':'continuous',...(m.exp&&c.iso?{iso:m.iso}:{}),...(m.exp&&c.exposureTime?{exposureTime:m.ss}:{})});if(c.whiteBalanceMode)ap({whiteBalanceMode:m.wb?'manual':'continuous',...(m.wb?{colorTemperature:m.k}:{})});if(c.focusMode)ap({focusMode:m.focus?'manual':'continuous',...(m.focus?{focusDistance:m.fd}:{})})};
 const q=s=>$(s,root),on=(s,f)=>{const e=q(s);if(e)e.oninput=f};
 on('#zr',e=>setZoom(+e.target.value));on('#lens',e=>{CAM.dev=e.target.value;startCamera()});on('#ev',e=>ap({exposureCompensation:+e.target.value}));
 on('#mx',e=>{m.exp=e.target.checked;m.iso=m.iso||+(q('#iso')||{}).value;m.ss=m.ss||+(q('#ss')||{}).value;man()});on('#iso',e=>{m.iso=+e.target.value;if(m.exp)man()});on('#ss',e=>{m.ss=+e.target.value;if(m.exp)man()});
 on('#mw',e=>{m.wb=e.target.checked;m.k=m.k||+q('#wb').value;man()});on('#wb',e=>{m.k=+e.target.value;if(m.wb)man()});on('#mf',e=>{m.focus=e.target.checked;m.fd=m.fd||+q('#fd').value;man()});on('#fd',e=>{m.fd=+e.target.value;if(m.focus)man()});
 $$('[data-an]',root).forEach(e=>e.oninput=()=>{CAM.an[e.dataset.an]=e.checked});
 const tick=()=>{const i=$('#info');if(!i||!root.contains(i))return;const s=CAM.track?CAM.track.getSettings():{};const ss=s.exposureTime?`1/${Math.round(1e4/s.exposureTime)} s`:'n/a';i.innerHTML=`${video.videoWidth}×${video.videoHeight} · ${Math.round(s.frameRate||0)} fps · ISO ${s.iso||'n/a'} · ${ss} · WB ${s.colorTemperature?s.colorTemperature+'K':'n/a'}`;setTimeout(tick,1000)};tick()}
async function voptPane(root){let mics=[];try{mics=(await navigator.mediaDevices.enumerateDevices()).filter(d=>d.kind==='audioinput')}catch(e){}
 const fm=(CAM.cap.frameRate&&CAM.cap.frameRate.max)||60,fps=[24,25,30,60].filter(f=>f<=Math.max(30,Math.ceil(fm)));
 root.innerHTML=[['s','Resolution','vq',[['720','720p HD'],['1080','1080p Full HD'],['2160','4K (if the camera supports it)']]],['s','Frame rate','fps',fps.map(f=>[String(f),f+' fps'])],['s','Bitrate','vbr',[['4','4 Mbps'],['8','8 Mbps'],['12','12 Mbps'],['20','20 Mbps'],['32','32 Mbps']]],['s','Microphone','mic',[['','Default'],...mics.map((d,i)=>[d.deviceId,d.label||'Microphone '+(i+1)])]],['n','Stabilization, slow motion, time-lapse and 120/240 fps depend on the camera driver and are not exposed to web apps, so they are not offered.']].map(rowHTML).join('');
 const sync=bindRows(root,CFG,k=>{CFG.vq=+CFG.vq;CFG.fps=+CFG.fps;CFG.vbr=+CFG.vbr;saveCfg();if(k==='vq'||k==='fps')startCamera()});CFG.vq=String(CFG.vq);CFG.fps=String(CFG.fps);CFG.vbr=String(CFG.vbr);sync()}
const PANES={stamp:['Date, time and logo',stampPane],filter:['Filters',filterPane],pro:['Pro controls',proPane],vopt:['Video options',voptPane]};
function openPane(n,keep){if(CAM.pane===n&&!keep)return closePane();CAM.pane=n;$('#ptitle').textContent=PANES[n][0];const b=$('#pbody');b.innerHTML='';b.onclick=null;PANES[n][1](b);$('#panel').classList.add('on');$('#t0').classList.add('st');TOOLS.forEach(t=>$('#tl-'+t[0]).classList.toggle('on',t[0]===n||(t[0]==='timer'&&CAM.timer)||(t[0]==='grid'&&CFG.grid)||(t[0]==='burst'&&CFG.burst)||(t[0]==='flash'&&CAM.torch)));requestAnimationFrame(layout)}
function closePane(){CAM.pane=null;CAM.syncStamp=null;$('#panel').classList.remove('on');$('#t0').classList.remove('st');refreshTools();requestAnimationFrame(layout)}
['stamp','filter','pro','vopt'].forEach(n=>$('#tl-'+n).onclick=()=>openPane(n));$('#pdone').onclick=closePane;

/* ---------- capture ---------- */
let AC;function click(){if(!CFG.sound)return;try{AC=AC||new (window.AudioContext||window.webkitAudioContext)();const o=AC.createOscillator(),g=AC.createGain();o.frequency.value=1700;g.gain.setValueAtTime(.07,AC.currentTime);g.gain.exponentialRampToValueAtTime(.001,AC.currentTime+.07);o.connect(g);g.connect(AC.destination);o.start();o.stop(AC.currentTime+.08)}catch(e){}}
const flashAnim=()=>{const f=$('#flash');f.style.opacity=.85;setTimeout(()=>f.style.opacity=0,110)};
async function countdown(n){const c=$('#cd');for(let i=n;i>0;i--){c.textContent=i;await sleep(1000)}c.textContent=''}
const toBlob=(c,t,q)=>new Promise((res,rej)=>c.toBlob(b=>b?res(b):rej(new Error('encode failed')),t,q));
const outBlob=c=>CFG.fmt==='png'?toBlob(c,'image/png'):toBlob(c,'image/jpeg',.95);
function mediaMeta(){const s=CAM.track?CAM.track.getSettings():{};return{lens:(CAM.track&&CAM.track.label)||'',iso:s.iso||null,shutter:s.exposureTime?`1/${Math.round(1e4/s.exposureTime)} s`:null,ev:s.exposureCompensation!=null?s.exposureCompensation:null,zoom:+CAM.z.toFixed(2),filter:CAM.filt,gps:CAM.gps}}
const MAXLONG=4608,MAXPX=16.8e6;
function targetAr(){const r0=AR[CFG.ari][1];return r0?(innerWidth>innerHeight?r0:1/r0):pv.width/pv.height}
function outSize(ew,eh,max){const ar=targetAr();let cw,ch;if(ew/eh>ar){ch=eh;cw=eh*ar}else{cw=ew;ch=ew/ar}cw/=CAM.dz;ch/=CAM.dz;let k=Math.min(1,max/Math.min(cw,ch),Math.sqrt(MAXPX/(cw*ch)));return[Math.max(2,Math.round(cw*k)),Math.max(2,Math.round(ch*k))]}
const photoSize=max=>{const[ew,eh]=effDims();return outSize(ew,eh,max)};
async function exifRot(blob){try{const b=new DataView(await blob.slice(0,65536).arrayBuffer());if(b.getUint16(0)!==0xFFD8)return null;let o=2;while(o<b.byteLength-4){const m=b.getUint16(o),l=b.getUint16(o+2);if(m===0xFFE1){if(b.getUint32(o+4)!==0x45786966)return null;const t=o+10,le=b.getUint16(t)===0x4949,g16=p=>b.getUint16(p,le),g32=p=>b.getUint32(p,le),ifd=t+g32(t+4),n=g16(ifd);for(let i=0;i<n;i++){const e=ifd+2+i*12;if(g16(e)===0x0112)return{1:0,2:0,3:180,4:180,5:90,6:90,7:270,8:270}[g16(e+8)]||0}return null}if(m<0xFF00)break;o+=2+l}}catch(e){}return null}
async function stillSource(){ // full-resolution still straight from the sensor
 if(!window.ImageCapture||!CAM.track||CAM.noStill)return null;
 try{const ic=new ImageCapture(CAM.track);let o={};try{const pc=await ic.getPhotoCapabilities();if(pc.imageWidth&&pc.imageHeight){const mw=pc.imageWidth.max,mh=pc.imageHeight.max,k=Math.min(1,MAXLONG/Math.max(mw,mh));o={imageWidth:Math.round(mw*k),imageHeight:Math.round(mh*k)};CAM.maxPhoto=mw+'×'+mh}}catch(e){}
  const blob=await ic.takePhoto(o),er=await exifRot(blob),bm=await createImageBitmap(blob,{imageOrientation:'none'}),land=pv.width>=pv.height,sq=Math.abs(pv.width/pv.height-1)<.02;
  const cands=[er,0,curRot(),90,270,180].filter((v,i,a)=>v!==null&&a.indexOf(v)===i);let rot=cands.find(r=>sq||((r%180?bm.height>bm.width:bm.width>bm.height)===land));if(rot===undefined)rot=er||0;
  return{src:bm,rot,close:()=>bm.close()}}catch(e){CAM.noStill=true;return null}}
async function hiResFrame(){ // fallback: briefly raise the stream resolution, grab one frame
 const t=CAM.track,c=CAM.cap;if(!t||!c.width||!c.height)return null;const st=t.getSettings(),W=Math.min(c.width.max,MAXLONG),H=Math.min(c.height.max,MAXLONG);if(W*H<(st.width||0)*(st.height||0)*1.5)return null;
 try{await t.applyConstraints({width:{ideal:W},height:{ideal:H}});await sleep(700);const bm=await createImageBitmap(video);return{src:bm,rot:curRot(),close:()=>bm.close(),restore:()=>t.applyConstraints({width:{ideal:st.width},height:{ideal:st.height}}).catch(()=>{})}}catch(e){return null}}
async function renderPhoto(max=3456){let r=await stillSource();if(!r)r=await hiResFrame();
 const src=r?r.src:video,rot=r?r.rot:curRot(),w0=src.videoWidth||src.width,h0=src.videoHeight||src.height,q=rot%180!==0,[W,H]=outSize(q?h0:w0,q?w0:h0,max),c=document.createElement('canvas');c.width=W;c.height=H;const x=c.getContext('2d');
 drawFrame(x,W,H,{src,rot});drawStamp(x,W,H,WM,new Date());if(r){r.close&&r.close();if(r.restore)await r.restore()}return c}
async function night(){const N=8,[W,H]=photoSize(1440),c=document.createElement('canvas');c.width=W;c.height=H;const x=c.getContext('2d',{willReadFrequently:true}),sum=new Uint16Array(W*H*4),cd=$('#cd');cd.style.fontSize='34px';
 for(let i=0;i<N;i++){cd.textContent='Hold steady… '+(N-i);drawFrame(x,W,H,{filter:false});const d=x.getImageData(0,0,W,H).data;for(let j=0;j<d.length;j++)sum[j]+=d[j];await sleep(240)}
 const im=x.createImageData(W,H),o=im.data,lut=new Uint8Array(256*N);for(let v=0;v<256*N;v++)lut[v]=Math.round(255*Math.pow(v/(255*N),.8));
 for(let j=0;j<o.length;j+=4){o[j]=lut[sum[j]];o[j+1]=lut[sum[j+1]];o[j+2]=lut[sum[j+2]];o[j+3]=255}
 x.putImageData(im,0,0);drawStamp(x,W,H,WM,new Date());cd.textContent='';cd.style.fontSize='';return c}
async function shoot(){if(CAM.busy||CAM.rec||!CAM.live)return;CAM.busy=true;$('#shut').disabled=true;
 try{if(CAM.timer)await countdown(CAM.timer);
  if(CFG.mode==='night'){const c=await night();click();flashAnim();await addMedia(await outBlob(c),'image',c.width,c.height,'Night',mediaMeta());toast('Night photo saved')}
  else{const n=CFG.burst&&CFG.mode==='photo'?5:1;let last='';for(let i=0;i<n;i++){click();flashAnim();const c=await renderPhoto();await addMedia(await outBlob(c),'image',c.width,c.height,CFG.mode==='doc'?'Documents':'Camera',mediaMeta());last=c.width+'×'+c.height;if(n>1)await sleep(150)}toast(n>1?'Burst saved: '+n+' photos · '+last:'Photo saved · '+last)}}
 catch(e){toast('Capture failed: '+(e.message||e))}finally{CAM.busy=false;$('#shut').disabled=false;$('#cd').textContent=''}}
/* video */
let mic=null,actx=null,anl=null,rt=null,fe=null;
function fmtT(s){return String(Math.floor(s/60)).padStart(2,'0')+':'+String(Math.floor(s%60)).padStart(2,'0')}
async function startRec(){if(!window.MediaRecorder)return toast('This browser cannot record video.');if(CAM.busy||!CAM.live)return;CAM.busy=true;
 try{if(CAM.timer)await countdown(CAM.timer);
  const tr=[...pv.captureStream(+CFG.fps).getTracks()];
  try{mic=await navigator.mediaDevices.getUserMedia({audio:{deviceId:CFG.mic?{exact:CFG.mic}:undefined,echoCancellation:false,noiseSuppression:false}});tr.push(...mic.getAudioTracks());actx=new (window.AudioContext||window.webkitAudioContext)();anl=actx.createAnalyser();anl.fftSize=512;actx.createMediaStreamSource(mic).connect(anl);$('#meter').classList.add('on')}catch(e){mic=null;toast('Microphone unavailable. Recording without sound.')}
  const mt=['video/mp4;codecs=avc1','video/webm;codecs=vp9,opus','video/webm;codecs=vp8,opus','video/webm'].find(t=>MediaRecorder.isTypeSupported(t)),ch=[];
  const r=new MediaRecorder(new MediaStream(tr),{...(mt?{mimeType:mt}:{}),videoBitsPerSecond:+CFG.vbr*1e6});CAM.rec=r;r.ondataavailable=e=>e.data.size&&ch.push(e.data);
  r.onstop=async()=>{clearInterval(rt);clearInterval(fe);$('#rec').classList.remove('on');$('#meter').classList.remove('on');$('#shut').classList.remove('rec');tr.forEach(t=>t.stop());if(mic)mic.getTracks().forEach(t=>t.stop());if(actx)actx.close().catch(()=>{});mic=actx=anl=null;
   $('#flip').innerHTML='<svg><use href="#i-flip"/></svg>';const w=pv.width,h=pv.height,blob=new Blob(ch,{type:r.mimeType||'video/webm'});CAM.rec=null;let poster=null;try{poster=await toBlob(pv,'image/jpeg',.7)}catch(e){}
   try{await addMedia(blob,'video',w,h,'Videos',{...mediaMeta(),fps:+CFG.fps,bitrate:+CFG.vbr+' Mbps',poster});toast('Video saved')}catch(e){toast('Could not save video: '+e.message)}layout()};
  r.start(1000);const t0=Date.now();let off=0,pAt=0;r._t=()=>(r.state==='paused'?pAt:Date.now())-t0-off;r._pause=()=>{pAt=Date.now()};r._resume=()=>{off+=Date.now()-pAt};
  $('#rec').classList.add('on');$('#shut').classList.add('rec');$('#flip').innerHTML='<span style="font-size:12px;letter-spacing:.06em">PAUSE</span>';
  rt=setInterval(()=>{$('#rect').textContent=fmtT(r._t()/1000)+(r.state==='paused'?' ❚❚':'');if(anl){const a=new Uint8Array(anl.fftSize);anl.getByteTimeDomainData(a);let m=0;for(const v of a)m=Math.max(m,Math.abs(v-128));$('#meter b').style.height=Math.min(100,m/90*100)+'%'}},120);
  const fr=async()=>{try{const e=await navigator.storage.estimate();$('#free').textContent=sizeStr(e.quota-e.usage)+' free'}catch(x){}};fr();fe=setInterval(fr,4000)}
 catch(e){toast('Recording failed: '+(e.message||e))}finally{CAM.busy=false}}
function togglePause(){const r=CAM.rec;if(!r)return;if(r.state==='recording'){r._pause();r.pause();$('#flip').innerHTML='<span style="font-size:12px;letter-spacing:.06em">RESUME</span>'}else if(r.state==='paused'){r._resume();r.resume();$('#flip').innerHTML='<span style="font-size:12px;letter-spacing:.06em">PAUSE</span>'}}
$('#shut').onclick=()=>{if(CFG.mode==='video'){if(CAM.rec)CAM.rec.stop();else startRec()}else shoot()};
async function setMode(m){if(CAM.rec||CAM.busy)return;const was=CFG.mode;CFG.mode=m;saveCfg();if(CAM.pane==='vopt'&&m!=='video')closePane();refreshTools();if((was==='video')!==(m==='video'))await startCamera();else layout()}
$('#modes').onclick=e=>{const m=e.target.dataset.m;if(m)setMode(m)};
$('#thumb').onclick=()=>go(1);
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&$('#t0').classList.contains('on')&&(!CAM.track||CAM.track.readyState==='ended'))startCamera()});
arm();refreshTools();
