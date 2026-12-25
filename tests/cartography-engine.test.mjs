import test from 'node:test';
import assert from 'node:assert/strict';
import {validateStyle,toArcGIS,toSLD,symbolForFeature,recommendMap,buildWmsURL} from '../docs/cartography/style-engine.mjs';
import {catalog} from '../docs/cartography/catalog.mjs';

const symbol = (fill = '#ee7733') => ({fill,stroke:'#112233',strokeWidth:2,size:16,shape:'circle',opacity:0.8,dash:'solid'});
function fixture(type = 'single',geometryType = 'polygon') {
  const style = {
    version:'1.0.0',id:'skg:test-style',title:'Test & demonstration',layerName:'demo:features',featureClass:'skg:AdministrativeArea',geometryType,
    fields:[{name:'name',type:'string',label:'Name'},{name:'category',type:'string',label:'Category'},{name:'density',type:'number',label:'Density'}],
    crs:{data:'EPSG:4326',display:'EPSG:3857'},scale:{minDenominator:1000,maxDenominator:100000},
    renderer:{type:'single',symbol:symbol()},
    labeling:{enabled:true,field:'name',fontSize:12,color:'#123456',haloColor:'#ffffff',haloSize:2},
    provenance:{status:'illustrative',sourceIds:['ogc-sld']}
  };
  if (type === 'unique-value') style.renderer = {type,field:'category',classes:[
    {id:'urban',label:'Urban & built-up',value:'urban',symbol:symbol('#dd3344')},
    {id:'forest',label:'Forest',value:'forest',symbol:symbol('#227744')}
  ],defaultSymbol:symbol('#888888')};
  if (type === 'class-breaks') style.renderer = {type,field:'density',classes:[
    {id:'low',label:'0 to under 10',min:0,max:10,symbol:symbol('#eeeeee')},
    {id:'high',label:'10 to under 20',min:10,max:20,symbol:symbol('#2244aa')}
  ],defaultSymbol:symbol('#888888')};
  return style;
}

test('all three portable vector renderers validate across supported geometries',() => {
  for (const renderer of ['single','unique-value','class-breaks']) for (const geometry of ['point','polyline','polygon']) {
    assert.equal(validateStyle(fixture(renderer,geometry)).valid,true);
  }
});

test('ArcGIS output is SDK config with appropriate symbol types and px to pt conversion',() => {
  const point = toArcGIS(fixture('single','point'));
  assert.equal(point.renderer.type,'simple');
  assert.equal(point.renderer.symbol.type,'simple-marker');
  assert.equal(point.renderer.symbol.size,12);
  assert.equal(point.renderer.symbol.outline.width,1.5);
  assert.deepEqual(point.renderer.symbol.color,[238,119,51,0.8]);
  assert.equal(point.labelingInfo[0].symbol.font.size,9);
  assert.equal(point.labelingInfo[0].symbol.haloSize,1.5);
  assert.equal(toArcGIS(fixture('single','polyline')).renderer.symbol.type,'simple-line');
  assert.equal(toArcGIS(fixture()).renderer.symbol.type,'simple-fill');
  assert.ok(point.notes.some(note => note.includes('not pass')));
});

test('scale denominator names map explicitly to reversed ArcGIS scale names',() => {
  const style = fixture();
  const result = toArcGIS(style);
  assert.equal(result.minScale,100000);
  assert.equal(result.maxScale,1000);
  const sld = toSLD(style);
  assert.match(sld,/<sld:MinScaleDenominator>1000<\/sld:MinScaleDenominator>/);
  assert.match(sld,/<sld:MaxScaleDenominator>100000<\/sld:MaxScaleDenominator>/);
  style.scale = {minDenominator:0,maxDenominator:0};
  assert.equal(toArcGIS(style).minScale,0);
  assert.doesNotMatch(toSLD(style),/<sld:(Min|Max)ScaleDenominator>/);
});

test('numeric class boundaries are [min,max), preserve zero and default missing values',() => {
  const style = fixture('class-breaks');
  for (const value of [0,0.1,9.999]) assert.equal(symbolForFeature(style,{density:value}).fill,'#eeeeee');
  for (const value of [10,10.1,19.999]) assert.equal(symbolForFeature(style,{density:value}).fill,'#2244aa');
  for (const value of [-1,20,21,null,undefined,NaN,Infinity,'0','10','',false]) assert.equal(symbolForFeature(style,{density:value}).fill,'#888888');
  assert.equal(symbolForFeature(style,{}).fill,'#888888');
  delete style.renderer.defaultSymbol;
  assert.equal(symbolForFeature(style,{density:null}),null);
});

