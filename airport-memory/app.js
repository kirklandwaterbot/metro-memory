import {parseCSV,toAirport,continents,filterAirports,createIndex,checkGuess,normalize} from './engine.js';
const $=id=>document.getElementById(id);
const base='https://raw.githubusercontent.com/davidmegginson/ourairports-data/main/';
const alternate='https://ourairports.com/data/';
const aliasBase='https://raw.githubusercontent.com/kirklandwaterbot/metro-memory/61fe61534527ea974d421fddc5da49ccfd469825/airport-memory/aliases/';
let aliasCatalog={};
let all=[],pool=[],idx=new Map(),found=new Set(),recent=[],wrong=0,attempts=0,started=0,elapsed=0,challengeKey='',filter={},countryNames={},regionNames={},hinted=null,showUnknown=true,map=null,mapReady=false,activePopup=null,renderedPool=null;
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
async function loadAliasCatalog(){
 // Prefer a local checkout; the live static site uses the public, versioned GitHub data.
 const roots=['./aliases/',aliasBase];let manifest,root;
 for(const candidate of roots)try{
  const r=await fetch(candidate+'manifest.json',{signal:AbortSignal.timeout(15000)});
  if(r.ok){manifest=await r.json();root=candidate;break;}
 }catch{}
 if(!manifest)return;
 const results=await Promise.allSettled(manifest.files.map(async file=>{
  const response=await fetch(root+file,{signal:AbortSignal.timeout(25000)});
  if(!response.ok)throw Error('Alias shard unavailable');
  const packed=Uint8Array.from(atob((await response.text()).trim()),c=>c.charCodeAt(0));
  return new Response(new Blob([packed]).stream().pipeThrough(new DecompressionStream('gzip'))).json();
 }));
 for(const r of results)if(r.status==='fulfilled')Object.assign(aliasCatalog,r.value);
 const completed=results.filter(r=>r.status==='fulfilled').length;
 const info=$('aliasInfo');if(info){info.textContent=completed===manifest.files.length?manifest.aliases.toLocaleString()+' multilingual names and romanizations ('+manifest.languages+' language codes).':Object.keys(aliasCatalog).length.toLocaleString()+' airports have loaded multilingual aliases.';}
}
async function getData(){
 loading('Downloading airport locations, regional information, and multilingual names.');
 try{
  const [data,c,r]=await Promise.all([fetchCSV('airports.csv'),fetchCSV('countries.csv').catch(()=>''),fetchCSV('regions.csv').catch(()=>''),loadAliasCatalog().catch(()=>{})]);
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
const emptyGeo=()=>({type:'FeatureCollection',features:[]});
const geoPoints=airports=>({type:'FeatureCollection',features:airports.map(a=>({type:'Feature',geometry:{type:'Point',coordinates:[a.lon,a.lat]},properties:{id:a.id,code:label(a)}}))});
const fallbackStyle={version:8,sources:{geography:{type:'geojson',data:'./map.geojson',attribution:'Natural Earth (public domain)'}},layers:[
 {id:'water',type:'background',paint:{'background-color':'#dce9eb'}},
 {id:'land',type:'fill',source:'geography',paint:{'fill-color':'#f3f5ef'}},
 {id:'borders',type:'line',source:'geography',paint:{'line-color':'#a8bfc1','line-width':0.8}}
]};
async function setupMap(){
 if(!window.maplibregl){notice('Map library unavailable. The text quiz still works.');return;}
 let style=fallbackStyle,vector=false;
 try{
  const r=await fetch('https://tiles.openfreemap.org/styles/positron',{signal:AbortSignal.timeout(7000)});
  if(!r.ok)throw Error('Map style unavailable');style=await r.json();
  // Airport and city labels give away answers; keep the geographic, road and water layers instead.
  style.layers=style.layers.filter(l=>l.type!=='symbol'&&!/aeroway|airport/i.test(l.id));
  if(style.sources.openmaptiles)style.sources.openmaptiles.attribution='<a href="https://openfreemap.org/">OpenFreeMap</a> © <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>';
  vector=true;
 }catch{}
 try{
  map=new maplibregl.Map({container:'map',style,center:[0,20],zoom:1.4,minZoom:0,maxZoom:15,maxPitch:0,dragRotate:false,pitchWithRotate:false,renderWorldCopies:true,attributionControl:true});
 }catch(e){notice('WebGL is unavailable in this browser. Airport guessing still works.');return;}
 map.addControl(new maplibregl.NavigationControl({showCompass:false}),'bottom-right');
 let usingVector=vector,baseErrors=0;
 map.on('error',e=>{
  if(usingVector&&++baseErrors>=5){usingVector=false;mapReady=false;renderedPool=null;map.setStyle(fallbackStyle);}
 });
 map.on('style.load',()=>{
  mapReady=true;renderedPool=null;installAirportLayers();scheduleDraw();fitMap();render();
 });
 map.on('click','airport-discovered',e=>{
  const id=e.features?.[0]?.properties?.id;const a=pool.find(p=>p.id===id);if(a)popup(a);
 });
 map.on('mouseenter','airport-discovered',()=>{map.getCanvas().style.cursor='pointer';});
 map.on('mouseleave','airport-discovered',()=>{map.getCanvas().style.cursor='';});
 new ResizeObserver(()=>map?.resize()).observe($('mapwrap'));
}
function installAirportLayers(){
 if(map.getSource('airport-all'))return;
 for(const id of ['airport-all','airport-known','airport-hint']) map.addSource(id,{type:'geojson',data:emptyGeo()});
 map.addLayer({id:'airport-unknown',type:'circle',source:'airport-all',paint:{
  'circle-radius':['interpolate',['linear'],['zoom'],0,1.1,2,1.9,5,3.2,9,4.5,13,5.5],
  'circle-color':'#819ba3','circle-opacity':.76,'circle-stroke-width':0}});
 map.addLayer({id:'airport-discovered',type:'circle',source:'airport-known',paint:{
  'circle-radius':['interpolate',['linear'],['zoom'],0,3,3,4.5,7,6,13,8],
  'circle-color':'#008e7f','circle-stroke-color':'#fff','circle-stroke-width':1.3}});
 map.addLayer({id:'airport-highlight',type:'circle',source:'airport-hint',paint:{
  'circle-radius':8,'circle-color':'#d58c21','circle-stroke-color':'#fff','circle-stroke-width':2}});
}
function closePopup(){if(activePopup){activePopup.remove();activePopup=null;}}
function popup(a){if(!mapReady)return;closePopup();const box=document.createElement('div');const b=document.createElement('b');b.textContent=label(a)+' — '+a.name;box.append(b,document.createTextNode([a.city,regionName(a.region),countryName(a.country)].filter(Boolean).join(' · ')));activePopup=new maplibregl.Popup({closeButton:true,offset:10}).setLngLat([a.lon,a.lat]).setDOMContent(box).addTo(map);}
function scheduleDraw(){
 if(!mapReady||!map.getSource('airport-all'))return;
 // MapLibre owns the map and airport geometry. Only challenge/guess changes update data;
 // all drag, zoom and animation frames project the positions together in WebGL.
 if(renderedPool!==pool){map.getSource('airport-all').setData(geoPoints(pool));renderedPool=pool;}
 map.getSource('airport-known').setData(geoPoints(pool.filter(a=>found.has(a.id))));
 map.getSource('airport-hint').setData(geoPoints(pool.filter(a=>a.id===hinted&&!found.has(a.id))));
 map.setLayoutProperty('airport-unknown','visibility',showUnknown?'visible':'none');
}
function fitMap(){
 if(!mapReady||!pool.length)return;
 if(!filter.continent&&!filter.country&&!filter.region){
  const size=map.getContainer().clientWidth;map.jumpTo({center:[0,15],zoom:Math.max(0,Math.min(1.5,Math.log2(size/512)))});return;
 }
 const bounds=new maplibregl.LngLatBounds();for(const a of pool)bounds.extend([a.lon,a.lat]);
 map.fitBounds(bounds,{padding:55,maxZoom:10,duration:450});
}
function currentFilter(){return {continent:$('continent').value,country:$('country').value,region:$('region').value,coverage:$('coverage').value};}
function saved(){try{return JSON.parse(localStorage.getItem(challengeKey)||'{}');}catch{return {};}}
function save(){if(!challengeKey)return;try{localStorage.setItem(challengeKey,JSON.stringify({found:[...found],recent,wrong,attempts,elapsed:clock()}));}catch{}}
function clock(){return elapsed+(started?Math.floor((Date.now()-started)/1000):0);}
function timeText(n){const h=Math.floor(n/3600),m=Math.floor(n/60)%60,s=n%60;return (h?h+':':'')+String(m).padStart(2,'0')+':'+String(s).padStart(2,'0');}
function startChallenge(){
 save();filter=currentFilter();pool=filterAirports(all,filter);idx=createIndex(pool,aliasCatalog);
 challengeKey='airport-memory:v1:'+JSON.stringify(filter);
 const st=saved(),ids=new Set(pool.map(a=>a.id));found=new Set((st.found||[]).filter(id=>ids.has(id)));recent=(st.recent||[]).filter(id=>found.has(id));wrong=Number(st.wrong)||0;attempts=Number(st.attempts)||0;elapsed=Number(st.elapsed)||0;started=0;hinted=null;
 $('hintCard').hidden=true;$('scope').textContent=filter.region?regionName(filter.region):filter.country?countryName(filter.country):filter.continent?continents[filter.continent]:'Worldwide';
 $('scopeDetail').textContent=$('coverage').selectedOptions[0].textContent;
 $('guess').value='';notice(pool.length?found.size===pool.length?'Challenge complete!':'Name any airport in the selected region.':'No airports match these filters. Try a different coverage setting.');
 if(mapReady){closePopup();fitMap();}render();$('guess').focus();
}
function render(){
 const n=found.size,t=pool.length,p=t?Math.round(n/t*1000)/10:0,complete=t>0&&n===t;
 $('found').textContent=n.toLocaleString();$('total').textContent=t.toLocaleString();$('remaining').textContent=(t-n).toLocaleString();$('percent').textContent=p+'%';$('progress').style.width=p+'%';$('progress').parentElement.setAttribute('aria-valuenow',p);$('accuracy').textContent=attempts+' '+(attempts===1?'guess':'guesses');$('time').textContent=timeText(clock());
 ['guess','submit','hint'].forEach(id=>$(id).disabled=!t||complete);$('answers').disabled=!t;$('reset').disabled=!t;$('fit').disabled=!t||!mapReady;$('toggle').disabled=!t||!mapReady;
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
  if(mapReady){if(!map.getBounds().contains([a.lon,a.lat]))map.easeTo({center:[a.lon,a.lat],duration:450});popup(a);} $('guess').value='';
 }else if(result.status==='ambiguous'){notice('That matches multiple airports. Enter a more specific name or airport code.','ambiguous');}
 else if(result.status==='duplicate'){notice('You already discovered that airport.','ambiguous');}
 else{wrong++;notice('Not recognized in this challenge. Try another local name, romanization, or airport code.','incorrect');$('guess').select();}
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
 if(mapReady)map.easeTo({center:[a.lon,a.lat],zoom:Math.max(5,map.getZoom()),duration:450});notice('Find the highlighted airport.');scheduleDraw();$('guess').focus();
});
$('answers').addEventListener('click',()=>{const remaining=pool.filter(a=>!found.has(a.id)).sort((a,b)=>a.name.localeCompare(b.name));$('dialogTitle').textContent='Undiscovered airports';$('dialogText').textContent=remaining.length.toLocaleString()+' airports remain. Reviewing answers does not award points.';$('confirmReset').hidden=true;const list=$('answerList');list.replaceChildren();for(const a of remaining){const li=document.createElement('li'),b=document.createElement('strong');b.textContent=label(a);li.append(b,document.createTextNode(' '+a.name+' · '+countryName(a.country)));list.append(li);}$('dialog').showModal();});
$('reset').addEventListener('click',()=>{$('dialogTitle').textContent='Reset challenge?';$('dialogText').textContent='This will clear your current challenge’s saved discoveries and timer. Other challenges are unaffected.';$('answerList').replaceChildren();$('confirmReset').hidden=false;$('dialog').showModal();});
$('confirmReset').addEventListener('click',()=>{found.clear();recent=[];wrong=attempts=elapsed=started=0;hinted=null;$('hintCard').hidden=true;closePopup();save();render();notice('Challenge reset.');$('dialog').close();});
$('closeDialog').addEventListener('click',()=>$('dialog').close());
setInterval(()=>{if(started){$('time').textContent=timeText(clock());save();}},1000);window.addEventListener('pagehide',save);
setupMap();getData();
