// Where the synonym Worker lives. The deploy workflow fills in DEPLOYED_API;
// left empty, the site simply searches without it.
export const DEPLOYED_API = "";

export function synonymApi(hostname) {
  return hostname === "localhost" || hostname === "127.0.0.1" ? "http://127.0.0.1:8787" : DEPLOYED_API;
}
