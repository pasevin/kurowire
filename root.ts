// What Pi hands the plugin's code on the server and in a session, by names of our own. They are taken from Pi's functions:
// its principal, named here, wouldn't fit Chord's under exactOptionalPropertyTypes.

import type { contribute } from "@earendil-works/pi-roam/v1";
import type { WorkerRuntime } from "@earendil-works/pi-roam/v1/worker";

/** Where the plugin's parts are served. */
export type PluginHost = Parameters<typeof contribute>[0];
/** With what everything is asked for and done: who asks, and for how long. */
export type Root = Parameters<Parameters<WorkerRuntime["host"]["root"]>[0]>[0];
