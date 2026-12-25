/**
 * SKG portable vector portrayal profile 1.0.
 *
 * This is an SKG exchange model, not a new OGC standard. Exports target
 * ArcGIS Maps SDK constructor/autocast properties and OGC SLD 1.0.
 * Numeric intervals use [min, max); null, NaN and non-numbers are unmatched.
 * Scale intervals use [minDenominator, maxDenominator), where 0 is unbounded.
 * Symbol/label lengths are CSS pixels. ArcGIS numeric symbol sizes are points.
 *
 * Primary references:
 * https://developers.arcgis.com/javascript/latest/references/core/renderers/ClassBreaksRenderer/
 * https://developers.arcgis.com/javascript/latest/references/core/symbols/SimpleMarkerSymbol/
 * https://docs.geoserver.org/latest/en/user/styling/sld/reference/rules/
 * https://www.ogc.org/standards/sld/
 */

export const PROFILE_VERSION = '1.0.0';
export const CLASS_INTERVAL = '[min, max)';
const GEOMETRIES = new Set(['point', 'polyline', 'polygon']);
const RENDERERS = new Set(['single', 'unique-value', 'class-breaks']);
const FIELDS = /^[A-Za-z_][A-Za-z0-9_]{0,63}$/;
const LAYER_NAMES = /^[A-Za-z_][A-Za-z0-9_.:-]{0,200}$/;
const RESERVED = new Set(['__proto__', 'prototype', 'constructor']);
const HEX = /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/;
const CRS = /^EPSG:[1-9][0-9]{0,6}$/;
const INVALID_XML = /[\u0000-\u0008\u000b\u000c\u000e-\u001f]/;
const BASE_SYMBOL = Object.freeze({fill:'#e67c32',stroke:'#29435b',strokeWidth:1,size:12,shape:'circle',opacity:0.9,dash:'solid'});
const own = (object, key) => Object.prototype.hasOwnProperty.call(object, key);
const object = v => v !== null && typeof v === 'object' && !Array.isArray(v);
const finite = v => typeof v === 'number' && Number.isFinite(v);
const clone = v => JSON.parse(JSON.stringify(v));
const text = (v, fallback = '') => typeof v === 'string' ? v : fallback;
const normalizedSymbol = symbol => ({...BASE_SYMBOL,...symbol});

function validateSymbol(symbol, path, errors) {
  if (!object(symbol)) { errors.push(`${path} must be a symbol object.`); return; }
  for (const key of ['fill','stroke']) if (own(symbol,key) && !HEX.test(symbol[key])) errors.push(`${path}.${key} must be a #RGB or #RRGGBB colour.`);
  for (const [key,min,max] of [['strokeWidth',0,24],['size',1,128],['opacity',0,1]]) {
    if (own(symbol,key) && (!finite(symbol[key]) || symbol[key] < min || symbol[key] > max)) errors.push(`${path}.${key} must be a number between ${min} and ${max}.`);
  }
  if (own(symbol,'shape') && !['circle','square','triangle'].includes(symbol.shape)) errors.push(`${path}.shape supports circle, square or triangle.`);
  if (own(symbol,'dash') && !['solid','dash','dot'].includes(symbol.dash)) errors.push(`${path}.dash supports solid, dash or dot.`);
}

