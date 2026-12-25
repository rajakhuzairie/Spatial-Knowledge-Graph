/**
 * Live renderer adapters for the SKG Cartography module.
 * ArcGIS constructor configuration is produced by style-engine.mjs; it is not
 * ArcGIS REST JSON. Source GeoJSON is WGS84 longitude/latitude.
 *
 * Sources:
 * https://developers.arcgis.com/javascript/latest/v4-34/
 * https://developers.arcgis.com/javascript/latest/references/core/layers/FeatureLayer/
 * https://developers.arcgis.com/javascript/latest/references/core/views/MapView/
 */
import { toArcGIS, validateStyle } from './style-engine.mjs';

export const ARCGIS_VERSION = '4.34';
export const ARCGIS_CDN = `https://js.arcgis.com/${ARCGIS_VERSION}/`;
export const ARCGIS_CSS = `${ARCGIS_CDN}esri/themes/light/main.css`;

let sdkPromise;

function abortError() {
  return new DOMException('Preview request was superseded.', 'AbortError');
}

function bounded(promise, milliseconds, message, signal) {
  return new Promise((resolve, reject) => {
    let done = false;
    const finish = (callback, value) => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      signal?.removeEventListener('abort', cancel);
      callback(value);
    };
    const cancel = () => finish(reject, abortError());
    const timer = setTimeout(() => finish(reject, new Error(message)), milliseconds);
    signal?.addEventListener('abort', cancel, { once: true });
    if (signal?.aborted) cancel();
    Promise.resolve(promise).then(value => finish(resolve, value), error => finish(reject, error));
  });
}

function loadStylesheet() {
  const id = 'skg-arcgis-core-css';
  const existing = document.getElementById(id);
  if (existing?.dataset.loaded === 'true' || existing?.sheet) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const link = existing || document.createElement('link');
    const loaded = () => { link.dataset.loaded = 'true'; resolve(); };
    const failed = () => { link.remove(); reject(new Error('ArcGIS stylesheet could not be loaded. Check access to js.arcgis.com.')); };
    link.addEventListener('load', loaded, { once: true });
    link.addEventListener('error', failed, { once: true });
    if (!existing) {
      link.id = id;
      link.rel = 'stylesheet';
      link.href = ARCGIS_CSS;
      document.head.appendChild(link);
    }
  });
}

function loadScript() {
  const id = 'skg-arcgis-sdk';
  const existing = document.getElementById(id);
  if (existing?.dataset.loaded === 'true') return Promise.resolve();
  return new Promise((resolve, reject) => {
    const script = existing || document.createElement('script');
    script.addEventListener('load', () => { script.dataset.loaded = 'true'; resolve(); }, { once: true });
    script.addEventListener('error', () => {
      script.remove();
      reject(new Error('ArcGIS SDK could not be loaded. Check access to js.arcgis.com.'));
    }, { once: true });
    if (!existing) {
      script.id = id;
      script.src = ARCGIS_CDN;
      script.async = true;
      document.head.appendChild(script);
    }
  });
}

function loadSDK() {
  if (!sdkPromise) {
    sdkPromise = bounded(Promise.all([loadStylesheet(), loadScript()]), 25000,
      'ArcGIS CDN timed out. The local preview and exports remain available.')
      .then(() => bounded(new Promise((resolve, reject) => {
        if (typeof window.require !== 'function') {
          reject(new Error('The ArcGIS AMD loader did not initialize.'));
          return;
        }
        window.require([
          'esri/Map', 'esri/views/MapView', 'esri/layers/FeatureLayer',
          'esri/Graphic', 'esri/geometry/Extent', 'esri/core/reactiveUtils'
        ], (Map, MapView, FeatureLayer, Graphic, Extent, reactiveUtils) => {
          resolve({ Map, MapView, FeatureLayer, Graphic, Extent, reactiveUtils });
        }, reject);
      }), 25000, 'ArcGIS rendering modules timed out.'))
      .catch(error => {
        sdkPromise = undefined;
        throw error;
      });
  }
  return sdkPromise;
}