test('ArcGIS generated Arcade removes shared-boundary and null coercion ambiguity',() => {
  const result = toArcGIS(fixture('class-breaks'));
  assert.equal(result.renderer.type,'class-breaks');
  assert.equal(result.renderer.field,undefined);
  assert.match(result.renderer.valueExpression,/v >= 0 && v < 10/);
  assert.match(result.renderer.valueExpression,/v >= 10 && v < 20/);
  assert.match(result.renderer.valueExpression,/IsEmpty\(v\).*TypeOf\(v\)/);
  assert.match(result.renderer.valueExpression,/return -1;/);
  assert.equal(result.renderer.classBreakInfos[0].minValue,0.25);
  assert.equal(result.renderer.classBreakInfos[0].maxValue,0.75);
  assert.equal(result.renderer.classBreakInfos[1].minValue,1.25);
});

test('SLD has 1.0 namespaces, explicit interval predicates and ElseFilter',() => {
  const sld = toSLD(fixture('class-breaks'));
  assert.match(sld,/version="1.0.0"/);
  assert.match(sld,/xmlns:sld="http:\/\/www.opengis.net\/sld"/);
  assert.match(sld,/xmlns:ogc="http:\/\/www.opengis.net\/ogc"/);
  assert.match(sld,/<ogc:PropertyIsGreaterThanOrEqualTo>/);
  assert.match(sld,/<ogc:PropertyIsLessThan>/);
  assert.match(sld,/<sld:ElseFilter\/>/);
  assert.doesNotMatch(sld,/<se:/);
  assert.match(sld,/<sld:Name>demo:features<\/sld:Name>/);
});

test('SLD escapes title, category and class labels instead of injecting markup',() => {
  const style = fixture('unique-value');
  style.title = 'A < B & "quoted"';
  style.renderer.classes[0].value = '</ogc:Literal><script>alert(1)</script>';
  style.renderer.classes[0].label = '"Urban" <town> & city';
  const sld = toSLD(style);
  assert.match(sld,/A &lt; B &amp; &quot;quoted&quot;/);
  assert.match(sld,/&lt;\/ogc:Literal&gt;&lt;script&gt;/);
  assert.match(sld,/&quot;Urban&quot; &lt;town&gt; &amp; city/);
  assert.doesNotMatch(sld,/<script>/);
});

test('unique values preserve string/number distinction and default nulls',() => {
  const style = fixture('unique-value');
  assert.equal(symbolForFeature(style,{category:'urban'}).fill,'#dd3344');
  assert.equal(symbolForFeature(style,{category:null}).fill,'#888888');
  style.renderer.field = 'density';
  style.renderer.classes[0].value = 1;
  style.renderer.classes[1].value = 2;
  assert.equal(symbolForFeature(style,{density:1}).fill,'#dd3344');
  assert.equal(symbolForFeature(style,{density:'1'}).fill,'#888888');
});

test('label placement follows geometry, with consistent pixel sizes in SLD',() => {
  const line = fixture('single','polyline');
  assert.equal(toArcGIS(line).labelingInfo[0].labelPlacement,'center-along');
  assert.match(toSLD(line),/<sld:LinePlacement\/>/);
  assert.match(toSLD(line),/<sld:CssParameter name="font-size">12<\/sld:CssParameter>/);
  line.labeling.enabled = false;
  assert.deepEqual(toArcGIS(line).labelingInfo,[]);
  assert.doesNotMatch(toSLD(line),/<sld:TextSymbolizer>/);
});

test('unsupported geometry, unsafe fields and symbols are rejected before compilation',() => {
  const mutations = [
    style => {style.geometryType = 'raster';},
    style => {style.fields[0].name = 'name;alert(1)';},
    style => {style.renderer.symbol.fill = 'url(javascript:alert(1))';},
    style => {style.renderer.symbol.size = NaN;},
    style => {style.renderer.symbol.opacity = 2;},
    style => {style.renderer.symbol.shape = 'script';},
    style => {style.labeling.field = 'missing';},
    style => {style.scale = {minDenominator:100000,maxDenominator:5000};},
    style => {style.crs.data = 'WGS84';},
    style => {style.title = '\u0001invalid';}
  ];
  for (const mutate of mutations) {
    const style = fixture(); mutate(style);
    assert.equal(validateStyle(style).valid,false);
    assert.throws(() => toArcGIS(style));
    assert.throws(() => toSLD(style));
  }
});