export function validateStyle(style) {
  const errors = [], warnings = [];
  if (!object(style)) return {valid:false,errors:['Style must be a JSON object.'],warnings};
  if (style.version !== PROFILE_VERSION) errors.push(`Style version must be ${PROFILE_VERSION}.`);
  for (const key of ['id','title','featureClass']) {
    if (typeof style[key] !== 'string' || !style[key].trim() || style[key].length > 500 || INVALID_XML.test(style[key])) errors.push(`${key} must be non-empty text of at most 500 characters without XML control characters.`);
  }
  if (!GEOMETRIES.has(style.geometryType)) errors.push('geometryType must be point, polyline or polygon. Raster, hillshade and 3D symbolizers require a separate adapter.');
  if (style.layerName && !LAYER_NAMES.test(style.layerName)) errors.push('layerName must be a valid layer identifier (workspace:layer is supported).');
  if (!object(style.crs) || !CRS.test(style.crs.data || '') || !CRS.test(style.crs.display || '')) errors.push('crs.data and crs.display must use EPSG:number identifiers.');
  else if (style.crs.data !== style.crs.display) warnings.push('Data CRS and display CRS differ. The style does not transform coordinates; use the map engine or GeoServer to perform the coordinate operation.');
  if (!object(style.scale)) errors.push('scale must specify minDenominator and maxDenominator; 0 means unbounded.');
  else {
    for (const key of ['minDenominator','maxDenominator']) if (!finite(style.scale[key]) || style.scale[key] < 0) errors.push(`scale.${key} must be a finite non-negative number.`);
    if (style.scale.maxDenominator > 0 && style.scale.minDenominator >= style.scale.maxDenominator) errors.push('scale.minDenominator must be smaller than the non-zero maxDenominator.');
  }
  const fields = Array.isArray(style.fields) ? style.fields : [];
  if (!Array.isArray(style.fields)) errors.push('fields must be an array.');
  const fieldMap = new Map();
  fields.forEach((field,index) => {
    if (!object(field) || !FIELDS.test(field.name || '') || RESERVED.has(field.name)) { errors.push(`fields[${index}] has an invalid field identifier.`); return; }
    if (fieldMap.has(field.name)) errors.push(`Duplicate field ${field.name}.`);
    if (!['string','number'].includes(field.type)) errors.push(`Field ${field.name} type must be string or number.`);
    fieldMap.set(field.name,field);
  });
  const renderer = style.renderer;
  if (!object(renderer) || !RENDERERS.has(renderer.type)) errors.push('renderer.type must be single, unique-value or class-breaks.');
  else {
    if (renderer.type === 'single') validateSymbol(renderer.symbol,'renderer.symbol',errors);
    else {
      if (!FIELDS.test(renderer.field || '') || RESERVED.has(renderer.field) || !fieldMap.has(renderer.field)) errors.push('renderer.field must refer to a declared field.');
      const classes = Array.isArray(renderer.classes) ? renderer.classes : [];
      if (!classes.length || classes.length > 32) errors.push('Classified rendering requires between 1 and 32 classes.');
      if (renderer.type === 'class-breaks' && fieldMap.get(renderer.field)?.type !== 'number') errors.push('class-breaks requires a numeric field.');
      const ids = new Set(), values = new Set();
      let previousMax = -Infinity;
      classes.forEach((entry,index) => {
        if (!object(entry)) {errors.push(`renderer.classes[${index}] must be an object.`);return;}
        if (typeof entry.id !== 'string' || !entry.id || entry.id.length > 200 || INVALID_XML.test(entry.id)) errors.push(`Class ${index+1} requires an id.`);
        if (ids.has(entry.id)) errors.push(`Duplicate class id ${entry.id}.`);
        ids.add(entry.id);
        if (typeof entry.label !== 'string' || !entry.label || entry.label.length > 500 || INVALID_XML.test(entry.label)) errors.push(`Class ${index+1} requires a label.`);
        validateSymbol(entry.symbol,`renderer.classes[${index}].symbol`,errors);
        if (renderer.type === 'unique-value') {
          const expectedType = fieldMap.get(renderer.field)?.type;
          if (expectedType && typeof entry.value !== expectedType) errors.push(`Class ${entry.id} value must be ${expectedType}.`);
          if (typeof entry.value === 'number' && !finite(entry.value)) errors.push(`Class ${entry.id} has a non-finite value.`);
          if (typeof entry.value === 'string' && (entry.value.length > 500 || INVALID_XML.test(entry.value))) errors.push(`Class ${entry.id} has an invalid category value.`);
          const token = `${typeof entry.value}:${entry.value}`;
          if (values.has(token)) errors.push(`Duplicate category value ${entry.value}.`);
          values.add(token);
        } else {
          if (!finite(entry.min) || !finite(entry.max) || entry.min >= entry.max) errors.push(`Class ${entry.id} needs finite min < max.`);
          if (entry.min < previousMax) errors.push(`Class ${entry.id} overlaps an earlier class or is out of order.`);
          if (index > 0 && entry.min > previousMax) warnings.push(`There is an unclassified gap before ${entry.label}; it uses the default symbol.`);
          previousMax = entry.max;
        }
      });
      if (renderer.defaultSymbol != null) validateSymbol(renderer.defaultSymbol,'renderer.defaultSymbol',errors);
      warnings.push('Unmatched and missing attribute values use the default symbol, or remain unrendered if no default symbol is defined.');
    }
  }
  if (style.labeling != null) {
    const labeling = style.labeling;
    if (!object(labeling) || typeof labeling.enabled !== 'boolean') errors.push('labeling.enabled must be true or false.');
    else if (labeling.enabled) {
      if (!FIELDS.test(labeling.field || '') || RESERVED.has(labeling.field) || !fieldMap.has(labeling.field)) errors.push('labeling.field must refer to a declared field.');
      for (const [key,min,max] of [['fontSize',6,40],['haloSize',0,8]]) if (!finite(labeling[key]) || labeling[key] < min || labeling[key] > max) errors.push(`labeling.${key} must be between ${min} and ${max} pixels.`);
      for (const key of ['color','haloColor']) if (!HEX.test(labeling[key] || '')) errors.push(`labeling.${key} must be a hexadecimal colour.`);
      warnings.push('Label placement, collisions, line dashes and display scale can differ between rendering engines; visual parity needs deployment review.');
    }
  }
  if (!style.provenance?.sourceIds?.length) warnings.push('No standards/source references are attached; this style is an illustrative local draft.');
  return {valid:errors.length === 0,errors,warnings};
}

