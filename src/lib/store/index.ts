import "server-only";
import { storeMode } from "../env";
import { githubStore } from "./github";
import { localStore } from "./local";

export const store = storeMode === "github" ? githubStore : localStore;
export * from "./types";
