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
function nameAliases(s='') {
  let short=s.replace(/\b(international|regional|municipal|airport|aerodrome|airfield|air base|air force base|aéroport|aeropuerto|aeroporto)\b/giu,' ').trim();
  return [s,short].map(normalize).filter(Boolean);
}
export function aliases(a) {
  return [...new Set([a.id,a.iata,a.icao,a.gps,a.local,...nameAliases(a.name),...a.keywords.split(',').flatMap(nameAliases)].map(x=>normalize(x)).filter(x=>x.length>=2))];
}
export function filterAirports(airports, f) {
  return airports.filter(a=>(!f.continent||a.continent===f.continent)&&(!f.country||a.country===f.country)&&(!f.region||a.region===f.region)&&
    (f.coverage==='all'||(f.coverage==='iata'?!!a.iata:f.coverage==='major'?a.type==='large_airport':a.scheduled)));
}
export function createIndex(airports) {
  const index=new Map();
  for(const a of airports)for(const key of aliases(a)){ const list=index.get(key)||[];list.push(a);index.set(key,list); }
  return index;
}
export function checkGuess(input,index,found) {
  const candidates=index.get(normalize(input))||[];
  const remaining=candidates.filter(a=>!found.has(a.id));
  return {status:remaining.length===1?'correct':remaining.length>1?'ambiguous':candidates.length?'duplicate':'incorrect',airport:remaining.length===1?remaining[0]:null,candidates:remaining};
}
