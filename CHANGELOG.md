# Changelog

All notable changes to this package are documented here.

## Unreleased

## 0.1.3

* `FIX`: don't write the empty `bpmndi:BPMNLabel` bpmn-js gives a shape when an element is renamed, where the file's shape had no label, so a rename that is undone saves the model as before ([jylups/bpmn-js-env#105](https://github.com/jylups/bpmn-js-env/issues/105))

## 0.1.2

* `FIX`: save an unedited Flowable Design model as it was read: an expanded subprocess shape without `isExpanded` opens expanded and its children keep their shapes on the process' plane (instead of moving to a new diagram), `isMarkerVisible` isn't added to exclusive gateway shapes, and values equal to the default (`typeLanguage`, `expressionLanguage`, `isInterrupting="true"`) are kept ([jylups/bpmn-js-env#105](https://github.com/jylups/bpmn-js-env/issues/105))

## 0.1.1

* `FIX`: build the browser distro with `@jylups/flowable-bpmn-moddle` 0.1.1, and require it, so the bundles read the edge dockers Flowable writes on every `bpmndi:BPMNEdge` (`flowable:sourceDockerX`, `sourceDockerY`, `targetDockerX`, `targetDockerY`) without an import warning for each ([jylups/bpmn-js-env#104](https://github.com/jylups/bpmn-js-env/issues/104))

## 0.1.0

First stable release, with the features of 0.1.0-next.0.

## 0.1.0-next.0

First prerelease: a bpmn-js modeler and viewers for Flowable BPMN models, with the Flowable moddle descriptor, behaviors and properties panel built in.

* `DOCS`: add the integration guide for apps (Vite, styles, panel container, `.bpmn` and `.bpmn20.xml` files), and build the distro before packing ([jylups/bpmn-js-env#46](https://github.com/jylups/bpmn-js-env/issues/46))
* `FEAT`: open new diagrams as executable Flowable processes (`createDiagram`, `createNewDiagramXML`), and add theme hooks: CSS custom properties for shape, label and watermark colors ([jylups/bpmn-js-env#45](https://github.com/jylups/bpmn-js-env/issues/45))
* `FEAT`: lint with Flowable rules (service task implementation, valid durations, called element) in the modeler, with bpmn-js-bpmnlint ([jylups/bpmn-js-env#44](https://github.com/jylups/bpmn-js-env/issues/44))
* `FEAT`: add the optional `TouchModule` for touch editing and its stylesheet, from bpmn-js-touch-interaction as adapted in `@jylups/cmmn-js` ([jylups/bpmn-js-env#43](https://github.com/jylups/bpmn-js-env/issues/43))
* `FEAT`: draw the typed service tasks with original icons on the canvas, in the palette and in the replace menu ([jylups/bpmn-js-env#42](https://github.com/jylups/bpmn-js-env/issues/42))
* `FEAT`: add palette and replace menu entries for the typed service tasks ([jylups/bpmn-js-env#41](https://github.com/jylups/bpmn-js-env/issues/41))
* `FEAT`: add the `Modeler`, `Viewer` and `NavigatedViewer` entry points with the Flowable descriptor, behaviors and properties panel, the `FlowableXMLModule`, typings, and a browser distro ([jylups/bpmn-js-env#40](https://github.com/jylups/bpmn-js-env/issues/40))
* `CHORE`: add the package scaffold: ESM package, lint and Vitest setup ([jylups/bpmn-js-env#3](https://github.com/jylups/bpmn-js-env/issues/3))
