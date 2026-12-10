'use strict';
/* OPTIVA core: helpers, settings, filters, stamp renderer */
const $=(s,r=document)=>r.querySelector(s),$$=(s,r=document)=>[...r.querySelectorAll(s)];
const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
const esc=t=>String(t).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const store={get(k,d){try{const v=localStorage.getItem('optiva.'+k);return v?JSON.parse(v):d}catch(e){return d}},set(k,v){try{localStorage.setItem('optiva.'+k,JSON.stringify(v))}catch(e){}}};
const NATIVE=!!(window.Capacitor&&Capacitor.isNativePlatform&&Capacitor.isNativePlatform());
let toastT;function toast(m,ms=3200){const t=$('#toast');t.textContent=m;t.classList.add('on');clearTimeout(toastT);toastT=setTimeout(()=>t.classList.remove('on'),ms)}
const CFG=Object.assign({theme:'dark',mode:'photo',ari:0,grid:0,mirror:true,sound:true,vq:1080,fps:30,vbr:12,fmt:'jpeg',burst:false,mic:'',autosave:true},store.get('cfg',{}));CFG.ari=clamp(+CFG.ari||0,0,3);
const saveCfg=()=>store.set('cfg',CFG);
document.documentElement.dataset.theme=CFG.theme;

/* filters: software looks, never labelled as hardware */
const FN={natural:'Natural',vivid:'Vivid',cinematic:'Cinematic',bw:'Black & White',mono:'Monochrome',vintage:'Vintage',film:'Film',warm:'Warm',cool:'Cool',portrait:'Portrait',dramatic:'Dramatic',night:'Night look',hdr:'HDR-style'};
const F={natural:t=>'',vivid:t=>`saturate(${1+.7*t}) contrast(${1+.12*t})`,cinematic:t=>`contrast(${1+.25*t}) saturate(${1-.2*t}) sepia(${.18*t}) hue-rotate(${-8*t}deg)`,bw:t=>`grayscale(${t}) contrast(${1+.2*t})`,mono:t=>`grayscale(${t}) contrast(${1+.5*t}) brightness(${1-.1*t})`,vintage:t=>`sepia(${.7*t}) contrast(${1-.12*t}) brightness(${1+.05*t})`,film:t=>`sepia(${.25*t}) saturate(${1+.2*t}) contrast(${1+.1*t})`,warm:t=>`sepia(${.35*t}) saturate(${1+.15*t})`,cool:t=>`hue-rotate(${-18*t}deg) saturate(${1+.1*t}) brightness(${1+.03*t})`,portrait:t=>`contrast(${1-.05*t}) brightness(${1+.06*t}) saturate(${1+.1*t})`,dramatic:t=>`contrast(${1+.55*t}) saturate(${1-.2*t}) brightness(${1-.12*t})`,night:t=>`brightness(${1+.6*t}) contrast(${1+.1*t})`,hdr:t=>`contrast(${1+.3*t}) saturate(${1+.35*t}) brightness(${1+.04*t})`};
const FILTER_OK=(()=>{try{return 'filter' in document.createElement('canvas').getContext('2d')}catch(e){return false}})();

