import {
  migrateActivitiXML,
  registerUnknownFlowableElements,
  useFlowablePrefix
} from '@jylups/flowable-bpmn-moddle';

import { createMissingDefinitions } from '@jylups/flowable-bpmn-js-behaviors/missing-definitions';

import { readAsFlowable, writeAsRead } from './WriteAsRead.js';

/**
 * Runs before bpmn-js claims the imported IDs, so created definitions are
 * claimed too.
 */
const HIGH_PRIORITY = 1500;


/**
 * Reads and writes Flowable models the way the Flowable descriptor needs:
 *
 * - on import, Activiti namespace declarations move to the Flowable
 *   namespace (migrateActivitiXML), and flowable:* elements the descriptor
 *   does not define are registered so they are kept
 *   (registerUnknownFlowableElements);
 * - references Flowable resolves by code or name get the error, message,
 *   signal or escalation they stand for (createMissingDefinitions from the
 *   behaviors package), in the viewers too;
 * - on save, other prefixes bound to the Flowable namespace are dropped, so
 *   everything is written as flowable: (useFlowablePrefix);
 * - an unedited model is written as it was read: expanded subprocesses
 *   without `isExpanded`, gateway markers, attributes with their default
 *   value and shapes without a label stay as the file had them (see
 *   WriteAsRead.js).
 */
export default class FlowableXML {

  constructor(eventBus, moddle) {
    let read = { expanded: new Set(), markers: new Set(), labelled: new Set() };
    let restore = null;

    eventBus.on('import.parse.start', ({ xml }) => {
      const migrated = migrateActivitiXML(xml);

      registerUnknownFlowableElements(moddle, migrated);

      return migrated;
    });

    eventBus.on('import.parse.complete', HIGH_PRIORITY, ({ error, definitions, warnings, elementsById }) => {
      if (!error && definitions) {
        createMissingDefinitions(definitions, { warnings, elementsById });

        // before bpmn-js draws the model (and moves the shapes of collapsed subprocesses)
        read = readAsFlowable(definitions);
      }
    });

    eventBus.on('saveXML.start', ({ definitions }) => {
      useFlowablePrefix(definitions);

      restore = writeAsRead(definitions, read);
    });

    eventBus.on('saveXML.done', () => {
      if (restore) {
        restore();
        restore = null;
      }
    });
  }
}

FlowableXML.$inject = [ 'eventBus', 'moddle' ];
