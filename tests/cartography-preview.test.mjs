import test from 'node:test';
import assert from 'node:assert/strict';
import {geoJSONGeometry, renderWmsImage} from '../docs/cartography/map-preview.mjs';
import {catalog} from '../docs/cartography/catalog.mjs';

test('all catalog geometries can be represented by ArcGIS geometry configuration', () => {
  let count = 0;
  for (const layer of catalog.layers) {
    for (const feature of layer.data.features) {
      const geometry = geoJSONGeometry(feature.geometry, layer.style.geometryType);
      assert.equal(geometry.spatialReference.wkid, 4326);
      assert.equal(geometry.type, layer.style.geometryType);
      count++;
    }
  }
  assert.equal(count, 33);
});

test('WMS request adapter validates transport and endpoint before making a request', async () => {
  const container = {nodeType: 1};
  await assert.rejects(renderWmsImage(container, 'http://example.org/wms'), /HTTPS/);
  await assert.rejects(renderWmsImage(container, 'https://user:secret@example.org/wms'), /credentials/);
  await assert.rejects(renderWmsImage(container, 'https://example.org/wms', () => {}, {method: 'DELETE'}), /GET or POST/);
});

test('WMS GET and POST handle image and exception responses without claiming an unchecked render', async t => {
  const originalImage = globalThis.Image;
  const originalFetch = globalThis.fetch;
  const originalCreate = URL.createObjectURL;
  const originalRevoke = URL.revokeObjectURL;
  const images = [];
  const revoked = [];
  class MockImage {
    constructor() { this.style = {}; this.naturalWidth = 900; this.naturalHeight = 600; images.push(this); }
    set src(value) { this.source = value; queueMicrotask(() => this.onload?.()); }
  }
  globalThis.Image = MockImage;
  URL.createObjectURL = () => 'blob:wms-test';
  URL.revokeObjectURL = url => revoked.push(url);
  const container = {nodeType: 1, replaceChildren(image) {this.image = image;}};
  try {
    await t.test('GET displays the returned image URL', async () => {
      const states = [];
      const url = 'https://example.org/geoserver/wms?SERVICE=WMS&SLD_BODY=test';
      const image = await renderWmsImage(container, url, e => states.push(e.state));
      assert.equal(image.source, url);
      assert.equal(container.image, image);
      assert.deepEqual(states, ['loading', 'ready']);
    });
    await t.test('POST moves parameters to form body and omits credentials', async () => {
      let request;
      globalThis.fetch = async (url, options) => {
        request = {url, options};
        return {ok: true, headers: new Headers({'content-type': 'image/png'}), blob: async () => new Blob(['mock image'], {type: 'image/png'})};
      };
      const image = await renderWmsImage(container, 'https://example.org/geoserver/wms?SERVICE=WMS&SLD_BODY=%3CStyle%2F%3E', () => {}, {method: 'POST'});
      assert.equal(request.url, 'https://example.org/geoserver/wms');
      assert.equal(request.options.method, 'POST');
      assert.equal(request.options.credentials, 'omit');
      assert.equal(new URLSearchParams(request.options.body).get('SLD_BODY'), '<Style/>');
      assert.equal(image.source, 'blob:wms-test');
      assert.ok(revoked.includes('blob:wms-test'));
    });
    await t.test('XML exception is rejected and cannot replace the last image', async () => {
      const lastImage = container.image;
      globalThis.fetch = async () => ({ok: true, headers: new Headers({'content-type': 'application/xml'})});
      await assert.rejects(renderWmsImage(container, 'https://example.org/geoserver/wms?SERVICE=WMS', () => {}, {method: 'POST'}), /exception or non-image/);
      assert.equal(container.image, lastImage);
    });
  } finally {
    globalThis.Image = originalImage;
    globalThis.fetch = originalFetch;
    URL.createObjectURL = originalCreate;
    URL.revokeObjectURL = originalRevoke;
  }
});