function waitForVisible(container, signal) {
  if (container.clientWidth > 0 && container.clientHeight > 0) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const finish = (callback, value) => {
      clearTimeout(timer);
      observer.disconnect();
      signal?.removeEventListener('abort', cancel);
      callback(value);
    };
    const check = () => {
      if (container.clientWidth > 0 && container.clientHeight > 0) finish(resolve);
    };
    const cancel = () => finish(reject, abortError());
    const observer = new ResizeObserver(check);
    const timer = setTimeout(() => finish(reject,
      new Error('The ArcGIS preview panel has no visible dimensions. Open its tab and try again.')), 15000);
    observer.observe(container);
    signal?.addEventListener('abort', cancel, { once: true });
    if (signal?.aborted) cancel();
  });
}

function coordinate(value) {
  if (!Array.isArray(value) || value.length < 2 ||
      !Number.isFinite(value[0]) || !Number.isFinite(value[1]) ||
      value[0] < -180 || value[0] > 180 || value[1] < -90 || value[1] > 90) {
    throw new Error('GeoJSON coordinates must be finite WGS84 longitude/latitude pairs.');
  }
  return [value[0], value[1]];
}

function path(coordinates, minimum = 2) {
  if (!Array.isArray(coordinates) || coordinates.length < minimum) {
    throw new Error('The GeoJSON contains an empty or incomplete coordinate path.');
  }
  return coordinates.map(coordinate);
}

function ring(coordinates, outer) {
  const points = path(coordinates, 3);
  const first = points[0];
  const last = points[points.length - 1];
  if (first[0] !== last[0] || first[1] !== last[1]) points.push([...first]);
  if (points.length < 4) throw new Error('Polygon rings need at least three distinct positions.');
  let signedArea = 0;
  for (let i = 1; i < points.length; i++) {
    signedArea += points[i - 1][0] * points[i][1] - points[i][0] * points[i - 1][1];
  }
  // ArcGIS uses clockwise exterior rings and counterclockwise holes.
  if ((outer && signedArea > 0) || (!outer && signedArea < 0)) points.reverse();
  return points;
}

/** Convert the supported GeoJSON geometry subset to ArcGIS autocast geometry. */
export function geoJSONGeometry(geometry, expectedType) {
  if (!geometry || typeof geometry !== 'object') throw new Error('A feature has no geometry.');
  const sr = { wkid: 4326 };
  let result;
  switch (geometry.type) {
    case 'Point': {
      const [x, y] = coordinate(geometry.coordinates);
      result = { type: 'point', x, y, spatialReference: sr };
      break;
    }
    case 'LineString':
      result = { type: 'polyline', paths: [path(geometry.coordinates)], spatialReference: sr };
      break;
    case 'MultiLineString':
      if (!Array.isArray(geometry.coordinates) || !geometry.coordinates.length) throw new Error('Empty MultiLineString.');
      result = { type: 'polyline', paths: geometry.coordinates.map(v => path(v)), spatialReference: sr };
      break;
    case 'Polygon':
      if (!Array.isArray(geometry.coordinates) || !geometry.coordinates.length) throw new Error('Empty Polygon.');
      result = { type: 'polygon', rings: geometry.coordinates.map((v, i) => ring(v, i === 0)), spatialReference: sr };
      break;
    case 'MultiPolygon':
      if (!Array.isArray(geometry.coordinates) || !geometry.coordinates.length) throw new Error('Empty MultiPolygon.');
      result = { type: 'polygon', rings: geometry.coordinates.flatMap(polygon => {
        if (!Array.isArray(polygon) || !polygon.length) throw new Error('Empty polygon in MultiPolygon.');
        return polygon.map((v, i) => ring(v, i === 0));
      }), spatialReference: sr };
      break;
    default:
      throw new Error(`The live preview does not support GeoJSON ${geometry.type}.`);
  }
  if (result.type !== expectedType) {
    throw new Error(`Style geometry ${expectedType} does not match feature geometry ${geometry.type}.`);
  }
  return result;
}

