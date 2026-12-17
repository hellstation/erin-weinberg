// Project data rules for Erin Weinberg. No DOM: the editor and the node tests share this file.
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.ErinWeinbergModel = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const STANDALONE_FORMAT = 'erin-weinberg-standalone';
  const HEX_COLOR = /^#[0-9a-fA-F]{6}$/;
  const IMAGE_DATA = /^data:image\/(?:png|jpeg);base64,/i;

  function clamp(value, min, max) {
    return Math.min(max, Math.max(min, value));
  }

  function validSide(side) {
    return ['top', 'right', 'bottom', 'left'].includes(side);
  }

  function defaultId() {
    return 'n' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  }

  function normalizeTextNodeDefaults(value) {
    const hasBorder = value && typeof value.hasBorder === 'boolean'
      ? value.hasBorder
      : false;
    const borderColor = value && typeof value.borderColor === 'string' && HEX_COLOR.test(value.borderColor.trim())
      ? value.borderColor.trim().toLowerCase()
      : '#111111';
    return { hasBorder, borderColor };
  }

  function normalizeProjectImageAssets(input) {
    if (input == null) return {};
    if (typeof input !== 'object' || Array.isArray(input)) throw new Error('Invalid image asset dictionary');
    const entries = Object.entries(input);
    if (entries.length > 500) throw new Error('Too many project image assets');
    // A null-prototype dictionary avoids special-property assignment while reading untrusted JSON keys.
    const assets = Object.create(null);
    entries.forEach(([key, value]) => {
      if (!key || key.length > 256 || ['__proto__', 'prototype', 'constructor'].includes(key) ||
          typeof value !== 'string' || value.length > 12000000 ||
          !IMAGE_DATA.test(value)) {
        throw new Error('Invalid project image asset');
      }
      assets[key] = value;
    });
    return assets;
  }

  // Keep the limits aligned with sanitizeScene() so imports stay bounded and predictable.
  function validateProjectSceneStructure(input, label = 'scene') {
    if (!input || typeof input !== 'object' || Array.isArray(input)) {
      throw new Error(`Invalid ${label}`);
    }
    if (!Array.isArray(input.nodes) || !Array.isArray(input.edges)) {
      throw new Error(`Invalid ${label} collections`);
    }
    if (input.nodes.length > 500 || input.edges.length > 2000) {
      throw new Error(`Project ${label} exceeds size limits`);
    }

    const nodeIds = new Set();
    const optionalNumericFields = ['x', 'y', 'width', 'height', 'fontSize', 'aspectRatio'];
    input.nodes.forEach((node, index) => {
      if (!node || typeof node !== 'object' || Array.isArray(node)) {
        throw new Error(`Invalid node at ${label}[${index}]`);
      }
      if (typeof node.id !== 'string' || !node.id.trim() || node.id.length > 160) {
        throw new Error(`Invalid node id at ${label}[${index}]`);
      }
      if (nodeIds.has(node.id)) throw new Error(`Duplicate node id in ${label}`);
      nodeIds.add(node.id);

      if (node.type != null && !['text', 'image'].includes(node.type)) {
        throw new Error(`Invalid node type at ${label}[${index}]`);
      }
      if (node.text != null && typeof node.text !== 'string') {
        throw new Error(`Invalid node text at ${label}[${index}]`);
      }
      if (typeof node.text === 'string' && node.text.length > 10000) {
        throw new Error(`Node text is too long at ${label}[${index}]`);
      }
      optionalNumericFields.forEach(field => {
        if (node[field] == null) return;
        const value = Number(node[field]);
        if (!Number.isFinite(value)) throw new Error(`Invalid node ${field} at ${label}[${index}]`);
      });
      if (node.image != null && typeof node.image !== 'string') {
        throw new Error(`Invalid image data at ${label}[${index}]`);
      }
      if (typeof node.image === 'string' && node.image &&
          (node.image.length > 12000000 || !IMAGE_DATA.test(node.image))) {
        throw new Error(`Invalid image payload at ${label}[${index}]`);
      }
      if (node.imageKey != null && (typeof node.imageKey !== 'string' || node.imageKey.length > 256)) {
        throw new Error(`Invalid image key at ${label}[${index}]`);
      }
      if (node.color != null && typeof node.color !== 'string') {
        throw new Error(`Invalid node color at ${label}[${index}]`);
      }
      if (node.framed != null && typeof node.framed !== 'boolean') {
        throw new Error(`Invalid node frame flag at ${label}[${index}]`);
      }
      if (node.borderColor != null &&
          (typeof node.borderColor !== 'string' || !HEX_COLOR.test(node.borderColor.trim()))) {
        throw new Error(`Invalid node border color at ${label}[${index}]`);
      }
    });

    const edgeIds = new Set();
    input.edges.forEach((edge, index) => {
      if (!edge || typeof edge !== 'object' || Array.isArray(edge)) {
        throw new Error(`Invalid edge at ${label}[${index}]`);
      }
      if (typeof edge.from !== 'string' || typeof edge.to !== 'string' ||
          !edge.from || !edge.to || edge.from === edge.to ||
          !nodeIds.has(edge.from) || !nodeIds.has(edge.to)) {
        throw new Error(`Invalid edge endpoints at ${label}[${index}]`);
      }
      if (edge.id != null) {
        if (typeof edge.id !== 'string' || !edge.id.trim() || edge.id.length > 160) {
          throw new Error(`Invalid edge id at ${label}[${index}]`);
        }
        if (edgeIds.has(edge.id)) throw new Error(`Duplicate edge id in ${label}`);
        edgeIds.add(edge.id);
      }
      ['fromSide', 'toSide', 'style', 'color'].forEach(field => {
        if (edge[field] != null && typeof edge[field] !== 'string') {
          throw new Error(`Invalid edge ${field} at ${label}[${index}]`);
        }
      });
      ['bidirectional', 'arrowhead'].forEach(field => {
        if (edge[field] != null && typeof edge[field] !== 'boolean') {
          throw new Error(`Invalid edge ${field} at ${label}[${index}]`);
        }
      });
    });
    return true;
  }

  function validateProjectDataStructure(data) {
    if (!data || typeof data !== 'object' || Array.isArray(data)) {
      throw new Error('Invalid project envelope');
    }
    validateProjectSceneStructure(data.scene, 'scene');
    normalizeProjectImageAssets(data.images);
    if (data.timeline != null) {
      if (!Array.isArray(data.timeline) || data.timeline.length > 500) {
        throw new Error('Invalid project timeline');
      }
      data.timeline.forEach((frame, index) => {
        if (!frame || typeof frame !== 'object' || Array.isArray(frame)) {
          throw new Error(`Invalid timeline frame ${index}`);
        }
        if (frame.at != null && !Number.isFinite(Number(frame.at))) {
          throw new Error(`Invalid timeline timestamp ${index}`);
        }
        validateProjectSceneStructure(frame.scene, `timeline frame ${index}`);
      });
    }
    if (data.cameraBookmarks != null && (typeof data.cameraBookmarks !== 'object' || Array.isArray(data.cameraBookmarks))) {
      throw new Error('Invalid camera bookmarks');
    }
    if (data.textNodeDefaults != null) {
      const defaults = data.textNodeDefaults;
      if (!defaults || typeof defaults !== 'object' || Array.isArray(defaults)) {
        throw new Error('Invalid text node defaults');
      }
      if (defaults.hasBorder != null && typeof defaults.hasBorder !== 'boolean') {
        throw new Error('Invalid default text node frame flag');
      }
      if (defaults.borderColor != null &&
          (typeof defaults.borderColor !== 'string' || !HEX_COLOR.test(defaults.borderColor.trim()))) {
        throw new Error('Invalid default text node border color');
      }
    }
    if (data.title != null && typeof data.title !== 'string') throw new Error('Invalid project title');
    if (data.notes != null && (typeof data.notes !== 'string' || data.notes.length > 100000)) {
      throw new Error('Invalid project notes');
    }
    if (data.workedMs != null && (!Number.isFinite(Number(data.workedMs)) || Number(data.workedMs) < 0)) {
      throw new Error('Invalid project work time');
    }
    if (data.projectStartedAt != null && !Number.isFinite(Number(data.projectStartedAt))) {
      throw new Error('Invalid project start time');
    }
    if (data.checklist != null) {
      if (!Array.isArray(data.checklist) || data.checklist.length > 300) throw new Error('Invalid project checklist');
      data.checklist.forEach((item, index) => {
        if (!item || typeof item !== 'object' || Array.isArray(item) ||
            (item.id != null && typeof item.id !== 'string') ||
            (item.text != null && typeof item.text !== 'string') ||
            (item.done != null && typeof item.done !== 'boolean')) {
          throw new Error(`Invalid checklist item ${index}`);
        }
      });
    }
    return true;
  }

  function sanitizeProjectChecklist(input, createId) {
    const nextId = typeof createId === 'function' ? createId : defaultId;
    if (!Array.isArray(input)) return [];
    return input.slice(0, 300).map(item => ({
      id: item && typeof item.id === 'string' && item.id ? item.id : nextId(),
      text: String(item && item.text || '').trim().slice(0, 240),
      done: Boolean(item && item.done === true)
    })).filter(item => item.text);
  }

  function sanitizeNode(n, imageStore, createId) {
    const nextId = typeof createId === 'function' ? createId : defaultId;
    const store = imageStore || new Map();
    const id = String(n && n.id || nextId());
    const type = n && n.type === 'image' ? 'image' : 'text';
    let imageKey = type === 'image'
      ? (typeof (n && n.imageKey) === 'string' && n.imageKey ? n.imageKey : `image:${id}`)
      : '';
    const imageData = type === 'image'
      ? (typeof (n && n.image) === 'string' && n.image
          ? n.image.slice(0, 12000000)
          : (store.get(imageKey) || ''))
      : '';
    // Older imported timelines may contain different image payloads for the same
    // node id. Keep each payload immutable so snapshots never alias the wrong image.
    if (imageData && store.has(imageKey) && store.get(imageKey) !== imageData) {
      imageKey = `image:${id}:${nextId()}`;
    }
    if (imageData) store.set(imageKey, imageData);
    return {
      id,
      x: clamp(Number(n && n.x) || 0, 0, 100000),
      y: clamp(Number(n && n.y) || 0, 0, 100000),
      text: String(n && n.text || '').slice(0, 10000),
      width: clamp(Number(n && n.width) || 180, 10, 2000),
      height: clamp(Number(n && n.height) || 42, 10, 1200),
      fontSize: clamp(Number(n && n.fontSize) || 16, 8, 80),
      autoSize: !n || n.autoSize !== false,
      color: typeof (n && n.color) === 'string' && HEX_COLOR.test(n.color.trim()) ? n.color.trim().toLowerCase() : '#111111',
      underline: !!(n && n.underline),
      highlight: !!(n && n.highlight),
      framed: type === 'text' && !!(n && n.framed),
      borderColor: typeof (n && n.borderColor) === 'string' && HEX_COLOR.test(n.borderColor.trim())
        ? n.borderColor.trim().toLowerCase()
        : '#111111',
      type,
      image: imageData,
      imageKey: imageData ? imageKey : '',
      aspectRatio: n && n.type === 'image' && Number(n.aspectRatio) > 0
        ? clamp(Number(n.aspectRatio), 0.01, 100)
        : (n && n.type === 'image' && Number(n.width) > 0 && Number(n.height) > 0 ? clamp(Number(n.width) / Number(n.height), 0.01, 100) : 1)
    };
  }

  function sanitizeScene(input, imageStore, createId) {
    const nextId = typeof createId === 'function' ? createId : defaultId;
    const nodes = Array.isArray(input && input.nodes) ? input.nodes.slice(0, 500).map(n => sanitizeNode(n, imageStore, nextId)) : [];
    const ids = new Set(nodes.map(n => n.id));
    const edges = Array.isArray(input && input.edges) ? input.edges.slice(0, 2000).filter(e => e && ids.has(e.from) && ids.has(e.to) && e.from !== e.to).map(e => ({
      id: String(e.id || nextId()), from: String(e.from), to: String(e.to),
      fromSide: validSide(e.fromSide) ? e.fromSide : 'right',
      toSide: validSide(e.toSide) ? e.toSide : 'left',
      style: ['curved', 'straight', 'square', 'dashed'].includes(e.style) ? e.style : 'curved',
      color: typeof e.color === 'string' && HEX_COLOR.test(e.color) ? e.color.toLowerCase() : '#171717',
      bidirectional: e.bidirectional === true,
      arrowhead: e.arrowhead !== false
    })) : [];
    return { nodes, edges };
  }

  function restoreImportedSceneColors(sourceScene) {
    if (!sourceScene || typeof sourceScene !== 'object' || Array.isArray(sourceScene)) return sourceScene;
    const nodes = Array.isArray(sourceScene.nodes) ? sourceScene.nodes.map(node => {
      if (!node || typeof node !== 'object' || Array.isArray(node)) return node;
      const restored = { ...node };
      const rawColor = typeof node.rawColor === 'string' && /^#[0-9a-f]{6}$/i.test(node.rawColor)
        ? node.rawColor.toLowerCase()
        : node.color;
      const rawBorderColor = typeof node.rawBorderColor === 'string' && /^#[0-9a-f]{6}$/i.test(node.rawBorderColor)
        ? node.rawBorderColor.toLowerCase()
        : node.borderColor;
      if (typeof rawColor === 'string') restored.color = rawColor;
      if (typeof rawBorderColor === 'string') restored.borderColor = rawBorderColor;
      delete restored.rawColor;
      delete restored.rawBorderColor;
      return restored;
    }) : sourceScene.nodes;
    return { ...sourceScene, nodes };
  }

  function normalizeImportedProjectObject(rawData) {
    if (!rawData || typeof rawData !== 'object' || Array.isArray(rawData)) {
      throw new Error('Invalid imported project object');
    }
    let data = rawData;
    if (rawData.format === STANDALONE_FORMAT && Array.isArray(rawData.nodes)) {
      data = {
        format: 'osint-visualization',
        version: 2,
        title: rawData.title,
        scene: restoreImportedSceneColors({ nodes: rawData.nodes, edges: rawData.edges }),
        timeline: Array.isArray(rawData.timeline) ? rawData.timeline.map(frame => ({
          ...frame,
          scene: restoreImportedSceneColors(frame && frame.scene)
        })) : rawData.timeline,
        images: rawData.images,
        projectStartedAt: rawData.projectStartedAt,
        workedMs: rawData.workedMs,
        notes: rawData.notes,
        checklist: rawData.checklist,
        cameraBookmarks: rawData.cameraBookmarks,
        textNodeDefaults: rawData.textNodeDefaults
      };
    } else if (rawData.scene && typeof rawData.scene === 'object') {
      // Also restore raw theme-independent colors if a compatible envelope
      // includes standalone-viewer color metadata.
      data = {
        ...rawData,
        scene: restoreImportedSceneColors(rawData.scene),
        timeline: Array.isArray(rawData.timeline) ? rawData.timeline.map(frame => ({
          ...frame,
          scene: restoreImportedSceneColors(frame && frame.scene)
        })) : rawData.timeline
      };
    }
    validateProjectDataStructure(data);
    return data;
  }

  function findNodeIds(nodes, query) {
    const normalized = String(query || '').trim().toLocaleLowerCase('ru');
    if (!normalized || !Array.isArray(nodes)) return [];
    const compactQuery = normalized.replace(/[\s\u00a0.()\-+_/]/g, '');
    const useCompact = compactQuery.length >= 3 && /[0-9]/.test(compactQuery);
    const matches = [];
    nodes.forEach(node => {
      if (!node || typeof node.id !== 'string') return;
      const text = String(node.text || '').toLocaleLowerCase('ru');
      if (!text) return;
      const compactText = text.replace(/[\s\u00a0.()\-+_/]/g, '');
      if (text.includes(normalized) || (useCompact && compactText.includes(compactQuery))) matches.push(node.id);
    });
    return matches;
  }

  return {
    STANDALONE_FORMAT,
    normalizeTextNodeDefaults,
    normalizeProjectImageAssets,
    validateProjectSceneStructure,
    validateProjectDataStructure,
    sanitizeProjectChecklist,
    sanitizeNode,
    sanitizeScene,
    restoreImportedSceneColors,
    normalizeImportedProjectObject,
    findNodeIds
  };
});
