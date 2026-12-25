/* The main explorer keeps its existing canvas engine and record identifiers.
   This classic script shares its lexical scope and adds a sourced module. */
(() => {
  'use strict';
  const state = {
    openFolders: new Set(['General', 'General/Universal', 'Cartography']),
    loaded: false,
    classNames: new Map(),
  };
  const folderIcon = '<svg viewBox="0 0 20 20" fill="none" aria-hidden="true"><path d="M2 5h6l2 2h8v10H2Z" fill="currentColor" opacity=".18"/><path d="M2 5h6l2 2h8v10H2Z" stroke="currentColor" stroke-width="1.3"/></svg>';
  const fileIcon = '<svg viewBox="0 0 16 18" fill="none" aria-hidden="true"><path d="M3 1h6l4 4v12H3Z" stroke="currentColor"/><path d="M9 1v4h4M5 9h6M5 12h6" stroke="currentColor"/></svg>';
  const sourceURL = value => {
    try { const url = new URL(value); return url.protocol === 'https:' ? url.href : null; }
    catch { return null; }
  };
  const label = record => record.cartography ? record.displayLabel : record.name;
  const categories = [
    ['Map & composition', ['MapDesign', 'MapPurpose', 'MapType', 'Map', 'Map Series']],
    ['Layers & source data', ['MapLayer', 'SourceDataset']],
    ['Feature classes & properties', ['FeatureClass', 'FeatureProperty', 'Classification', 'ValueFilter']],
    ['Scale & CRS', ['ScaleRange', 'CoordinateReferenceSystem', 'Map Scale', 'Generalization']],
    ['Symbology & legends', ['PortrayalCatalogue', 'Style', 'PortrayalRule', 'Symbolizer', 'PointSymbolizer', 'LineSymbolizer', 'PolygonSymbolizer', 'RasterSymbolizer', 'TextSymbolizer', 'Legend', 'LegendItem', 'Map Symbol']],
    ['Reasoning', ['Recommendation', 'ReasoningRule']],
    ['Standards & evidence', ['StyleEncoding', 'StandardReference', 'Provenance', 'ValidationResult']],
  ];
  const geospatial = ['Geodesy', 'Demarcation', 'Hypsography', 'Hydrography', 'Topography', 'Geomatics', 'Remote Sensing', 'Spatial Networks', 'Spatial Analysis'];
  const sectors = ['Energy', 'Agriculture', 'Environment', 'Transportation', 'Urban Systems'];

  function searchMatches(record) {
    const text = [record.name, record.canonicalName, label(record), record.domain, record.definition,
      ...record.properties.flatMap(property => [property[0], property[1], property[2]]),
      ...record.relations.flatMap(relation => [relation.predicate, relation.target]),
      ...(record.sources || []).flatMap(source => [source.title, source.role, source.id])].join(' ').toLowerCase();
    return !query || text.includes(query.toLowerCase());
  }
  matches = record => (domain === 'All' || record.domain === domain) && searchMatches(record);

  function folder(key, title, children, count, filterDomain) {
    const active = state.openFolders.has(key) || Boolean(query);
    return `<details class="taxonomy-folder" data-folder="${escapeHtml(key)}"${active ? ' open' : ''}><summary>${folderIcon}<span>${escapeHtml(title)}</span><small>${count}</small></summary><div class="taxonomy-children">${filterDomain ? `<button class="taxonomy-filter${domain === filterDomain ? ' active' : ''}" data-domain="${escapeHtml(filterDomain)}">View ${escapeHtml(filterDomain)} graph</button>` : ''}${children}</div></details>`;
  }
  function leaves(items) {
    return items.slice().sort((a, b) => label(a).localeCompare(label(b))).map(record => `<button class="entity${selected.id === record.id ? ' active' : ''}" data-name="${escapeHtml(record.name)}"${selected.id === record.id ? ' aria-current="true"' : ''}>${fileIcon}<span>${escapeHtml(label(record))}</span></button>`).join('');
  }
  function domainFolder(parent, name, candidates) {
    const items = candidates.filter(record => record.domain === name);
    return items.length ? folder(`${parent}/${name}`, name, leaves(items), items.length, name) : '';
  }
  function openSelection(record) {
    if (record.domain === 'Cartography') {
      state.openFolders.add('Cartography');
      for (const [title, names] of categories) {
        if (names.includes(record.canonicalName || record.name)) state.openFolders.add(`Cartography/${title}`);
      }
    } else {
      const group = geospatial.includes(record.domain) ? 'Geospatial' : sectors.includes(record.domain) ? 'Sectors' : 'General';
      state.openFolders.add(group);
      state.openFolders.add(`${group}/${record.domain}`);
    }
  }

  renderList = function renderTaxonomy() {
    const candidates = records.filter(searchMatches);
    const count = records.filter(matches).length;
    $('count').textContent = `${count} of ${records.length} classes in current view`;
    const generalItems = candidates.filter(record => !geospatial.includes(record.domain) && !sectors.includes(record.domain) && record.domain !== 'Cartography');
    const geoItems = candidates.filter(record => geospatial.includes(record.domain));
    const sectorItems = candidates.filter(record => sectors.includes(record.domain));
    const cartItems = candidates.filter(record => record.domain === 'Cartography');
    let content = `<button class="taxonomy-all${domain === 'All' ? ' active' : ''}" data-domain="All">All knowledge · ${records.length}</button>`;
    if (generalItems.length) content += folder('General', 'General', [...new Set(generalItems.map(record => record.domain))].map(name => domainFolder('General', name, candidates)).join(''), generalItems.length);
    if (geoItems.length) content += folder('Geospatial', 'Geospatial', geospatial.map(name => domainFolder('Geospatial', name, candidates)).join(''), geoItems.length);
    if (sectorItems.length) content += folder('Sectors', 'Sectors', sectors.map(name => domainFolder('Sectors', name, candidates)).join(''), sectorItems.length);
    if (cartItems.length) {
      const seen = new Set();
      let subfolders = categories.map(([title, names]) => {
        const items = cartItems.filter(record => names.includes(record.canonicalName || record.name));
        items.forEach(record => seen.add(record.id));
        return items.length ? folder(`Cartography/${title}`, title, leaves(items), items.length) : '';
      }).join('');
      const other = cartItems.filter(record => !seen.has(record.id));
      if (other.length) subfolders += leaves(other);
      content += folder('Cartography', 'Cartography', subfolders, cartItems.length, 'Cartography');
    }
    if (!candidates.length) content += '<p class="muted">No matching classes. Try a domain, property or relationship name.</p>';
    content += '<p class="taxonomy-note">Folders organize the taxonomy. Select a class to inspect its ontology properties and relationships.</p>';
    $('domains').innerHTML = content;
    $('entities').replaceChildren();
  };

  const originalChoose = choose;
  choose = function chooseClass(name) {
    const record = byName.get(name);
    if (!record) return;
    if (domain !== 'All' && record.domain !== domain) domain = record.domain;
    if (!searchMatches(record)) { query = ''; $('search').value = ''; }
    openSelection(record);
    originalChoose(name);
  };

  function relationshipHTML(relation, incoming = false) {
    const target = incoming ? relation.source : relation.target;
    const record = byName.get(target);
    const button = record ? `<button data-jump="${escapeHtml(target)}">${escapeHtml(label(record))}</button>` : escapeHtml(target);
    return `<div class="relation">${incoming ? `${button} → ${escapeHtml(relation.predicate)}` : `${escapeHtml(relation.predicate)} → ${button}`}${relation.description ? `<p class="ontology-relation-note">${escapeHtml(relation.description)}</p>` : ''}</div>`;
  }
  function propertiesHTML(record) {
    if (!record.cartography) return `<table><tr><th>Property</th><th>Type</th><th>Description</th></tr>${record.properties.map(property => `<tr><td>${escapeHtml(property[0])}</td><td>${escapeHtml(property[1])}</td><td>${escapeHtml(property[2])}</td></tr>`).join('')}</table>`;
    return `<div class="ontology-properties">${record.properties.map(property => `<section class="ontology-property"><div><strong>${escapeHtml(property[0])}</strong><span class="cardinality" title="Required multiplicity">${escapeHtml(property[3])}</span></div><code>${escapeHtml(property[1])}</code><p>${escapeHtml(property[2])}</p></section>`).join('')}</div><p class="muted">Multiplicity: 1 = required; 0..1 = optional; 1..* = one or more; 0..* = zero or more.</p>`;
  }
  function sourcesHTML(record) {
    if (!record.cartography) return '<p class="muted">Local provisional vocabulary. No externally verified equivalent IRIs registered. Add authoritative citations before publishing standard mappings.</p>';
    return '<p class="muted">Local draft definitions informed by these references. Source links do not assert equivalence to a standard or certification.</p>' + record.sources.map(source => {
      const href = sourceURL(source.url);
      return `<div class="ontology-source">${href ? `<a href="${escapeHtml(href)}" target="_blank" rel="noopener noreferrer">${escapeHtml(source.title)} ↗</a>` : escapeHtml(source.title)}<p>${escapeHtml(source.role)}</p><small>${escapeHtml(source.status)}</small></div>`;
    }).join('');
  }
  renderDetails = function renderPropertyPanel() {
    const incoming = records.flatMap(record => record.relations.filter(relation => relation.target === selected.name).map(relation => ({source: record.name, predicate: relation.predicate, description: relation.description})));
    $('details').innerHTML = `<h2>${escapeHtml(label(selected))}</h2>${selected.cartography ? `<p class="canonical-name">${escapeHtml(selected.canonicalName)}</p>` : ''}<span class="tag">${escapeHtml(selected.domain)}</span><span class="tag orange">${escapeHtml(selected.status)}</span><p class="muted">${escapeHtml(selected.definition)}</p>${selected.domain === 'Cartography' ? '<a class="ontology-studio-cta" href="../cartography/?view=structure">Open full property-card diagram in Cartography Studio ↗</a>' : ''}<h3>Identity &amp; classification</h3><table><tr><td>Identifier</td><td>${escapeHtml(selected.id)}</td></tr><tr><td>Entity kind</td><td>${escapeHtml(selected.kind)}</td></tr><tr><td>Mapping status</td><td>${escapeHtml(selected.mappingStatus)}</td></tr><tr><td>Source</td><td>${escapeHtml(selected.source)}</td></tr></table><h3>Properties (${selected.properties.length})</h3>${propertiesHTML(selected)}<h3>Outgoing relations (${selected.relations.length})</h3>${selected.relations.map(relation => relationshipHTML(relation)).join('') || '<p class="muted">No formal relations registered yet.</p>'}<h3>Incoming relations (${incoming.length})</h3>${incoming.map(relation => relationshipHTML(relation, true)).join('') || '<p class="muted">None registered yet.</p>'}<h3>Provenance &amp; standards</h3>${sourcesHTML(selected)}`;
  };

  $('domains').addEventListener('toggle', event => {
    const key = event.target.dataset?.folder;
    if (!key) return;
    if (event.target.open) state.openFolders.add(key); else state.openFolders.delete(key);
  }, true);
  $('domains').addEventListener('click', event => {
    const entity = event.target.closest('[data-name]');
    if (entity) { choose(entity.dataset.name); return; }
    const filter = event.target.closest('[data-domain]');
    if (filter) { domain = filter.dataset.domain; renderList(); draw(); }
  });
  $('details').addEventListener('click', event => {
    const link = event.target.closest('[data-jump]');
    if (link) choose(link.dataset.jump);
  });
  $('search').oninput = event => {
    query = event.target.value;
    if (query) domain = 'All';
    renderList(); draw();
  };

  async function loadKnowledge() {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 15000);
    try {
      const response = await fetch('../cartography/knowledge.json', {signal: controller.signal});
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const knowledge = await response.json();
      if (!Array.isArray(knowledge.classes) || !Array.isArray(knowledge.sources)) throw new Error('Invalid ontology catalog');
      const existingNames = new Set(records.map(record => record.name));
      const existingIds = new Map(records.map(record => [record.id, record]));
      for (const item of knowledge.classes) {
        if (typeof item.id !== 'string' || typeof item.name !== 'string' || !Array.isArray(item.properties) || !Array.isArray(item.relations)) throw new Error('Invalid class definition');
        let displayName = existingIds.get(item.id)?.name || item.name;
        if (!existingIds.has(item.id) && existingNames.has(displayName)) displayName = `Cartographic ${item.name}`;
        if (!existingIds.has(item.id) && existingNames.has(displayName)) throw new Error('Duplicate ontology class name');
        state.classNames.set(item.name, displayName);
        existingNames.add(displayName);
      }
      const additions = knowledge.classes.filter(item => !existingIds.has(item.id)).map(item => ({
        id: item.id,
        name: state.classNames.get(item.name),
        canonicalName: item.name,
        displayLabel: state.classNames.get(item.name).replace(/([a-z])([A-Z])/g, '$1 $2'),
        domain: 'Cartography',
        definition: item.definition,
        properties: item.properties.map(property => [property.name, property.type, property.description, property.cardinality || 'unspecified']),
        relations: item.relations.map(relation => ({...relation, target: state.classNames.get(relation.target) || relation.target})),
        status: 'draft', kind: 'class', cartography: true,
        mappingStatus: 'proposed alignment; no equivalence asserted',
        standardMappings: [],
        source: `${knowledge.title || 'Cartography ontology'} · ${knowledge.version || 'draft'}`,
        sources: knowledge.sources.filter(source => (item.sourceIds || []).includes(source.id)),
      }));
      const names = new Set([...records, ...additions].map(record => record.name));
      if (additions.some(record => record.relations.some(relation => !names.has(relation.target)))) throw new Error('Unresolved ontology relationship target');
      records.push(...additions);
      additions.forEach(record => byName.set(record.name, record));
      state.loaded = true;
      $('cartographyLoad').textContent = `${knowledge.classes.length} Cartography classes · definitions, relationships and references.`;
      $('cartographyLoad').classList.remove('error');
      renderList(); renderDetails(); draw();
    } catch (error) {
      $('cartographyLoad').textContent = `Cartography definitions could not load (${error.name === 'AbortError' ? 'request timed out' : error.message}). Reload to retry; the base registry is available.`;
      $('cartographyLoad').classList.add('error');
    } finally { clearTimeout(timeout); }
  }
  openSelection(selected);
  renderList(); renderDetails();
  loadKnowledge();
})();