test('overlap, out-of-order breaks and duplicates fail; gaps produce warnings',() => {
  const style = fixture('class-breaks');
  style.renderer.classes[1].min = 9;
  assert.equal(validateStyle(style).valid,false);
  style.renderer.classes[1].min = 11;
  assert.equal(validateStyle(style).valid,true);
  assert.ok(validateStyle(style).warnings.some(warning => warning.includes('gap')));
  const categorical = fixture('unique-value');
  categorical.renderer.classes[1].value = 'urban';
  assert.equal(validateStyle(categorical).valid,false);
});

test('exports do not mutate the canonical model',() => {
  const style = fixture('class-breaks');
  const before = JSON.stringify(style);
  toArcGIS(style); toSLD(style); symbolForFeature(style,{density:1});
  assert.equal(JSON.stringify(style),before);
});

test('WMS1.1.1 URL uses lon/lat BBOX with SRS and generated SLD',() => {
  const url = new URL(buildWmsURL({endpoint:'https://geo.example.org/geoserver/wms?SRS=wrong&token=old',layerName:'workspace:parcels',style:fixture(),bbox:[100,1,104,5],width:800,height:500}));
  assert.equal(url.searchParams.get('VERSION'),'1.1.1');
  assert.equal(url.searchParams.get('SRS'),'EPSG:4326');
  assert.equal(url.searchParams.get('BBOX'),'100,1,104,5');
  assert.equal(url.searchParams.get('WIDTH'),'800');
  assert.equal(url.searchParams.has('token'),false);
  assert.equal(url.searchParams.has('CRS'),false);
  assert.match(url.searchParams.get('SLD_BODY'),/<sld:Name>workspace:parcels<\/sld:Name>/);
});

test('WMS blocks mixed-content endpoints, embedded credentials and malformed extent',() => {
  const args = {endpoint:'https://geo.example.org/wms',layerName:'demo:features',style:fixture(),bbox:[100,1,104,5]};
  assert.throws(() => buildWmsURL({...args,endpoint:'http://geo.example.org/wms'}));
  assert.throws(() => buildWmsURL({...args,endpoint:'https://user:secret@geo.example.org/wms'}));
  assert.throws(() => buildWmsURL({...args,bbox:[104,1,100,5]}));
  assert.throws(() => buildWmsURL({...args,bbox:[100,-91,104,5]}));
  assert.throws(() => buildWmsURL({...args,width:0}));
  assert.throws(() => buildWmsURL({...args,format:'text/html'}));
});

test('map recommendations distinguish areal counts, rates, categories and terrain',() => {
  assert.equal(recommendMap({geometryType:'polygon',measurement:'rate',task:'compare'}).mapType,'Choropleth map');
  const totals = recommendMap({geometryType:'polygon',measurement:'count',task:'compare'});
  assert.equal(totals.mapType,'Graduated symbol map');
  assert.ok(totals.warnings.some(warning => warning.includes('normalize')));
  assert.equal(recommendMap({geometryType:'polygon',measurement:'nominal',task:'categories'}).rendererType,'unique-value');
  assert.equal(recommendMap({geometryType:'polyline',task:'routing'}).mapType,'Network reference map');
  const terrain = recommendMap({geometryType:'polygon',hasElevation:true,hasTime:true});
  assert.ok(terrain.warnings.some(warning => warning.includes('not implemented')));
  assert.ok(terrain.ruleIds.includes('temporal-comparison'));
});

test('every catalog style validates and compiles in both export formats',() => {
  assert.equal(catalog.layers.length,6);
  for (const {style,data} of catalog.layers) {
    const validation = validateStyle(style);
    assert.equal(validation.valid,true,`${style.id}: ${validation.errors.join('; ')}`);
    assert.ok(toSLD(style).includes('StyledLayerDescriptor'));
    assert.ok(toArcGIS(style).renderer.type);
    for (const feature of data.features) assert.ok(symbolForFeature(style,feature.properties));
  }
});

test('catalog recommendations match purpose and preserve normalized-vs-total distinction',() => {
  const expected = ['Categorical thematic map','Categorical thematic map','Hypsographic / terrain map','Choropleth map','Graduated symbol map','Reference map'];
  catalog.layers.forEach(({requirements},index) => assert.equal(recommendMap(requirements).mapType,expected[index]));
  const ratio = recommendMap({geometryType:'polygon',measurement:'ratio',task:'compare',normalized:false});
  assert.equal(ratio.mapType,'Graduated symbol map');
  assert.ok(ratio.warnings.some(warning => warning.includes('does not identify a rate')));
  assert.equal(recommendMap({geometryType:'polygon',measurement:'ratio',task:'compare',normalized:true}).mapType,'Choropleth map');
});
