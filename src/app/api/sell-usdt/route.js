// This path is an alias for /api/withdraw, which is what the withdraw page posts to.
//
// Route segment config has to be a literal export that Next can read statically: importing
// `maxDuration` from the other route compiles fine but never reaches the deployment config,
// which left this path — the one actually used — on the platform's 10s default while
// /api/withdraw had 30s. Keep this in step with the budget in ../withdraw/route.js.
import { POST } from "../withdraw/route";

export const maxDuration = 30;

export { POST };