function assertStyle(style) {
  const result = validateStyle(style);
  if (!result.valid) throw new Error(result.errors.join('\n'));
  return result;
}

export function symbolForFeature(style, attributes = {}) {
  assertStyle(style);
  const renderer = style.renderer;
  if (renderer.type === 'single') return clone(normalizedSymbol(renderer.symbol));
  const value = object(attributes) && own(attributes,renderer.field) ? attributes[renderer.field] : undefined;
  let entry;
  if (renderer.type === 'unique-value' && value != null) entry = renderer.classes.find(item => item.value === value);
  if (renderer.type === 'class-breaks' && finite(value)) entry = renderer.classes.find(item => value >= item.min && value < item.max);
  const symbol = entry?.symbol ?? renderer.defaultSymbol;
  return symbol ? clone(normalizedSymbol(symbol)) : null;
}

function rgba(hex, opacity = 1) {
  let value = hex.slice(1);
  if (value.length === 3) value = [...value].map(c => c+c).join('');
  return [parseInt(value.slice(0,2),16),parseInt(value.slice(2,4),16),parseInt(value.slice(4,6),16),opacity];
}

function sdkSymbol(symbol,geometryType) {
  if (!symbol) return null;
  const s = normalizedSymbol(symbol);
  const outline = {type:'simple-line',color:rgba(s.stroke,s.opacity),width:s.strokeWidth*0.75,style:s.dash};
  if (geometryType === 'point') return {type:'simple-marker',style:s.shape,color:rgba(s.fill,s.opacity),size:s.size*0.75,outline};
  if (geometryType === 'polyline') return outline;
  return {type:'simple-fill',color:rgba(s.fill,s.opacity),style:'solid',outline};
}

export function toArcGIS(style) {
  const validation = assertStyle(style), source = style.renderer;
  let renderer;
  if (source.type === 'single') renderer = {type:'simple',symbol:sdkSymbol(source.symbol,style.geometryType),label:style.title};
  else if (source.type === 'unique-value') renderer = {
    type:'unique-value',field:source.field,defaultLabel:'Unmatched or missing',
    defaultSymbol:sdkSymbol(source.defaultSymbol,style.geometryType),
    uniqueValueInfos:source.classes.map(entry => ({value:entry.value,label:entry.label,symbol:sdkSymbol(entry.symbol,style.geometryType)}))
  };
  else {
    // Explicit classification avoids contradictory SDK descriptions of shared
    // min/max boundaries. The numeric result sits strictly inside its SDK bin.
    const expression = [
      `var v = $feature[${JSON.stringify(source.field)}];`,
      'if (IsEmpty(v) || TypeOf(v) != "Number") { return -1; }',
      ...source.classes.map((entry,index) => `if (v >= ${entry.min} && v < ${entry.max}) { return ${index+0.5}; }`),
      'return -1;'
    ].join('\n');
    renderer = {
      type:'class-breaks',valueExpression:expression,valueExpressionTitle:style.fields.find(f => f.name === source.field)?.label || source.field,
      defaultLabel:'Unmatched or missing',defaultSymbol:sdkSymbol(source.defaultSymbol,style.geometryType),
      classBreakInfos:source.classes.map((entry,index) => ({minValue:index+0.25,maxValue:index+0.75,label:entry.label,symbol:sdkSymbol(entry.symbol,style.geometryType)}))
    };
  }
  const labelingInfo = [];
  if (style.labeling?.enabled) {
    const label = style.labeling;
    labelingInfo.push({
      labelExpressionInfo:{expression:`var v = $feature[${JSON.stringify(label.field)}]; return IIf(IsEmpty(v), "", Text(v));`},
      labelPlacement:style.geometryType === 'point' ? 'above-center' : style.geometryType === 'polyline' ? 'center-along' : 'always-horizontal',
      symbol:{type:'text',color:label.color,haloColor:label.haloColor,haloSize:label.haloSize*0.75,font:{family:'Arial',size:label.fontSize*0.75}}
    });
  }
  return {
    renderer,labelingInfo,minScale:style.scale.maxDenominator,maxScale:style.scale.minDenominator,
    notes:[
      'ArcGIS Maps SDK constructor/autocast configuration; do not pass this object to fromJSON as ArcGIS REST JSON.',
      'Numeric symbol and label sizes converted from CSS pixels to points (×0.75).',
      'Scale names are reversed: SDK minScale = maximum denominator; SDK maxScale = minimum denominator. SLD upper scale bound is exclusive; review exact boundary display in the SDK.',
      ...(source.type === 'class-breaks' ? ['Generated Arcade classification preserves [min,max) intervals and sends null/non-number values to the default symbol; bin values are internal codes.'] : []),
      ...validation.warnings
    ]
  };
}

