import assert from "node:assert/strict";
import { BadRequestException, InternalServerErrorException, type ArgumentsHost } from "@nestjs/common";
import { StatusExceptionFilter } from "./status-exception.filter.js";

function capture(exception: unknown) {
  let status = 0;
  let body: unknown;
  const response = {
    status(value: number) { status = value; return this; },
    json(value: unknown) { body = value; return this; },
  };
  const host = {
    switchToHttp: () => ({ getResponse: () => response }),
  } as unknown as ArgumentsHost;
  new StatusExceptionFilter().catch(exception, host);
  return { status, body };
}

assert.deepEqual(capture(new Error("column secret_token does not exist")), {
  status: 500,
  body: { statusCode: 500, message: "Internal server error" },
});
assert.deepEqual(capture(Object.assign(new Error("query failed with private detail"), { status: 503 })), {
  status: 503,
  body: { statusCode: 503, message: "Internal server error" },
});
assert.deepEqual(capture(Object.assign(new Error("invalid email: body"), { status: 400 })), {
  status: 400,
  body: { statusCode: 400, message: "invalid email: body" },
});
assert.deepEqual(capture(new BadRequestException("Invalid request")), {
  status: 400,
  body: { statusCode: 400, message: "Invalid request" },
});
assert.deepEqual(capture(new InternalServerErrorException("database password leaked")), {
  status: 500,
  body: { statusCode: 500, message: "Internal server error" },
});
assert.deepEqual(capture(Object.assign(new Error("invalid status"), { status: 200 })), {
  status: 500,
  body: { statusCode: 500, message: "Internal server error" },
});

console.log("Status exception filter checks passed.");
