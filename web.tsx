// Kurowire on the page: the grid's view, its commands, the library, a grid recommended in a project, and the grids as
// folders in the sidebar.
import { defineFacet, Translations } from "@earendil-works/pi-roam/v1";
import { Project } from "@earendil-works/pi-roam/v1/coding";
import { command, LanIcon, MenuBookIcon, Recommended, thingPage } from "@earendil-works/pi-roam/v1/web";
import { CodingRailActions, CodingRailRows, CodingRailSections } from "@earendil-works/pi-roam/v1/web/coding";
import { COMMANDS } from "./commands.ts";
import { GridKind, GridView, LibraryKind, LibraryView } from "./contract.ts";
import { GRID_READ, GridScreen } from "./grid-view.tsx";
import { LIBRARY_READ, LibraryScreen } from "./library-view.tsx";
import { messages } from "./messages.ts";
import { RAIL_ACTIONS, RAIL_ROWS, RAIL_SECTIONS } from "./sidebar.tsx";

export default defineFacet((_host, self) => {
	thingPage(self, GridKind, {
		title: messages.message("gridTitle"),
		icon: LanIcon,
		views: [
			{
				id: GridView,
				title: messages.message("view"),
				area: "main",
				component: GridScreen,
				read: GRID_READ,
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
	for (const each of Object.values(COMMANDS)) {
		command(self, each);
	}
	self.contribute(Recommended, [{ place: Project, kinds: [GridKind] }]);
	self.contribute(CodingRailRows, RAIL_ROWS);
	self.contribute(CodingRailSections, RAIL_SECTIONS);
	self.contribute(CodingRailActions, RAIL_ACTIONS);
	self.contribute(Translations, messages.translations);
});
