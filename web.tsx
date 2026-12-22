// Relay on the page: the canvas's view, its commands, the library, and a canvas recommended in a project.
import { defineFacet, Translations } from "@earendil-works/pi-roam/v1";
import { Project } from "@earendil-works/pi-roam/v1/coding";
import { command, LanIcon, MenuBookIcon, Recommended, thingPage } from "@earendil-works/pi-roam/v1/web";
import { CANVAS_READ, CanvasScreen } from "./canvas-view.tsx";
import { COMMANDS } from "./commands.ts";
import { CanvasKind, CanvasView, LibraryKind, LibraryView } from "./contract.ts";
import { LIBRARY_READ, LibraryScreen } from "./library-view.tsx";
import { messages } from "./messages.ts";

export default defineFacet((_host, self) => {
	thingPage(self, CanvasKind, {
		title: messages.message("canvasTitle"),
		icon: LanIcon,
		views: [
			{
				id: CanvasView,
				title: messages.message("view"),
				area: "main",
				component: CanvasScreen,
				read: CANVAS_READ,
				// Drawn again it would load every conversation anew.
				keepMounted: true,
			},
		],
	});
	thingPage(self, LibraryKind, {
		title: messages.message("libraryTitle"),
		icon: MenuBookIcon,
		views: [
			{
				id: LibraryView,
				title: messages.message("libraryTitle"),
				area: "main",
				component: LibraryScreen,
				read: LIBRARY_READ,
			},
		],
	});
	for (const each of Object.values(COMMANDS)) command(self, each);
	self.contribute(Recommended, [{ place: Project, kinds: [CanvasKind] }]);
	self.contribute(Translations, messages.translations);
});
