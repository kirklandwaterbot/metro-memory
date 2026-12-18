import test from 'node:test';
import assert from 'node:assert/strict';
import {parseCSV,toAirport,filterAirports,createIndex,checkGuess} from './engine.js';
const csv='ident,type,name,latitude_deg,longitude_deg,continent,iso_country,iso_region,municipality,scheduled_service,icao_code,iata_code,gps_code,local_code,keywords\r\nKJFK,large_airport,"John F. Kennedy International Airport",40.6,-73.8,NA,US,US-NY,New York,yes,KJFK,JFK,,,Kennedy\r\nKLGA,medium_airport,LaGuardia Airport,40.7,-73.9,NA,US,US-NY,New York,yes,KLGA,LGA,,,\r\nCYYZ,large_airport,Toronto Pearson International Airport,43.6,-79.6,NA,CA,CA-ON,Toronto,yes,CYYZ,YYZ,,,Pearson\r\n00A,heliport,Helipad,40,-75,NA,US,US-PA,,no,,,,,';
const airports=parseCSV(csv).map(toAirport).filter(Boolean);
test('CSV supports escaped quotes and commas',()=>assert.deepEqual(parseCSV('a,b\r\n"one, two","he said ""yes"""\r\n'),[{a:'one, two',b:'he said "yes"'}]));
test('airport importer skips heliports',()=>assert.equal(airports.length,3));
test('country and subdivision filters',()=>assert.equal(filterAirports(airports,{country:'US',region:'US-NY',coverage:'scheduled'}).length,2));
test('major-airport filter',()=>assert.equal(filterAirports(airports,{coverage:'major'}).length,2));
test('codes, shortened names, aliases and duplicates',()=>{const idx=createIndex(airports);assert.equal(checkGuess('jfk',idx,new Set()).airport.id,'KJFK');assert.equal(checkGuess('John F Kennedy',idx,new Set()).status,'correct');assert.equal(checkGuess('pearson',idx,new Set()).airport.iata,'YYZ');assert.equal(checkGuess('LGA',idx,new Set(['KLGA'])).status,'duplicate');assert.equal(checkGuess('xyz',idx,new Set()).status,'incorrect');});
test('ambiguous guesses never award multiple points',()=>{const idx=createIndex([airports[0],{...airports[1],keywords:'Kennedy'}]);assert.equal(checkGuess('Kennedy',idx,new Set()).status,'ambiguous');});
test('Chinese characters and Pinyin for Hong Kong',()=>{
 const h={...airports[0],id:'VHHH',iata:'HKG',icao:'VHHH',name:'Hong Kong International Airport',city:'Hong Kong',keywords:''};
 const ix=createIndex([h],{VHHH:['香港機場','xianggangjichang','aeroportinternationaldehongkong']});
 for(const guess of ['xianggang jichang','香港机场','香港國際機場','Aéroport international de Hong Kong','HKG','Hong Kong Airport'])assert.equal(checkGuess(guess,ix,new Set()).airport.id,'VHHH',guess);
});
test('multilingual names from supplied catalog',()=>{
 const ix=createIndex(airports,{KJFK:['مطار جون إف كينيدي الدولي','约翰肯尼迪国际机场','john kennedy']});
 for(const guess of ['مطار جون إف كينيدي الدولي','约翰肯尼迪国际机场','john kennedy'])assert.equal(checkGuess(guess,ix,new Set()).airport.id,'KJFK');
});
