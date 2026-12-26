// Kurowire on the server: its store, its engine, the library, the lock on global notes and the grid. Each method of the
// grid first settles who asks: a person with Edit, or an agent on the grid, which may do what a person does only while it
// is an operator.

import { defineFacet } from "@earendil-works/pi-roam/v1";
import { serveEngine } from "./engine.ts";
import { serveFormer } from "./former.ts";
import { serveGrid } from "./server/grid.ts";
import { serveLibrary } from "./server/library.ts";
import { serveLock } from "./server/lock.ts";
import { serveStore } from "./store.ts";

export default defineFacet((host) => {
	serveStore(host);
	serveEngine(host);
	serveFormer(host);
	serveLock(host);
	serveLibrary(host);
	serveGrid(host);
});
