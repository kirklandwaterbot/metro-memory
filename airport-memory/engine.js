/* Pure data and quiz functions, usable in browsers and Node. */
export function parseCSV(text) {
  const rows = []; let row = [], field = '', quoted = false;
  text = text.replace(/^\uFEFF/, '');
  for (let i=0;i<text.length;i++) {
    const c=text[i];
    if (quoted) {
      if(c==='"' && text[i+1]==='"'){field+='"';i++;}
      else if(c==='"') quoted=false;
      else field+=c;
    } else if(c==='"') quoted=true;
    else if(c===','){row.push(field);field='';}
    else if(c==='\n'){row.push(field);if(row.some(Boolean))rows.push(row);row=[];field='';}
    else if(c!=='\r') field+=c;
  }
  if(field||row.length){row.push(field);rows.push(row);}
  const headers=rows.shift()||[];
  return rows.map(r=>Object.fromEntries(headers.map((h,i)=>[h,r[i]??''])));
}
export const continents={AF:'Africa',AN:'Antarctica',AS:'Asia',EU:'Europe',NA:'North America',OC:'Oceania',SA:'South America'};
export function toAirport(r) {
  if(!['small_airport','medium_airport','large_airport','seaplane_base'].includes(r.type))return null;
  if(!r.latitude_deg||!r.longitude_deg||!r.name||!r.ident)return null;
  const lat=Number(r.latitude_deg),lon=Number(r.longitude_deg);
  if(!Number.isFinite(lat)||!Number.isFinite(lon)||Math.abs(lat)>90||Math.abs(lon)>180)return null;
  return {id:r.ident,name:r.name,lat,lon,type:r.type,continent:r.continent,country:r.iso_country,region:r.iso_region,city:r.municipality,scheduled:r.scheduled_service==='yes',iata:r.iata_code,icao:r.icao_code,gps:r.gps_code,local:r.local_code,keywords:r.keywords};
}
export function normalize(s='') {
  return s.normalize('NFKD').replace(/\p{M}/gu,'').toLowerCase().replace(/[^\p{L}\p{N}]/gu,'');
}
// Generic airport terms are stripped at the beginning/end, never from the middle of a name.
const genericTerms=[
 'internationalairport','regionalairport','municipalairport','internationalaerodrome','airport','airfield','aerodrome',
 'aeroportointernacional','aeroportointernazionale','aeropuertointernacional','aeroportinternational','aeroportinternacional','aeroport','aeropuerto','aeroporto','aeroportul','flughaffen','flughafen','luchthaven','vliegveld','lotnisko','letiste','letisko','aerodrom','havayolu','havalimani',
 'международныйаэропорт','аэропорт','аеропорт','летище','αεροδρομιο','مطارالدولي','مطار','فرودگاهبینالمللی','فرودگاه','נמלתעופה','حقلجوي',
 '国际机场','國際機場','国际機場','國際机场','航空港','机场','機場','국제공항','공항','国際空港','空港','国际空港','국제','สนามบินนานาชาติ','ท่าอากาศยานนานาชาติ','สนามบิน','ท่าอากาศยาน','sanbayquocte','sanbay','bandarudarainternasional','bandarudara','lapanganterbangantarabangsa','lapanganterbang',
 'अंतरराष्ट्रीयहवाईअड्डा','अंतर्राष्ट्रीयहवाईअड्डा','हवाईअड्डा','विमानतल','বিমানবন্দর','আন্তর্জাতিকবিমানবন্দর','விமானநிலையம்','വിമാനത്താവളം',
 'guojijichang','jichang','guojijichang','gwokzaigeicoeng','geicoeng','gugjegonghang','gonghang','kokusaikuukou','kuukou','kuko','aeroportu'
].map(normalize).sort((a,b)=>b.length-a.length);
export function nameAliases(s='') {
 const base=normalize(s);if(!base)return [];
 let short=base;
 for(let i=0;i<3;i++){
  const term=genericTerms.find(t=>short.length>t.length+2&&(short.startsWith(t)||short.endsWith(t)));
  if(!term)break;
  short=short.startsWith(term)?short.slice(term.length):short.slice(0,-term.length);
 }
 return [...new Set([base,short])].filter(x=>x.length>=2&&!genericTerms.includes(x));
}
const commonAliases={VHHH:['香港機場','香港机场','香港國際機場','香港国际机场','xianggang jichang','xianggang guoji jichang','hoeng gong gei coeng','Hong Kong Airport','Hong Kong','赤鱲角機場'],ZGGG:['广州机场','廣州機場','广州白云机场','廣州白雲機場','guangzhou jichang','guangzhou baiyun jichang'],ZGSZ:['深圳机场','深圳機場','shenzhen jichang','shenzhen baoan jichang'],VMMC:['澳门机场','澳門機場','aomen jichang']};
export function aliases(a,extra={}) {
 return [...new Set([a.id,a.iata,a.icao,a.gps,a.local].map(x=>normalize(x)).filter(x=>x.length>=2).concat([a.name,a.city,...(a.keywords||'').split(','),...(commonAliases[a.id]||[]),...(extra[a.id]||[])].flatMap(nameAliases)))];
}
export function filterAirports(airports, f) {
  return airports.filter(a=>(!f.continent||a.continent===f.continent)&&(!f.country||a.country===f.country)&&(!f.region||a.region===f.region)&&
    (f.coverage==='all'||(f.coverage==='iata'?!!a.iata:f.coverage==='major'?a.type==='large_airport':a.scheduled)));
}
export function createIndex(airports,extra={}) {
 const index=new Map(),codes=new Map();
 const add=(m,key,a)=>{if(!key)return;const list=m.get(key)||[];if(!list.some(x=>x.id===a.id))list.push(a);m.set(key,list);};
 for(const a of airports){
  for(const key of aliases(a,extra))add(index,key,a);
  for(const code of [a.id,a.iata,a.icao,a.gps,a.local])add(codes,normalize(code),a);
 }
 index.codes=codes;return index;
}
export function checkGuess(input,index,found) {
 const key=normalize(input);
 const exactCode=index.codes?.get(key), exactName=index.get(key);
 const candidates=exactCode?.length?exactCode:exactName?.length?exactName:[...new Map(nameAliases(input).flatMap(k=>index.get(k)||[]).map(a=>[a.id,a])).values()];
 const remaining=candidates.filter(a=>!found.has(a.id));
 return {status:remaining.length===1?'correct':remaining.length>1?'ambiguous':candidates.length?'duplicate':'incorrect',airport:remaining.length===1?remaining[0]:null,candidates:remaining};
}
