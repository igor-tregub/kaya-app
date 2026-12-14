export interface Env {
  DB: D1Database;
  ASSETS: Fetcher;
  ACCESS_BYPASS?: string;
  ACCESS_TEAM_DOMAIN?: string;
  ACCESS_AUD?: string;
  FAMILY_ID: string;
  INITIAL_FATHER_PIN?: string;
}
