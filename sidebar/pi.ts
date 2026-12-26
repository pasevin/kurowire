// What Pi's sidebar knows, read through the model it hands its sections: its hooks are in there.
// biome-ignore-all lint/nursery/useReactCompiler: Pi's model has the same hooks for as long as the sidebar is there.

import type { WorkspaceId } from "@earendil-works/pi-roam/v1";
import type { RailModel, RailRow } from "@earendil-works/pi-roam/v1/web/coding";

/** Whether a place's row is open there. */
export const useOpening = (model: RailModel, workspace: WorkspaceId) => model.state.useOpening(workspace);

/** Whether `row` is what the page shows. */
export const useOnPage = (model: RailModel, row: RailRow) => model.state.useSelected(row);

/** What is listed at `path`: sessions and folders. */
export const useLevel = (model: RailModel, workspace: WorkspaceId, path: RailRow["path"]) =>
	model.source.useLevel(workspace, path);

/** The things of a place. */
export const usePlaceThings = (model: RailModel, workspace: WorkspaceId, path: RailRow["path"]) =>
	model.things(workspace, path, model.source.useThings(workspace), model.source.useGrouping());

/** The things of a session. */
export const useSessionThings = (model: RailModel, workspace: WorkspaceId, path: RailRow["path"]) =>
	model.sessionThings(workspace, path, model.source.useThings(workspace), model.source.useGrouping());
