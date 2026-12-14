export interface Env {
  DB: D1Database;
  ASSETS: Fetcher;
  ACCESS_BYPASS?: string;
  ACCESS_TEAM_DOMAIN?: string;
  ACCESS_AUD?: string;
  FAMILY_ID: string;
  INITIAL_FATHER_PIN?: string;
}

/** Hono generics shared by the app, middleware and routes. */
export interface AppEnv {
  Bindings: Env;
  Variables: {
    /** Current time in epoch ms. A function so tests can move the clock. */
    now: () => number;
    /** SHA-256 of the caller's father token; set by requireFather. */
    fatherTokenHash: string;
  };
}