/* stamp (date, time, text, location, logo) */
const WM0={on:true,date:true,time:true,sec:true,h24:true,fmt:'DD/MM/YYYY',cfmt:'DD-MMM-YY',tz:'',text:'',loc:'',brand:false,logo:false,font:'Jost',wt:'600',size:22,ls:0,op:1,color:'#ffffff',bg:'semi',bgc:'#000000',rad:.5,lsize:26,lstyle:'silver',pos:'br',px:.5,py:.5,al:'auto'};
const WM=Object.assign({},WM0,store.get('wm',{}));
const saveWM=()=>store.set('wm',WM);
const FONTS={Jost:'Jost,Helvetica,Arial,sans-serif',Sans:'Arial,Helvetica,sans-serif',Serif:'Georgia,"Times New Roman",serif',Mono:'"Courier New",monospace',Impact:'Impact,"Arial Black",sans-serif'};
const LOGO=new Image();LOGO.src='assets/logo.png';
const _fm={},dtf=(o,opt)=>{const k=(o.timeZone||'')+JSON.stringify(opt);return _fm[k]||(_fm[k]=new Intl.DateTimeFormat('en-GB',{...o,...opt}))};let _lc={k:'',v:[]};
function stampLines(w=WM,d=new Date()){const key=Math.floor(d.getTime()/1000)+'|'+[w.date,w.time,w.sec,w.h24,w.fmt,w.cfmt,w.tz,w.text,w.loc,w.brand].join('|');if(_lc.k===key)return _lc.v;
 const o=w.tz?{timeZone:w.tz}:{},L=[],f=(k,v)=>dtf(o,{[k]:v}).format(d);
 const p=Object.fromEntries(dtf(o,{year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'}).formatToParts(d).map(a=>[a.type,a.value]));
 const mon=f('month','short'),monL=f('month','long'),wd=f('weekday','short');
 const ds=w.fmt==='Custom'?(w.cfmt||'DD/MM/YYYY').replace(/YYYY|YY|MMMM|MMM|MM|DD|ddd/g,t=>({YYYY:p.year,YY:p.year.slice(2),MMMM:monL,MMM:mon,MM:p.month,DD:p.day,ddd:wd}[t])):{'DD/MM/YYYY':`${p.day}/${p.month}/${p.year}`,'MM/DD/YYYY':`${p.month}/${p.day}/${p.year}`,'YYYY/MM/DD':`${p.year}/${p.month}/${p.day}`,'DD MMM YYYY':`${p.day} ${mon} ${p.year}`}[w.fmt];
 let h=+p.hour,ap='';if(!w.h24){ap=h>=12?' PM':' AM';h=h%12||12}
 const ts=`${w.h24?String(h).padStart(2,'0'):h}:${p.minute}${w.sec?':'+p.second:''}${ap}`;
 const dt=[w.date?ds:'',w.time?ts:''].filter(Boolean).join('  ');if(dt)L.push(dt);if(w.text)L.push(w.text);if(w.loc)L.push(w.loc);if(w.brand)L.push('OPTIVA');_lc={k:key,v:L};return L}
const _sm=document.createElement('canvas').getContext('2d');let _sc={k:''};
function stampFont(c,w,fs){c.font=`${w.wt} ${fs}px ${FONTS[w.font]||FONTS.Jost}`;if('letterSpacing' in c)c.letterSpacing=(w.ls*fs/20)+'px'}
function stampLayout(w,L,W,H,lo){const fs=W*w.size/700,pd=fs*.5,g=fs*.3;stampFont(_sm,w,fs);
 const ms=L.map(t=>_sm.measureText(t).width),lh=fs*1.3,lg=lo?fs*w.lsize/10:0,bw=Math.max(0,lg,...ms)+pd*2,bh=L.length*lh+lg+(lg&&L.length?g:0)+pd*2-(L.length?lh-fs:0),m=W*.04,p=w.pos;
 let bx,by;if(p==='custom'){bx=clamp(w.px*W-bw/2,0,W-bw);by=clamp(w.py*H-bh/2,0,H-bh)}else{bx=p[1]==='l'?m:p[1]==='r'?W-m-bw:(W-bw)/2;by=p[0]==='t'?m:H-m-bh}
 const al=w.al!=='auto'?w.al:p==='custom'?'left':p[1]==='l'?'left':p[1]==='r'?'right':'center';return{fs,pd,g,lh,lg,bw,bh,bx,by,al}}
function drawStamp(c,W,H,w=WM,d=new Date()){if(!w.on)return;const L=stampLines(w,d),lo=!!(w.logo&&LOGO.complete&&LOGO.naturalWidth);if(!L.length&&!lo)return;
 const key=[W,H,JSON.stringify(w),L.join('\n'),lo?1:0].join('|');
 if(_sc.k!==key){const a=stampLayout(w,L,W,H,lo),mg=Math.ceil(a.fs*.7),cv=document.createElement('canvas');cv.width=Math.ceil(a.bw+mg*2);cv.height=Math.ceil(a.bh+mg*2);const x=cv.getContext('2d');stampFont(x,w,a.fs);
  if(w.bg!=='none'){x.save();x.globalAlpha=w.bg==='semi'?.5:1;x.fillStyle=w.bgc;x.beginPath();x.roundRect(mg,mg,a.bw,a.bh,a.fs*w.rad);x.fill();x.restore()}else{x.shadowColor='rgba(0,0,0,.65)';x.shadowBlur=a.fs*.25}
  x.globalAlpha=w.op;x.fillStyle=w.color;x.textAlign=a.al;x.textBaseline='top';const ax=a.al==='left'?mg+a.pd:a.al==='right'?mg+a.bw-a.pd:mg+a.bw/2,y0=mg+a.pd+(a.lg?a.lg+(L.length?a.g:0):0);L.forEach((t,i)=>x.fillText(t,ax,y0+i*a.lh));_sc={k:key,cv,mg,a}}
 const{cv,mg,a}=_sc;c.drawImage(cv,a.bx-mg,a.by-mg);
 if(lo){const lx=a.al==='left'?a.bx+a.pd:a.al==='right'?a.bx+a.bw-a.pd-a.lg:a.bx+a.bw/2-a.lg/2;c.save();c.globalAlpha=w.op;c.globalCompositeOperation='screen';if(w.lstyle==='white'&&FILTER_OK)c.filter='grayscale(1) brightness(2)';c.drawImage(LOGO,lx,a.by+a.pd,a.lg,a.lg);c.restore()}}

/* generic settings-row builder */
const opt=(a)=>a.map(o=>Array.isArray(o)?`<option value="${esc(o[0])}">${esc(o[1])}</option>`:`<option>${esc(o)}</option>`).join('');
function rowHTML(r){const[t,l,k,a,b,s]=r;
 if(t==='c')return`<label class="r"><span>${l}</span><input type="checkbox" data-k="${k}"></label>`;
 if(t==='s')return`<label class="r"><span>${l}</span><select data-k="${k}">${opt(a)}</select></label>`;
 if(t==='t')return`<label class="r" data-for="${k}"><span>${l}</span><input type="text" data-k="${k}" ${a?`placeholder="${esc(a)}"`:''}></label>`;
 if(t==='r')return`<label class="r"><span>${l}</span><input type="range" data-k="${k}" min="${a}" max="${b}" step="${s}"></label>`;
 if(t==='p')return`<label class="r"><span>${l}</span><input type="color" data-k="${k}"></label>`;
 if(t==='k')return`<div class="r"><span>${l}</span><div class="sw">${['#ffffff','#000000','#c0c4cc','#d4af37','#e53935','#2f6bff','#2ecc71'].map(c=>`<button data-c="${c}" style="background:${c}" aria-label="${c}"></button>`).join('')}<input type="color" data-k="${k}"></div></div>`;
 if(t==='g')return`<div class="r"><span>${l}</span><div class="pg">${['tl','tc','tr','bl','bc','br'].map(p=>`<button data-p="${p}" aria-label="${p}"></button>`).join('')}</div></div>`;
 if(t==='n')return`<div class="r n">${l}</div>`;return''}
function bindRows(root,obj,onchange){ // two-way bind [data-k] controls to obj
 const sync=()=>{$$('[data-k]',root).forEach(e=>{const v=obj[e.dataset.k];if(e.type==='checkbox')e.checked=!!v;else e.value=v});$$('[data-c]',root).forEach(b=>b.classList.toggle('on',b.dataset.c===obj.color));$$('[data-p]',root).forEach(b=>b.classList.toggle('on',b.dataset.p===obj.pos));const c=$('[data-for=cfmt]',root);if(c)c.style.display=obj.fmt==='Custom'?'flex':'none'};
 root.addEventListener('input',e=>{const k=e.target.dataset.k;if(!k)return;obj[k]=e.target.type==='checkbox'?e.target.checked:e.target.type==='range'?+e.target.value:e.target.value;sync();onchange(k)});
 root.addEventListener('click',e=>{const d=e.target.dataset;if(d.c){obj.color=d.c}else if(d.p){obj.pos=d.p}else return;sync();onchange(d.c?'color':'pos')});
 sync();return sync}

/* dialogs and export */
function dialog(html,btns=[['Cancel'],['OK','go']]){return new Promise(res=>{const d=$('#dlg'),c=$('#dcard');c.innerHTML=html+`<div class="row">${btns.map((b,i)=>`<button class="${b[1]||''}" data-i="${i}">${b[0]}</button>`).join('')}</div>`;d.classList.add('on');const i=$('input',c);if(i){i.focus();i.select()}
 c.onclick=e=>{const b=e.target.closest('button[data-i]');if(!b)return;d.classList.remove('on');res({i:+b.dataset.i,v:i?i.value:''})}})}
const sizeStr=n=>n>=1073741824?(n/1073741824).toFixed(1)+' GB':n>=1048576?(n/1048576).toFixed(1)+' MB':Math.max(1,Math.round(n/1024))+' KB';
function b64(blob){return new Promise(r=>{const f=new FileReader();f.onload=()=>r(String(f.result).split(',')[1]);f.readAsDataURL(blob)})}
async function exportMedia(it){const P=window.Capacitor&&Capacitor.Plugins;
 if(NATIVE&&P&&P.Filesystem&&P.Share){try{const o=await P.Filesystem.writeFile({path:it.name,data:await b64(it.blob),directory:'CACHE'});await P.Share.share({title:it.name,files:[o.uri]})}catch(e){if(!/cancel/i.test(String(e&&e.message)))toast('Could not export: '+(e&&e.message||e))}return}
 const f=new File([it.blob],it.name,{type:it.blob.type});
 if(navigator.canShare&&navigator.canShare({files:[f]})){try{await navigator.share({files:[f]})}catch(e){}return}
 const a=document.createElement('a');a.href=URL.createObjectURL(it.blob);a.download=it.name;document.body.appendChild(a);a.click();a.remove();toast('Exported '+it.name)}
