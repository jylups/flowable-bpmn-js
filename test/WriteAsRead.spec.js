import { afterEach, describe, expect, it } from 'vitest';

import { isExpanded } from 'bpmn-js/lib/util/DiUtil';

import { Modeler, Viewer } from '../index.js';

import { cleanUp, create } from './helper.js';

import xml from './fixtures/flowable-design.bpmn?raw';

const BPMN = 'http://www.omg.org/spec/BPMN/20100524/MODEL';
const BPMNDI = 'http://www.omg.org/spec/BPMN/20100524/DI';


function parse(text) {
  return new DOMParser().parseFromString(text, 'application/xml');
}

function byId(document, namespace, localName, id) {
  return [ ...document.getElementsByTagNameNS(namespace, localName) ].find(element => element.getAttribute('id') === id);
}

function shapeOf(document, elementId) {
  return [ ...document.getElementsByTagNameNS(BPMNDI, 'BPMNShape') ].find(shape => shape.getAttribute('bpmnElement') === elementId);
}


describe('write as read', function() {

  afterEach(cleanUp);


  describe('a model from Flowable Design', function() {

    it('opens an expanded subprocess without isExpanded as expanded', async function() {

      // given
      const { instance } = create(Modeler);

      // when
      await instance.importXML(xml);

      // then
      const subProcess = instance.get('elementRegistry').get('cancelSubProcess');
      const start = instance.get('elementRegistry').get('cancelStart');

      expect(isExpanded(subProcess)).toBe(true);

      // drawn on the process' plane, inside the subprocess
      expect(start.parent).toBe(subProcess);
      expect(start.x).toBe(150);
    });


    it('saves an unedited model as it was read', async function() {

      // given
      const { instance } = create(Modeler);
      await instance.importXML(xml);

      // when
      const { xml: saved } = await instance.saveXML({ format: true });
      const document = parse(saved);

      // then
      const definitions = document.documentElement;

      expect(definitions.getAttribute('typeLanguage')).toBe('http://www.w3.org/2001/XMLSchema');
      expect(definitions.getAttribute('expressionLanguage')).toBe('http://www.w3.org/1999/XPath');
      expect(byId(document, BPMN, 'startEvent', 'cancelStart').getAttribute('isInterrupting')).toBe('true');

      // one diagram, with the subprocess' children where they were
      expect(document.getElementsByTagNameNS(BPMNDI, 'BPMNDiagram').length).toBe(1);
      expect(shapeOf(document, 'cancelSubProcess').hasAttribute('isExpanded')).toBe(false);
      expect(shapeOf(document, 'cancelStart').getElementsByTagNameNS('*', 'Bounds')[0].getAttribute('x')).toBe('150');

      // the gateway shape had no isMarkerVisible
      expect(shapeOf(document, 'decision').hasAttribute('isMarkerVisible')).toBe(false);
    });


    it('keeps the model as the editor uses it after saving', async function() {

      // given
      const { instance } = create(Modeler);
      await instance.importXML(xml);

      // when
      await instance.saveXML();

      // then
      const registry = instance.get('elementRegistry');

      expect(isExpanded(registry.get('cancelSubProcess'))).toBe(true);
      expect(registry.get('decision').di.isMarkerVisible).toBe(true);
      expect(registry.get('cancelStart').businessObject.$attrs.isInterrupting).toBeUndefined();
    });


    it('saves the same in the viewer', async function() {

      // given
      const { instance } = create(Viewer);
      await instance.importXML(xml);

      // when
      const { xml: saved } = await instance.saveXML();
      const document = parse(saved);

      // then
      expect(document.getElementsByTagNameNS(BPMNDI, 'BPMNDiagram').length).toBe(1);
      expect(document.documentElement.getAttribute('typeLanguage')).toBe('http://www.w3.org/2001/XMLSchema');
    });
  });


  describe('edits', function() {

    it('writes an interrupting start event changed to non-interrupting, and back', async function() {

      // given
      const { instance } = create(Modeler);
      await instance.importXML(xml);

      const start = instance.get('elementRegistry').get('cancelStart');
      const modeling = instance.get('modeling');

      // when
      modeling.updateProperties(start, { isInterrupting: false });
      const nonInterrupting = parse((await instance.saveXML()).xml);

      modeling.updateProperties(start, { isInterrupting: true });
      const interrupting = parse((await instance.saveXML()).xml);

      // then
      expect(byId(nonInterrupting, BPMN, 'startEvent', 'cancelStart').getAttribute('isInterrupting')).toBe('false');
      expect(byId(interrupting, BPMN, 'startEvent', 'cancelStart').getAttribute('isInterrupting')).toBe('true');
    });


    it('saves a model renamed and undone as before the rename', async function() {

      // given
      const { instance } = create(Modeler);
      await instance.importXML(xml);

      const { xml: before } = await instance.saveXML({ format: true });
      const subProcess = instance.get('elementRegistry').get('cancelSubProcess');

      // when
      instance.get('modeling').updateProperties(subProcess, { name: 'Cancel Lead' });
      const renamed = parse((await instance.saveXML()).xml);

      // bpmn-js gave the shape an empty label, which the undo keeps
      expect(subProcess.di.label).toBeDefined();

      instance.get('commandStack').undo();
      const { xml: undone } = await instance.saveXML({ format: true });

      // then
      expect(byId(renamed, BPMN, 'subProcess', 'cancelSubProcess').getAttribute('name')).toBe('Cancel Lead');
      expect(shapeOf(renamed, 'cancelSubProcess').getElementsByTagNameNS(BPMNDI, 'BPMNLabel').length).toBe(0);
      expect(undone).toBe(before);
    });


    it('keeps the labels the file has', async function() {

      // given
      const labelled = xml.replace(
        '<omgdc:Bounds height="40.0" width="40.0" x="200.0" y="95.0"></omgdc:Bounds>',
        '<omgdc:Bounds height="40.0" width="40.0" x="200.0" y="95.0"></omgdc:Bounds><bpmndi:BPMNLabel></bpmndi:BPMNLabel>'
      );

      const { instance } = create(Modeler);
      await instance.importXML(labelled);

      // when
      const document = parse((await instance.saveXML()).xml);

      // then
      expect(shapeOf(document, 'decision').getElementsByTagNameNS(BPMNDI, 'BPMNLabel').length).toBe(1);
    });


    it('writes a subprocess the user collapsed as collapsed', async function() {

      // given
      const { instance } = create(Modeler);
      await instance.importXML(xml);

      const subProcess = instance.get('elementRegistry').get('cancelSubProcess');

      // when
      instance.get('bpmnReplace').replaceElement(subProcess, {
        type: 'bpmn:SubProcess',
        triggeredByEvent: true,
        isExpanded: false
      });

      const document = parse((await instance.saveXML()).xml);

      // then
      expect(shapeOf(document, 'cancelSubProcess').getAttribute('isExpanded')).toBe('false');
    });


    it('writes isExpanded for a subprocess shape that states it', async function() {

      // given
      const { instance } = create(Modeler);
      await instance.importXML(xml.replace('id="BPMNShape_cancelSubProcess"', 'id="BPMNShape_cancelSubProcess" isExpanded="true"'));

      // when
      const document = parse((await instance.saveXML()).xml);

      // then
      expect(shapeOf(document, 'cancelSubProcess').getAttribute('isExpanded')).toBe('true');
    });
  });


  describe('collapsed subprocesses', function() {

    it('leaves a subprocess whose children are drawn elsewhere collapsed', async function() {

      // given: the children have no shapes on the process' plane
      const collapsed = xml
        .replace(/<bpmndi:BPMNShape bpmnElement="cancelStart"[\s\S]*?<\/bpmndi:BPMNShape>/, '')
        .replace(/<bpmndi:BPMNShape bpmnElement="cancelEnd"[\s\S]*?<\/bpmndi:BPMNShape>/, '')
        .replace(/<bpmndi:BPMNEdge bpmnElement="cancelFlow"[\s\S]*?<\/bpmndi:BPMNEdge>/, '');

      const { instance } = create(Modeler);

      // when
      await instance.importXML(collapsed);

      // then
      expect(isExpanded(instance.get('elementRegistry').get('cancelSubProcess'))).toBe(false);
    });
  });
});