function extentOf(geometries) {
  let xmin = Infinity, xmax = -Infinity, ymin = Infinity, ymax = -Infinity;
  for (const geometry of geometries) {
    const paths = geometry.type === 'point' ? [[[geometry.x, geometry.y]]] : (geometry.paths || geometry.rings);
    for (const positions of paths) for (const [x, y] of positions) {
      xmin = Math.min(xmin, x); xmax = Math.max(xmax, x);
      ymin = Math.min(ymin, y); ymax = Math.max(ymax, y);
    }
  }
  if (!Number.isFinite(xmin)) throw new Error('No positions are available to frame the map.');
  const dx = Math.max((xmax - xmin) * 0.12, 0.002), dy = Math.max((ymax - ymin) * 0.12, 0.002);
  return { type: 'extent', xmin: xmin - dx, ymin: ymin - dy, xmax: xmax + dx, ymax: ymax + dy, spatialReference: { wkid: 4326 } };
}

const escapeHTML = value => String(value ?? '').replace(/[&<>"']/g,
  character => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[character]));

export class ArcGISPreview {
  constructor(container, onStatus = () => {}) {
    if (!container || container.nodeType !== 1) throw new Error('ArcGISPreview needs a DOM container.');
    this.container = container;
    this.onStatus = onStatus;
    this.view = null;
    this.map = null;
    this.layer = null;
    this._wkid = null;
    this._generation = 0;
    this._abort = null;
    this._destroyed = false;
  }

  _status(state, message, detail = {}) {
    this.onStatus({ state, message, engine: 'arcgis', version: ARCGIS_VERSION, ...detail });
  }

  _disposeView() {
    if (this.view) this.view.destroy();
    else if (this.map) this.map.destroy();
    this.layer = null;
    this.view = null;
    this.map = null;
    this._wkid = null;
  }

