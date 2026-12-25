// Illustrative data and project-authored styles. No official feature geometry or
// national symbol catalogue is embedded in these teaching examples.
const fields = (extra) => [{name:'name',type:'string',label:'Feature label'}, ...extra];
const symbol = (fill, stroke='#243e52', strokeWidth=1.2, size=11, shape='circle') => ({fill,stroke,strokeWidth,size,shape,opacity:0.9,dash:'solid'});
const feature = (id, type, coordinates, properties) => ({type:'Feature',id,geometry:{type,coordinates},properties});
const collection = features => ({type:'FeatureCollection',features});
const polygon = (x,y,w,h) => [[[x,y],[x+w,y],[x+w,y+h],[x,y+h],[x,y]]];
const common = (id,title,geometryType,featureClass,extra) => ({version:'1.0.0',id,title,layerName:'skg_demo',mapType:'reference',geometryType,featureClass,fields:fields(extra),crs:{data:'EPSG:4326',display:'EPSG:3857'},scale:{minDenominator:0,maxDenominator:500000},labeling:{enabled:true,field:'name',fontSize:12,color:'#183448',haloColor:'#ffffff',haloSize:1.5},provenance:{status:'illustrative',sourceIds:['skg-examples'],note:'Fictional features near 101.69 E, 3.13 N; colours are project examples, not official Malaysian symbols.'}});

const rivers = {...common('river-regime','River flow regime','polyline','skg:river',[{name:'regime',type:'string',label:'Flow regime'}]),mapType:'categorical',renderer:{type:'unique-value',field:'regime',classes:[
 {id:'perennial',label:'Perennial river',value:'perennial',symbol:symbol('#1579b9','#1579b9',3)},
 {id:'seasonal',label:'Seasonal stream',value:'seasonal',symbol:{...symbol('#3b9ccc','#3b9ccc',2),dash:'dash'}},
 {id:'channel',label:'Artificial channel',value:'artificial',symbol:symbol('#57baba','#57baba',1.5)}
],defaultSymbol:symbol('#8995a1','#8995a1',1)}};
const riverData = collection([
 feature(1,'LineString',[[101.663,3.148],[101.676,3.139],[101.688,3.134],[101.701,3.123],[101.720,3.112]],{name:'Demo River',regime:'perennial'}),
 feature(2,'LineString',[[101.666,3.119],[101.679,3.125],[101.688,3.134]],{name:'Western Stream',regime:'seasonal'}),
 feature(3,'LineString',[[101.718,3.148],[101.708,3.137],[101.701,3.123]],{name:'Eastern Stream',regime:'seasonal'}),
 feature(4,'LineString',[[101.699,3.149],[101.692,3.139],[101.688,3.134]],{name:'Demo Channel',regime:'artificial'})
]);

const land = {...common('land-cover','Land-cover classes','polygon','skg:land-cover',[{name:'cover',type:'string',label:'Cover category'}]),mapType:'categorical',renderer:{type:'unique-value',field:'cover',classes:[
 {id:'forest',label:'Forest',value:'forest',symbol:symbol('#8abc8f','#4e7654',1)},
 {id:'agriculture',label:'Agriculture',value:'agriculture',symbol:symbol('#e0cf84','#9c9058',1)},
 {id:'built',label:'Built area',value:'built',symbol:symbol('#c9a69a','#95695b',1)},
 {id:'water',label:'Waterbody',value:'water',symbol:symbol('#96cbe6','#4988ad',1)}
],defaultSymbol:symbol('#d2d8dd')}};
const landData = collection([
 feature(1,'Polygon',polygon(101.665,3.130,.019,.017),{name:'Demo woodland',cover:'forest'}),
 feature(2,'Polygon',polygon(101.685,3.131,.016,.016),{name:'Demo cropland',cover:'agriculture'}),
 feature(3,'Polygon',polygon(101.702,3.131,.016,.016),{name:'Demo settlement',cover:'built'}),
 feature(4,'Polygon',polygon(101.665,3.112,.026,.017),{name:'Demo fields',cover:'agriculture'}),
 feature(5,'Polygon',polygon(101.692,3.112,.026,.017),{name:'Demo lake',cover:'water'})
]);

const contours = {...common('contour-elevation','Elevation contours','polyline','skg:contour-line',[{name:'elevation',type:'number',label:'Elevation (m)'}]),mapType:'contour',labeling:{enabled:true,field:'elevation',fontSize:11,color:'#77512e',haloColor:'#ffffff',haloSize:1},renderer:{type:'class-breaks',field:'elevation',classes:[
 {id:'low',label:'0–100 m',min:0,max:100,symbol:symbol('#bf9871','#bf9871',1)},
 {id:'medium',label:'100–200 m',min:100,max:200,symbol:symbol('#9b6e43','#9b6e43',1.6)},
 {id:'high',label:'200–400 m',min:200,max:400,symbol:symbol('#68452b','#68452b',2.2)}
],defaultSymbol:symbol('#8b8b8b','#8b8b8b',1)}};
const contourData=collection([25,50,100,150,200,300].map((v,i)=>feature(i+1,'LineString',[[101.664+i*.001,3.114+i*.005],[101.679,3.118+i*.005],[101.695,3.115+i*.005],[101.719-i*.001,3.119+i*.005]],{name:`Contour ${v} m`,elevation:v})));

