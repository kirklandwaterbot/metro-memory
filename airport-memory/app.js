import {parseCSV,toAirport,continents,filterAirports,createIndex,checkGuess,normalize} from './engine.js';
const $=id=>document.getElementById(id);
const base='https://raw.githubusercontent.com/davidmegginson/ourairports-data/main/';
const alternate='https://ourairports.com/data/';
let all=[],pool=[],idx=new Map(),found=new Set(),recent=[],wrong=0,attempts=0,started=0,elapsed=0,challengeKey='',filter={},countryNames={},regionNames={},hinted=null,showUnknown=true,map=null,raf=0,lastDraw=[];
const controls=['continent','country','region','coverage','start','guess','submit','hint','reset','answers','fit','toggle'];
const names=new Intl.DisplayNames(['en'],{type:'region'});
const countryName=c=>countryNames[c]||(()=>{try{return names.of(c)||c;}catch{return c;}})();
const regionName=r=>regionNames[r]||r;
const label=a=>a.iata||a.icao||a.id;
function notice(message,state=''){ $('notice').textContent=message;$('notice').dataset.state=state; }
function option(el,items,defaultLabel,current=''){
  el.replaceChildren(new Option(defaultLabel,''),...items.map(([v,n])=>new Option(n,v)));
  el.value=items.some(([v])=>v===current)?current:'';
}
function uniqueOptions(arr,key,lab){return [...new Set(arr.map(a=>a[key]).filter(Boolean))].map(v=>[v,lab(v)]).sort((a,b)=>a[1].localeCompare(b[1]));}
function populateRegions(){
  const c=$('country').value;option($('region'),c?uniqueOptions(all.filter(a=>a.country===c),'region',regionName):[],'All subdivisions',$('region').value);
  $('region').disabled=!c;
}
function populateCountries(){
 const cont=$('continent').value;option($('country'),uniqueOptions(all.filter(a=>!cont||a.continent===cont),'country',countryName),'All countries',$('country').value);populateRegions();
}
async function fetchCSV(name){
  let error;
  for(const url of [base+name,alternate+name])try{const r=await fetch(url,{signal:AbortSignal.timeout(25000)});if(!r.ok)throw new Error('HTTP '+r.status);return await r.text();}catch(e){error=e;}
  throw error;
}
function loading(message){$('loading').hidden=false;$('loadingTitle').textContent='Preparing the airport catalog';$('loadingText').textContent=message;$('retry').hidden=true;}
async function getData(){
 loading('Downloading the latest airport locations and regional information.');
 try{
  const [data,c,r]=await Promise.all([fetchCSV('airports.csv'),fetchCSV('countries.csv').catch(()=>''),fetchCSV('regions.csv').catch(()=>'')]);
  if(c)countryNames=Object.fromEntries(parseCSV(c).map(r=>[r.code,r.name]));
  if(r)regionNames=Object.fromEntries(parseCSV(r).map(r=>[r.code,r.name]));
  initialize(data);
 }catch(e){$('loadingTitle').textContent='Airport catalog unavailable';$('loadingText').textContent='The data request failed. Retry, or import the airports.csv file from OurAirports.';$('retry').hidden=false;notice('Airport catalog could not be loaded.');}
}
function initialize(text){
 const data=parseCSV(text).map(toAirport).filter(Boolean);
 if(!data.length)throw new Error('This CSV contains no recognized airports.');
 all=data;
 option($('continent'),Object.entries(continents).sort((a,b)=>a[1].localeCompare(b[1])),'Worldwide');
 populateCountries();controls.forEach(id=>$(id).disabled=false);$('region').disabled=!$('country').value;
 $('loading').hidden=true;
 startChallenge();
}
function setupMap(){
 if(!window.L){notice('Map library unavailable. The text quiz still works.');return;}
 map=L.map('map',{minZoom:2,maxZoom:13,zoomControl:false,worldCopyJump:false,maxBounds:[[-85,-180],[85,180]],maxBoundsViscosity:.8}).setView([20,0],2);
 L.control.zoom({position:'bottomright'}).addTo(map);
 map.attributionControl.addAttribution('Map: <a href="https://www.naturalearthdata.com/">Natural Earth</a> (public domain)');
 fetch('./map.geojson').then(r=>{if(!r.ok)throw new Error('Map download failed');return r.json();}).then(data=>{
  L.geoJSON(data,{renderer:L.canvas({padding:.5}),interactive:false,style:{color:'#b1c8c8',weight:.8,opacity:1,fillColor:'#f3f5ef',fillOpacity:1}}).addTo(map);
 }).catch(()=>{notice('Geographic boundaries could not be loaded. Airport markers and guessing still work.');});
 map.on('move zoom resize',scheduleDraw);
 map.on('click',e=>{let best=null,d=11;for(const p of lastDraw){if(!p.found)continue;const dist=Math.hypot(p.x-e.containerPoint.x,p.y-e.containerPoint.y);if(dist<d){best=p.a;d=dist;}}if(best)popup(best);});
 new ResizeObserver(()=>{map.invalidateSize();scheduleDraw();}).observe($('mapwrap'));
}
function popup(a){if(!map)return;const box=document.createElement('div');const b=document.createElement('b');b.textContent=label(a)+' — '+a.name;box.append(b,document.createTextNode([a.city,regionName(a.region),countryName(a.country)].filter(Boolean).join(' · ')));L.popup({closeButton:true,offset:[0,-4]}).setLatLng([a.lat,a.lon]).setContent(box).openOn(map);}
function scheduleDraw(){if(map&&!raf)raf=requestAnimationFrame(()=>{raf=0;draw();});}
function draw(){
 const canvas=$('points'),sz=map.getSize(),ratio=Math.min(devicePixelRatio||1,2);
 if(canvas.width!==Math.round(sz.x*ratio)||canvas.height!==Math.round(sz.y*ratio)){canvas.width=Math.round(sz.x*ratio);canvas.height=Math.round(sz.y*ratio);canvas.style.width=sz.x+'px';canvas.style.height=sz.y+'px';}
 const ctx=canvas.getContext('2d');ctx.setTransform(ratio,0,0,ratio,0,0);ctx.clearRect(0,0,sz.x,sz.y);
 const unknown=[],known=[],hints=[];lastDraw=[];const dense=pool.length>4000&&map.getZoom()<5;
 for(const a of pool){const isFound=found.has(a.id),isHint=a.id===hinted;if(!isFound&&!isHint&&!showUnknown)continue;
  const p=map.latLngToContainerPoint([a.lat,a.lon]);if(p.x<-12||p.y<-12||p.x>sz.x+12||p.y>sz.y+12)continue;
  const pt={a,x:p.x,y:p.y,found:isFound};if(isFound)known.push(pt);else if(isHint)hints.push(pt);else unknown.push(pt);
 }
 function circles(list,r,color,stroke){ctx.beginPath();for(const p of list){ctx.moveTo(p.x+r,p.y);ctx.arc(p.x,p.y,r,0,Math.PI*2);}ctx.fillStyle=color;ctx.fill();if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=1.4;ctx.stroke();}}
 circles(unknown,dense?1.7:3.1,dense?'#758f9990':'#91a5adca',null);circles(known,dense?3.8:5.5,'#008e7f','#fff');circles(hints,7,'#d58c21','#fff');lastDraw=known;
 if(map.getZoom()>=6&&known.length<160){ctx.font='bold 11px system-ui';ctx.lineWidth=3;ctx.strokeStyle='#ffffff';ctx.fillStyle='#075b56';for(const p of known){const code=label(p.a);ctx.strokeText(code,p.x+8,p.y+4);ctx.fillText(code,p.x+8,p.y+4);}}
}
function fitMap(){
 if(!map)return;if(pool.length===0)return;
 if(!filter.continent&&!filter.country&&!filter.region){map.setView([22,0],2);return;}
 const bounds=L.latLngBounds(pool.map(a=>[a.lat,a.lon]));map.fitBounds(bounds.pad(.06),{padding:[40,40],maxZoom:8,animate:false});
}
function currentFilter(){return {continent:$('continent').value,country:$('country').value,region:$('region').value,coverage:$('coverage').value};}
function saved(){try{return JSON.parse(localStorage.getItem(challengeKey)||'{}');}catch{return {};}}
function save(){if(!challengeKey)return;try{localStorage.setItem(challengeKey,JSON.stringify({found:[...found],recent,wrong,attempts,elapsed:clock()}));}catch{}}
function clock(){return elapsed+(started?Math.floor((Date.now()-started)/1000):0);}
function timeText(n){const h=Math.floor(n/3600),m=Math.floor(n/60)%60,s=n%60;return (h?h+':':'')+String(m).padStart(2,'0')+':'+String(s).padStart(2,'0');}
function startChallenge(){
 save();filter=currentFilter();pool=filterAirports(all,filter);idx=createIndex(pool);
 challengeKey='airport-memory:v1:'+JSON.stringify(filter);
 const st=saved(),ids=new Set(pool.map(a=>a.id));found=new Set((st.found||[]).filter(id=>ids.has(id)));recent=(st.recent||[]).filter(id=>found.has(id));wrong=Number(st.wrong)||0;attempts=Number(st.attempts)||0;elapsed=Number(st.elapsed)||0;started=0;hinted=null;
 $('hintCard').hidden=true;$('scope').textContent=filter.region?regionName(filter.region):filter.country?countryName(filter.country):filter.continent?continents[filter.continent]:'Worldwide';
 $('scopeDetail').textContent=$('coverage').selectedOptions[0].textContent;
 $('guess').value='';notice(pool.length?found.size===pool.length?'Challenge complete!':'Name any airport in the selected region.':'No airports match these filters. Try a different coverage setting.');
 if(map){map.closePopup();fitMap();}render();$('guess').focus();
}
function render(){
 const n=found.size,t=pool.length,p=t?Math.round(n/t*1000)/10:0,complete=t>0&&n===t;
 $('found').textContent=n.toLocaleString();$('total').textContent=t.toLocaleString();$('remaining').textContent=(t-n).toLocaleString();$('percent').textContent=p+'%';$('progress').style.width=p+'%';$('progress').parentElement.setAttribute('aria-valuenow',p);$('accuracy').textContent=attempts+' '+(attempts===1?'guess':'guesses');$('time').textContent=timeText(clock());
 ['guess','submit','hint'].forEach(id=>$(id).disabled=!t||complete);$('answers').disabled=!t;$('reset').disabled=!t;$('fit').disabled=!t||!map;$('toggle').disabled=!t||!map;
 const recentList=$('recent');recentList.replaceChildren();const byId=new Map(pool.map(a=>[a.id,a]));
 for(const id of recent.slice(0,8)){const a=byId.get(id);if(!a)continue;const li=document.createElement('li'),code=document.createElement('span'),text=document.createElement('div'),strong=document.createElement('strong'),small=document.createElement('small');code.className='code';code.textContent=label(a);text.className='airport-name';strong.textContent=a.name;small.textContent=[a.city,countryName(a.country)].filter(Boolean).join(' · ');text.append(strong,small);li.append(code,text);recentList.append(li);}
 if(!recentList.children.length){const li=document.createElement('li'),p=document.createElement('p');p.textContent='Your correct guesses appear here.';li.append(p);recentList.append(li);}
 if(complete&&started){elapsed=clock();started=0;save();}
 scheduleDraw();
}
$('guessform').addEventListener('submit',e=>{
 e.preventDefault();const raw=$('guess').value.trim();if(!raw||!pool.length)return;
 if(!started)started=Date.now();
 const result=checkGuess(raw,idx,found);attempts++;
 if(result.status==='correct'){
  const a=result.airport;found.add(a.id);recent=[a.id,...recent];if(hinted===a.id){hinted=null;$('hintCard').hidden=true;}
  notice(found.size===pool.length?'Challenge complete! You discovered every airport.':label(a)+' — '+a.name,'correct');
  if(map){if(!map.getBounds().contains([a.lat,a.lon]))map.panTo([a.lat,a.lon]);popup(a);} $('guess').value='';
 }else if(result.status==='ambiguous'){notice('That matches multiple airports. Enter a more specific name or airport code.','ambiguous');}
 else if(result.status==='duplicate'){notice('You already discovered that airport.','ambiguous');}
 else{wrong++;notice('Not recognized in this challenge. Try an exact airport name or code.','incorrect');$('guess').select();}
 render();save();
});
$('continent').addEventListener('change',populateCountries);$('country').addEventListener('change',populateRegions);$('start').addEventListener('click',startChallenge);
$('retry').addEventListener('click',getData);
$('import').addEventListener('change',async e=>{try{const file=e.target.files[0];if(file)initialize(await file.text());}catch(err){$('loadingText').textContent=err.message;}});
$('fit').addEventListener('click',fitMap);
$('toggle').addEventListener('click',()=>{showUnknown=!showUnknown;$('toggle').textContent=showUnknown?'Hide unknown':'Show unknown';scheduleDraw();});
$('hint').addEventListener('click',()=>{
 const remaining=pool.filter(a=>!found.has(a.id));if(!remaining.length)return;
 const a=remaining[Math.floor(Math.random()*remaining.length)];hinted=a.id;
 const card=$('hintCard');card.replaceChildren();const strong=document.createElement('strong');strong.textContent='Location hint';card.append(strong,document.createTextNode([a.city||'Unknown city',regionName(a.region),countryName(a.country)].filter(Boolean).join(' · ')));card.hidden=false;
 if(map)map.setView([a.lat,a.lon],Math.max(5,map.getZoom()));notice('Find the highlighted airport.');scheduleDraw();$('guess').focus();
});
$('answers').addEventListener('click',()=>{const remaining=pool.filter(a=>!found.has(a.id)).sort((a,b)=>a.name.localeCompare(b.name));$('dialogTitle').textContent='Undiscovered airports';$('dialogText').textContent=remaining.length.toLocaleString()+' airports remain. Reviewing answers does not award points.';$('confirmReset').hidden=true;const list=$('answerList');list.replaceChildren();for(const a of remaining){const li=document.createElement('li'),b=document.createElement('strong');b.textContent=label(a);li.append(b,document.createTextNode(' '+a.name+' · '+countryName(a.country)));list.append(li);}$('dialog').showModal();});
$('reset').addEventListener('click',()=>{$('dialogTitle').textContent='Reset challenge?';$('dialogText').textContent='This will clear your current challenge’s saved discoveries and timer. Other challenges are unaffected.';$('answerList').replaceChildren();$('confirmReset').hidden=false;$('dialog').showModal();});
$('confirmReset').addEventListener('click',()=>{found.clear();recent=[];wrong=attempts=elapsed=started=0;hinted=null;$('hintCard').hidden=true;if(map)map.closePopup();save();render();notice('Challenge reset.');$('dialog').close();});
$('closeDialog').addEventListener('click',()=>$('dialog').close());
setInterval(()=>{if(started){$('time').textContent=timeText(clock());save();}},1000);window.addEventListener('pagehide',save);
setupMap();getData();
