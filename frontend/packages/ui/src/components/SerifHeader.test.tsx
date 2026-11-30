import assert from "node:assert/strict";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { SerifHeader } from "./SerifHeader";

(globalThis as typeof globalThis & { React: typeof React }).React = React;

const markup = renderToStaticMarkup(<SerifHeader title="Today at school" />);

assert.match(markup, /<h2(?:\s|>)/, "screen content heading uses the second heading level under the app shell");
assert.doesNotMatch(markup, /<h1(?:\s|>)/, "screen content does not introduce a duplicate page-level heading");
console.log("SerifHeader heading hierarchy passed.");