const density = {...common('population-density','Illustrative population density','polygon','skg:administrative-area',[{name:'density',type:'number',label:'People per km²'}]),mapType:'choropleth',renderer:{type:'class-breaks',field:'density',classes:[
 {id:'low',label:'0–100 people/km²',min:0,max:100,symbol:symbol('#eff3ff','#647f9b',1)},
 {id:'moderate',label:'100–250 people/km²',min:100,max:250,symbol:symbol('#bdd7e7','#647f9b',1)},
 {id:'high',label:'250–500 people/km²',min:250,max:500,symbol:symbol('#6baed6','#647f9b',1)},
 {id:'very-high',label:'500–1,000 people/km²',min:500,max:1000,symbol:symbol('#2171b5','#16466f',1)}
],defaultSymbol:symbol('#d4d4d4','#888888',1)}};
const densityData=collection([40,150,290,650,220,810].map((v,i)=>feature(i+1,'Polygon',polygon(101.663+(i%3)*.019,3.113+Math.floor(i/3)*.018,.017,.016),{name:`Demo zone ${i+1}`,density:v})));

const stations = {...common('monitoring-stations','Monitoring observations','point','skg:monitoring-station',[{name:'count',type:'number',label:'Observation count'}]),mapType:'graduated-symbol',renderer:{type:'class-breaks',field:'count',classes:[
 {id:'few',label:'0–20 observations',min:0,max:20,symbol:symbol('#f8b35d','#884a16',1.5,9)},
 {id:'some',label:'20–50 observations',min:20,max:50,symbol:symbol('#ed8b32','#884a16',1.5,16)},
 {id:'many',label:'50–101 observations',min:50,max:101,symbol:symbol('#c55d1b','#6e3211',1.5,24)}
],defaultSymbol:symbol('#b5b5b5','#666666',1,8)}};
const stationData=collection([[101.670,3.141,14],[101.689,3.139,42],[101.707,3.143,87],[101.674,3.119,7],[101.698,3.119,63],[101.716,3.118,22]].map(([x,y,count],i)=>feature(i+1,'Point',[x,y],{name:`Station ${i+1}`,count})));

const boundaries={...common('parcel-boundary','Parcel outlines','polygon','skg:land-parcel',[{name:'parcelCode',type:'string',label:'Illustrative parcel code'}]),renderer:{type:'single',symbol:{...symbol('#f4eee3','#ac742f',2),opacity:.5}}};
const parcelData=collection(Array.from({length:6},(_,i)=>feature(i+1,'Polygon',polygon(101.667+(i%3)*.017,3.115+Math.floor(i/3)*.017,.015,.015),{name:`Parcel ${i+1}`,parcelCode:`DEMO-${i+1}`})));

export const catalog={version:'1.0.0',extent:[101.659,3.109,101.724,3.152],defaultScale:45000,
 notice:'All preview features are synthetic teaching data. Generic example styles are not approved national symbols.',
 maps:[
 {id:'topographic',name:'Topographic reference',purpose:'Read surface features and spatial context',layers:['land-cover','river-regime','contour-elevation','monitoring-stations']},
 {id:'hydrography',name:'Hydrography',purpose:'Distinguish watercourse categories',layers:['river-regime']},
 {id:'demarcation',name:'Demarcation',purpose:'Inspect parcel outlines',layers:['parcel-boundary']},
 {id:'hypsography',name:'Hypsography',purpose:'Read elevation and relief',layers:['contour-elevation']},
 {id:'thematic',name:'Thematic density',purpose:'Compare normalized values across areas',layers:['population-density']},
 {id:'monitoring',name:'Monitoring',purpose:'Compare quantities at observation sites',layers:['monitoring-stations']}
 ],
 layers:[
 {style:land,data:landData,requirements:{geometryType:'polygon',measurement:'nominal',task:'categories',normalized:false}},
 {style:rivers,data:riverData,requirements:{geometryType:'polyline',measurement:'nominal',task:'categories',normalized:false}},
 {style:contours,data:contourData,requirements:{geometryType:'polyline',measurement:'ratio',task:'terrain',normalized:false,hasElevation:true}},
 {style:density,data:densityData,requirements:{geometryType:'polygon',measurement:'ratio',task:'compare',normalized:true}},
 {style:stations,data:stationData,requirements:{geometryType:'point',measurement:'ratio',task:'compare',normalized:false}},
 {style:boundaries,data:parcelData,requirements:{geometryType:'polygon',measurement:'nominal',task:'reference',normalized:false}}
 ]
};