  async render(style, featureCollection, { scale } = {}) {
    if (this._destroyed) throw new Error('This ArcGISPreview has been destroyed.');
    const generation = ++this._generation;
    this._abort?.abort();
    const controller = new AbortController();
    this._abort = controller;
    const signal = controller.signal;
    const assertCurrent = () => {
      if (generation !== this._generation || signal.aborted || this._destroyed) throw abortError();
    };
    let candidate;
    try {
      const checked = validateStyle(style);
      if (!checked.valid) throw new Error(checked.errors.join(' '));
      if (style.crs?.data !== 'EPSG:4326') throw new Error('Preview input must declare EPSG:4326 longitude/latitude.');
      if (!['EPSG:4326', 'EPSG:3857'].includes(style.crs?.display)) {
        throw new Error('The preview currently supports display CRS EPSG:4326 and EPSG:3857.');
      }
      if (featureCollection?.type !== 'FeatureCollection' || !Array.isArray(featureCollection.features) || !featureCollection.features.length) {
        throw new Error('Provide a non-empty GeoJSON FeatureCollection to preview.');
      }
      if (featureCollection.features.length > 5000) throw new Error('The browser preview is limited to 5,000 features.');
      const config = toArcGIS(style);
      const geometries = featureCollection.features.map(feature => geoJSONGeometry(feature.geometry, style.geometryType));
      const extent = extentOf(geometries);
      const wkid = style.crs.display === 'EPSG:4326' ? 4326 : 3857;
      if (wkid === 3857 && (extent.ymin < -85.05112878 || extent.ymax > 85.05112878)) {
        throw new Error('Web Mercator cannot display coordinates near the poles. Select EPSG:4326.');
      }
      this._status('loading', 'Loading ArcGIS SDK and local vector data…');
      const sdk = await bounded(loadSDK(), 50000, 'ArcGIS SDK initialization timed out.', signal);
      assertCurrent();
      if (!this.container.clientWidth || !this.container.clientHeight) this._status('hidden', 'Open the ArcGIS preview tab to initialize the map.');
      await waitForVisible(this.container, signal);
      assertCurrent();
      if (this.view && this._wkid !== wkid) this._disposeView();
      if (!this.view) {
        this.map = new sdk.Map({ basemap: null });
        this.view = new sdk.MapView({
          container: this.container,
          map: this.map,
          spatialReference: { wkid },
          center: { type: 'point', x: (extent.xmin + extent.xmax) / 2, y: (extent.ymin + extent.ymax) / 2, spatialReference: { wkid: 4326 } },
          scale: Number.isFinite(scale) && scale > 0 ? scale : 100000,
          background: { color: '#f0f4f6' },
          constraints: { snapToZoom: false },
          ui: { components: ['zoom', 'attribution'] }
        });
        this._wkid = wkid;
      }
      const view = this.view;
      await bounded(view.when(), 25000, 'ArcGIS MapView did not become ready. WebGL may be unavailable.', signal);
      assertCurrent();
      let oid = '__skg_oid';
      while (style.fields.some(field => field.name === oid)) oid += '_';
      const fields = [{ name: oid, alias: 'Feature ID', type: 'oid' }, ...style.fields.map(field => ({
        name: field.name, alias: field.label || field.name, type: field.type === 'number' ? 'double' : 'string'
      }))];
      const source = featureCollection.features.map((feature, index) => {
        const attributes = Object.fromEntries(style.fields.map(field => {
          const value = feature.properties?.[field.name];
          return [field.name, field.type === 'number'
            ? (typeof value === 'number' && Number.isFinite(value) ? value : null)
            : (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean' ? String(value) : null)];
        }));
        attributes[oid] = index + 1;
        return new sdk.Graphic({ geometry: geometries[index], attributes });
      });
      candidate = new sdk.FeatureLayer({
        title: style.title || 'Cartography preview',
        source, fields, objectIdField: oid,
        geometryType: style.geometryType,
        spatialReference: { wkid: 4326 },
        renderer: config.renderer,
        labelingInfo: config.labelingInfo || [],
        labelsVisible: Boolean(style.labeling?.enabled),
        minScale: config.minScale || 0,
        maxScale: config.maxScale || 0,
        outFields: ['*'],
        popupTemplate: {
          title: escapeHTML(style.title || 'Illustrative feature'),
          content: [{ type: 'fields', fieldInfos: style.fields.map(field => ({ fieldName: field.name, label: field.label || field.name })) }]
        }
      });
      await bounded(candidate.load(), 15000, 'The client-side ArcGIS layer could not load.', signal);
      assertCurrent();
      if (this.layer) {
        this.map.remove(this.layer);
        this.layer.destroy();
      }
      this.layer = candidate;
      this.map.add(candidate);
      const layerView = await bounded(view.whenLayerView(candidate), 20000, 'ArcGIS could not create the layer view.', signal);
      assertCurrent();
      await bounded(view.goTo({ target: new sdk.Extent(extent), ...(Number.isFinite(scale) && scale > 0 ? { scale } : {}) }, { animate: false }),
        15000, 'ArcGIS could not frame the sample data.', signal);
      assertCurrent();
      await bounded(sdk.reactiveUtils.whenOnce(() => !layerView.updating, { signal }), 20000,
        'ArcGIS features are still loading.', signal);
      assertCurrent();
      const denominator = view.scale;
      const min = style.scale?.minDenominator || 0, max = style.scale?.maxDenominator || 0;
      const inScale = denominator >= min && (!max || denominator < max);
      this._status('ready', inScale
        ? `ArcGIS rendered ${source.length} local features in ${style.crs.display}.`
        : `ArcGIS ready; this style is hidden at 1:${Math.round(denominator).toLocaleString()} by its scale range.`,
      { featureCount: source.length, scale: denominator, inScale, notes: config.notes || [] });
      return view;
    } catch (error) {
      if (candidate && candidate !== this.layer) candidate.destroy();
      if (error?.name === 'AbortError' || generation !== this._generation || this._destroyed) return null;
      if (candidate && candidate === this.layer) {
        this.map?.remove(candidate);
        candidate.destroy();
        this.layer = null;
      }
      this._status('error', error.message || 'ArcGIS preview failed.');
      throw error;
    }
  }

  async setScale(value) {
    if (!Number.isFinite(value) || value <= 0) throw new Error('Scale must be a positive denominator.');
    if (!this.view || this._destroyed) return null;
    await bounded(this.view.when(), 15000, 'ArcGIS view is not ready.');
    await this.view.goTo({ scale: value }, { animate: false });
    return this.view.scale;
  }

  destroy() {
    this._destroyed = true;
    ++this._generation;
    this._abort?.abort();
    this._disposeView();
  }
}

const wmsRenders = new WeakMap();

/**
 * Show an actual WMS GetMap response. The browser can display a cross-origin
 * GET image without CORS. POST uses GeoServer form parameters and requires CORS;
 * it avoids URL-length limits for larger SLD bodies. No credentials are sent by POST.
 * Returns a Promise resolving to the loaded HTMLImageElement.
 */
export function renderWmsImage(container, url, onStatus = () => {}, { method = 'GET' } = {}) {
  if (!container || container.nodeType !== 1) return Promise.reject(new Error('A WMS image container is required.'));
  if (!['GET', 'POST'].includes(method)) return Promise.reject(new Error('Choose GET or POST for WMS rendering.'));
  let parsed;
  try {
    parsed = new URL(url);
    if (parsed.protocol !== 'https:' || parsed.username || parsed.password) throw new Error();
  } catch {
    return Promise.reject(new Error('GeoServer preview requires an HTTPS URL without embedded credentials.'));
  }
  wmsRenders.get(container)?.cancel();
  return new Promise((resolve, reject) => {
    const image = new Image();
    const token = {};
    const notify = (state, message) => onStatus({ state, message, engine: 'geoserver' });
    const current = () => wmsRenders.get(container)?.token === token;
    const controller = new AbortController();
    let objectURL = null;
    let settled = false;
    const cleanup = () => {
      clearTimeout(timer);
      image.onload = image.onerror = null;
      controller.abort();
      if (objectURL) URL.revokeObjectURL(objectURL);
    };
    const fail = (error, silent = false) => {
      if (settled) return;
      settled = true;
      cleanup();
      if (!silent && current()) notify('error', error.message);
      reject(error);
    };
    const timer = setTimeout(() => fail(new Error('GeoServer image request timed out. Check endpoint, layer and SLD support.')), 30000);
    wmsRenders.set(container, { token, cancel: () => fail(abortError(), true) });
    image.alt = 'GeoServer WMS map rendered from the current SLD style';
    image.style.cssText = 'display:block;width:100%;height:100%;object-fit:contain;background:#f0f4f6;';
    image.referrerPolicy = 'no-referrer';
    image.onload = () => {
      if (!current()) return fail(abortError(), true);
      if (!image.naturalWidth || !image.naturalHeight) return fail(new Error('GeoServer returned an empty image.'));
      settled = true;
      cleanup();
      container.replaceChildren(image);
      notify('ready', 'GeoServer WMS image loaded.');
      resolve(image);
    };
    image.onerror = () => fail(new Error('GeoServer did not return a displayable map image. Check endpoint, layer, field names and SLD_BODY support. For long GET requests, try POST with CORS enabled.'));
    notify('loading', method === 'GET' && parsed.href.length > 8000
      ? 'Requesting a map image. This style produces a long URL; use POST if the server rejects it.'
      : `Requesting a map image from GeoServer using ${method}…`);
    if (method === 'GET') image.src = parsed.href;
    else {
      const body = parsed.searchParams.toString();
      parsed.search = '';
      fetch(parsed.href, {
        method: 'POST', body, credentials: 'omit', referrerPolicy: 'no-referrer',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8' },
        signal: controller.signal,
      }).then(async response => {
        if (!response.ok) throw new Error(`GeoServer returned HTTP ${response.status}.`);
        if (!response.headers.get('content-type')?.toLowerCase().startsWith('image/')) {
          throw new Error('GeoServer returned an exception or non-image response. Check layer, attributes and external SLD support.');
        }
        const blob = await response.blob();
        if (!current() || settled) return;
        objectURL = URL.createObjectURL(blob);
        image.src = objectURL;
      }).catch(error => {
        if (!settled) fail(new Error(error.name === 'TypeError'
          ? 'GeoServer POST could not be read. Check endpoint access and allow this wiki origin in the server CORS settings.'
          : error.message));
      });
    }
  });
}
