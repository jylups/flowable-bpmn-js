/**
 * Keeps a Flowable model as it was written where bpmn-js would change it
 * although nothing was edited:
 *
 * - Expanded subprocesses: Flowable Design and the Flowable engine write an
 *   expanded subprocess shape without `isExpanded`, which BPMN DI reads as
 *   collapsed. bpmn-js would draw it closed and, on save, move its children's
 *   shapes to a diagram of their own with new coordinates. A subprocess shape
 *   without `isExpanded` whose children are drawn on the same plane, or which
 *   has no children, is read as expanded; the attribute isn't written back.
 * - Exclusive gateway markers: bpmn-js sets `isMarkerVisible` on a gateway
 *   shape that has none, so the marker shows as it does in Flowable. It isn't
 *   written back where the model had no such attribute.
 * - Attributes with their default value, such as `typeLanguage`,
 *   `expressionLanguage` or `isInterrupting="true"`: moddle doesn't write a
 *   value equal to the default, so a model that states it would lose it. A
 *   value the model sets (read from the file or set by an edit) is written,
 *   even when it equals the default.
 * - Empty labels: renaming an element gives its shape an empty
 *   `bpmndi:BPMNLabel`, which an undo doesn't remove. An empty label (no
 *   bounds, style or ID) isn't written where the file's shape had none.
 */

/**
 * Reads the subprocess and gateway shapes as Flowable does. Call it when
 * the model is parsed, before bpmn-js draws it.
 *
 * @param {ModdleElement} definitions
 *
 * @return {{ expanded: Set<ModdleElement>, markers: Set<ModdleElement>, labelled: Set<ModdleElement> }}
 *   the shapes that got `isExpanded`, the gateway shapes without
 *   `isMarkerVisible`, and the shapes and edges with a label, so saving can
 *   leave out what reading or bpmn-js added
 */
export function readAsFlowable(definitions) {
  const expanded = new Set();
  const markers = new Set();
  const labelled = new Set();

  const planes = (definitions.get('diagrams') || [])
    .map(diagram => diagram.plane)
    .filter(Boolean);

  for (const plane of planes) {
    for (const di of plane.get('planeElement') || []) {
      if (di.label) {
        labelled.add(di);
      }
    }

    const shapes = (plane.get('planeElement') || []).filter(di => di.$instanceOf('bpmndi:BPMNShape'));
    const drawn = new Set(shapes.map(di => di.bpmnElement).filter(Boolean));

    for (const di of shapes) {
      const element = di.bpmnElement;

      if (!element) {
        continue;
      }

      if (element.$instanceOf('bpmn:SubProcess') && !hasOwn(di, 'isExpanded') && isDrawnExpanded(element, drawn)) {
        di.isExpanded = true;
        expanded.add(di);
      }

      if (element.$instanceOf('bpmn:ExclusiveGateway') && !hasOwn(di, 'isMarkerVisible')) {
        markers.add(di);
      }
    }
  }

  return { expanded, markers, labelled };
}

/**
 * Prepares the model to be written as it was read (see the module comment).
 * Call it when saving starts, and the returned function when saving is done.
 *
 * @param {ModdleElement} definitions
 * @param {{ expanded: Set<ModdleElement>, markers: Set<ModdleElement>, labelled: Set<ModdleElement> }} read
 *   what readAsFlowable returned
 *
 * @return {Function} restores the model as the editor uses it
 */
export function writeAsRead(definitions, { expanded, markers, labelled = new Set() }) {
  const restore = [];

  // leave out what reading added, while it still has the value reading gave it
  for (const di of expanded) {
    leaveOut(di, 'isExpanded', true, restore);
  }

  for (const di of markers) {
    leaveOut(di, 'isMarkerVisible', true, restore);
  }

  // leave out empty labels the file's shapes and edges didn't have
  for (const diagram of definitions.get('diagrams') || []) {
    for (const di of (diagram.plane && diagram.plane.get('planeElement')) || []) {
      const label = di.label;

      if (label && !labelled.has(di) && isEmptyLabel(label)) {
        delete di.label;
        restore.push(() => {
          di.label = label;
        });
      }
    }
  }

  // write values that equal the default as generic attributes, which moddle always writes
  forEachElement(definitions, element => {
    for (const property of element.$descriptor.properties) {
      if (!property.isAttr || property.isMany || property.default === undefined) {
        continue;
      }

      if (!hasOwn(element, property.name) || element[property.name] !== property.default) {
        continue;
      }

      const name = attributeName(element, property);
      const attrs = element.$attrs;

      if (attrs[name] === undefined) {
        attrs[name] = String(property.default);
        restore.push(() => delete attrs[name]);
      }
    }
  });

  return function() {
    restore.reverse().forEach(fn => fn());
  };
}


function isDrawnExpanded(subProcess, drawn) {
  const children = [
    ...(subProcess.get('flowElements') || []),
    ...(subProcess.get('artifacts') || [])
  ];

  return !children.length || children.some(child => drawn.has(child));
}

function isEmptyLabel(label) {
  return !label.bounds && !label.labelStyle && !label.id && !Object.keys(label.$attrs || {}).length;
}

function leaveOut(element, name, value, restore) {
  if (element[name] === value) {
    delete element[name];
    restore.push(() => {
      element[name] = value;
    });
  }
}

/**
 * The name the attribute has in the XML: without a prefix in the element's
 * own namespace, with its prefix in another one (an extension attribute).
 */
function attributeName(element, property) {
  const ns = property.ns;

  return ns.prefix === element.$descriptor.ns.prefix ? ns.localName : ns.prefix + ':' + ns.localName;
}

/**
 * Calls fn for the element and every model element it contains (not the
 * ones it refers to).
 */
function forEachElement(element, fn, seen = new Set()) {
  if (!isModdleElement(element) || seen.has(element)) {
    return;
  }

  seen.add(element);
  fn(element);

  for (const property of element.$descriptor.properties) {
    if (property.isReference || property.isAttr) {
      continue;
    }

    const value = element[property.name];

    if (Array.isArray(value)) {
      value.forEach(child => forEachElement(child, fn, seen));
    } else {
      forEachElement(value, fn, seen);
    }
  }
}

function isModdleElement(value) {
  return !!value && typeof value === 'object' && !!value.$descriptor && !!value.$attrs;
}

function hasOwn(object, name) {
  return Object.prototype.hasOwnProperty.call(object, name);
}
