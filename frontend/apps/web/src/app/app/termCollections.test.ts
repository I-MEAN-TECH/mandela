import assert from "node:assert/strict";
import { termMoneyBarWidths } from "./termCollections.js";

assert.deepEqual(termMoneyBarWidths("10000", "5000"), { billed: 100, collected: 50 });
assert.deepEqual(termMoneyBarWidths("10000", "10000"), { billed: 100, collected: 100 });
assert.deepEqual(termMoneyBarWidths("10000", "25000"), { billed: 40, collected: 100 });
assert.deepEqual(termMoneyBarWidths("0", "0"), { billed: 0, collected: 0 });
assert.deepEqual(termMoneyBarWidths("0", "500"), { billed: 0, collected: 100 });
assert.deepEqual(termMoneyBarWidths("1", "1000"), { billed: 2, collected: 100 });
assert.deepEqual(termMoneyBarWidths("900719925474099300000", "450359962737049650000"), { billed: 100, collected: 50 });
assert.deepEqual(termMoneyBarWidths("invalid", "500"), { billed: 0, collected: 100 });
assert.deepEqual(termMoneyBarWidths("-500", "500"), { billed: 0, collected: 100 });

console.log("Admin term chart checks passed.");