export function escapeXML(value) {
  return String(value).replace(/[&<>"']/g,c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c]));
}
const el = (name,value) => `<${name}>${value}</${name}>`;
const css = (name,value) => `<sld:CssParameter name="${name}">${escapeXML(value)}</sld:CssParameter>`;

function fillXML(colour,opacity) { return el('sld:Fill',css('fill',colour)+css('fill-opacity',opacity)); }
function strokeXML(symbol) {
  const s = normalizedSymbol(symbol);
  const dashes = s.dash === 'dash' ? css('stroke-dasharray','6 3') : s.dash === 'dot' ? css('stroke-dasharray','1 3') : '';
  return el('sld:Stroke',css('stroke',s.stroke)+css('stroke-width',s.strokeWidth)+css('stroke-opacity',s.opacity)+dashes);
}
function symbolXML(symbol,geometryType) {
  const s = normalizedSymbol(symbol);
  if (geometryType === 'point') return el('sld:PointSymbolizer',el('sld:Graphic',el('sld:Mark',el('sld:WellKnownName',s.shape)+fillXML(s.fill,s.opacity)+strokeXML(s))+el('sld:Size',s.size)));
  if (geometryType === 'polyline') return el('sld:LineSymbolizer',strokeXML(s));
  return el('sld:PolygonSymbolizer',fillXML(s.fill,s.opacity)+strokeXML(s));
}
function labelXML(style) {
  if (!style.labeling?.enabled) return '';
  const label = style.labeling;
  const placement = style.geometryType === 'polyline' ? '<sld:LinePlacement/>' : '<sld:PointPlacement><sld:AnchorPoint><sld:AnchorPointX>0.5</sld:AnchorPointX><sld:AnchorPointY>0.5</sld:AnchorPointY></sld:AnchorPoint></sld:PointPlacement>';
  return el('sld:TextSymbolizer',
    el('sld:Label',el('ogc:PropertyName',escapeXML(label.field)))+
    el('sld:Font',css('font-family','Arial')+css('font-size',label.fontSize))+
    el('sld:LabelPlacement',placement)+
    el('sld:Halo',el('sld:Radius',label.haloSize)+fillXML(label.haloColor,1))+
    fillXML(label.color,1));
}
function scaleXML(style) {
  return (style.scale.minDenominator > 0 ? el('sld:MinScaleDenominator',style.scale.minDenominator) : '')+
    (style.scale.maxDenominator > 0 ? el('sld:MaxScaleDenominator',style.scale.maxDenominator) : '');
}
function compareXML(operator,field,value) {
  return el(`ogc:${operator}`,el('ogc:PropertyName',escapeXML(field))+el('ogc:Literal',escapeXML(value)));
}
function filterXML(style,entry) {
  const source = style.renderer;
  if (source.type === 'unique-value') return el('ogc:Filter',compareXML('PropertyIsEqualTo',source.field,entry.value));
  return el('ogc:Filter',el('ogc:And',compareXML('PropertyIsGreaterThanOrEqualTo',source.field,entry.min)+compareXML('PropertyIsLessThan',source.field,entry.max)));
}

export function toSLD(style, layerName = style?.layerName || 'skg_demo') {
  assertStyle(style);
  if (!LAYER_NAMES.test(layerName)) throw new Error('A valid GeoServer layer identifier is required.');
  const source = style.renderer;
  const rule = (name,title,filter,symbol) => el('sld:Rule',el('sld:Name',escapeXML(name))+el('sld:Title',escapeXML(title))+filter+scaleXML(style)+symbolXML(symbol,style.geometryType)+labelXML(style));
  const rules = source.type === 'single' ? [rule(style.id,style.title,'',source.symbol)] : source.classes.map(entry => rule(entry.id,entry.label,filterXML(style,entry),entry.symbol));
  if (source.type !== 'single' && source.defaultSymbol) rules.push(rule('unmatched','Unmatched or missing','<sld:ElseFilter/>',source.defaultSymbol));
  return '<?xml version="1.0" encoding="UTF-8"?>\n'+
    '<sld:StyledLayerDescriptor version="1.0.0" xmlns:sld="http://www.opengis.net/sld" xmlns:ogc="http://www.opengis.net/ogc" xmlns:xlink="http://www.w3.org/1999/xlink" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" xsi:schemaLocation="http://www.opengis.net/sld https://schemas.opengis.net/sld/1.0.0/StyledLayerDescriptor.xsd">\n'+
    '<!-- SKG vector subset. Numeric class intervals: [min,max). CRS transformation is configured on the service, not in this style. -->\n'+
    el('sld:NamedLayer',el('sld:Name',escapeXML(layerName))+el('sld:UserStyle',el('sld:Name',escapeXML(style.id))+el('sld:Title',escapeXML(style.title))+'<sld:IsDefault>1</sld:IsDefault>'+el('sld:FeatureTypeStyle',rules.join('\n'))))+
    '\n</sld:StyledLayerDescriptor>\n';
}

/** Recommendations are explicit design rules, not standards conformance. */
export function recommendMap({geometryType,measurement='nominal',task='reference',normalized=false,hasElevation=false,hasTime=false} = {}) {
  const reasons = [],warnings = [],ruleIds = [];
  let mapType = 'Reference map',rendererType = 'single';
  const measure = String(measurement).toLowerCase(), purpose = String(task).toLowerCase();
  if (hasElevation || measure === 'elevation' || purpose === 'terrain') {
    mapType = 'Hypsographic / terrain map'; rendererType = 'class-breaks'; ruleIds.push('terrain-elevation');
    reasons.push('Elevation varies continuously; ordered elevation tints and labelled contours communicate terrain.');
    warnings.push('Raster elevation colour maps and hillshade are not implemented by the vector exporters. Use an elevation raster adapter for these products.');
  } else if (purpose === 'navigation' || purpose === 'routing' || purpose === 'flow') {
    mapType = purpose === 'flow' ? 'Flow / network map' : 'Network reference map'; rendererType = 'unique-value'; ruleIds.push('network-purpose');
    reasons.push('Connectivity, direction and route hierarchy should remain visually distinguishable.');
    warnings.push('A styled line does not prove traversability or upstream/downstream connectivity; use an authoritative network model.');
  } else if (purpose === 'reference') {
    ruleIds.push('reference-baseline');
    reasons.push('A reference map emphasizes identification, location and context with a consistent symbol and readable labels.');
    if (measure === 'nominal' || measure === 'category' || measure === 'categorical') reasons.push('Use distinct category symbols only when the reference purpose requires differentiating feature types.');
  } else if (measure === 'nominal' || measure === 'category' || measure === 'categorical') {
    mapType = 'Categorical thematic map'; rendererType = 'unique-value'; ruleIds.push('nominal-category');
    reasons.push('Unordered categories use distinct hues or shapes rather than an implied low-to-high sequence.');
  } else if (measure === 'diverging' || purpose === 'change' || purpose === 'difference') {
    mapType = 'Diverging thematic map'; rendererType = 'class-breaks'; ruleIds.push('meaningful-midpoint');
    reasons.push('A meaningful reference value separates two directions of change; a diverging palette highlights it.');
    warnings.push('Confirm that the midpoint has domain meaning and is documented in the legend.');
  } else if (geometryType === 'polygon' && (normalized || ['rate','density','percentage'].includes(measure))) {
    mapType = 'Choropleth map'; rendererType = 'class-breaks'; ruleIds.push('polygon-normalized');
    reasons.push('Rates or densities can be compared across areal units with ordered colour classes.');
    warnings.push('Document denominators, aggregation boundaries, missing values and class breaks.');
  } else if (geometryType === 'polygon' && ['count','total','absolute','ratio'].includes(measure)) {
    mapType = 'Graduated symbol map'; rendererType = 'class-breaks'; ruleIds.push('polygon-absolute-count');
    reasons.push('Absolute totals are better compared by symbols than by colouring unequal areas.');
    warnings.push('Ratio measurement alone does not identify a rate or density. Confirm whether values are totals, or mark them normalized when a meaningful denominator already exists.');
    warnings.push('Create representative point features or normalize by a meaningful denominator before choosing a choropleth. This is a recommendation; it does not transform the data.');
  } else if (geometryType === 'point' && ['count','total','absolute','ratio','ordinal','interval','numeric','number'].includes(measure)) {
    mapType = 'Graduated symbol map'; rendererType = 'class-breaks'; ruleIds.push('point-magnitude');
    reasons.push('Ordered marker sizes show magnitude at point locations; define classes and units in the legend.');
  } else if (geometryType === 'polyline' && ['count','total','absolute','ratio','ordinal','interval','numeric','number'].includes(measure)) {
    mapType = 'Graduated line map'; rendererType = 'class-breaks'; ruleIds.push('line-magnitude');
    reasons.push('Line width or ordered colour can show magnitude on network segments.');
  } else {
    mapType = 'Sequential thematic map'; rendererType = 'class-breaks'; ruleIds.push('ordered-values');
    reasons.push('Ordered quantitative values can use a sequential scale when units and class thresholds are documented.');
  }
  if (hasTime) {ruleIds.push('temporal-comparison');reasons.push('Time-aware data can support small multiples or a time control while retaining a stable legend.');}
  warnings.push('These recommendations are transparent SKG design rules, not mandatory OGC, ISO or Malaysian symbol specifications.');
  return {mapType,rendererType,reasons,warnings,ruleIds};
}

export function buildWmsURL({endpoint,layerName,style,bbox,width=900,height=600,crs='EPSG:4326',format='image/png'}) {
  const url = new URL(endpoint);
  if (url.protocol !== 'https:' || url.username || url.password) throw new Error('Use an HTTPS GeoServer WMS URL without embedded credentials.');
  if (url.hash) throw new Error('A WMS endpoint must not contain a URL fragment.');
  if (!LAYER_NAMES.test(layerName || '')) throw new Error('Use the exact workspace:layer identifier from GeoServer.');
  if (!CRS.test(crs)) throw new Error('CRS must use EPSG:number.');
  if (!Array.isArray(bbox) || bbox.length !== 4 || !bbox.every(finite) || bbox[0] >= bbox[2] || bbox[1] >= bbox[3]) throw new Error('bbox must be [minX,minY,maxX,maxY] with increasing, finite coordinates.');
  if (crs === 'EPSG:4326' && (bbox[0] < -180 || bbox[2] > 180 || bbox[1] < -90 || bbox[3] > 90)) throw new Error('EPSG:4326 WMS 1.1.1 bounds use longitude,latitude in degrees.');
  if (![width,height].every(v => Number.isInteger(v) && v >= 1 && v <= 4096)) throw new Error('Image width and height must be integers from 1 to 4096.');
  if (format !== 'image/png') throw new Error('The preview supports image/png.');
  // Replace all endpoint query parameters to avoid stale SRS, filters or tokens.
  url.search = '';
  const parameters = {SERVICE:'WMS',VERSION:'1.1.1',REQUEST:'GetMap',LAYERS:layerName,STYLES:'',SRS:crs,BBOX:bbox.join(','),WIDTH:String(width),HEIGHT:String(height),FORMAT:format,TRANSPARENT:'TRUE',EXCEPTIONS:'application/vnd.ogc.se_xml',SLD_BODY:toSLD(style,layerName)};
  for (const [key,value] of Object.entries(parameters)) url.searchParams.set(key,value);
  return url.toString();
}
