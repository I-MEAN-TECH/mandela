import assert from "node:assert/strict";
import { attendanceClassHref } from "./attendanceNavigation.js";

assert.equal(attendanceClassHref(34), "/app/mark?classId=34");
assert.equal(attendanceClassHref("class 1"), "/app/mark?classId=class%201");
console.log("Attendance class navigation checks passed.");
