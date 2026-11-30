import assert from "node:assert/strict";
import { showDemoSignInHints } from "./loginEnvironment.js";

assert.equal(showDemoSignInHints("development"), true);
assert.equal(showDemoSignInHints("production"), false);
console.log("Login environment checks passed.");
