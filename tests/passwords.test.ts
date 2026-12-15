import assert from "node:assert/strict";
import test from "node:test";
import { hashPassword, verifyPassword } from "../lib/passwords";

test("password hashes are salted and verifiable", () => {
  const first = hashPassword("Manager123!");
  const second = hashPassword("Manager123!");
  assert.notEqual(first, second);
  assert.equal(verifyPassword("Manager123!", first), true);
  assert.equal(verifyPassword("wrong-password", first), false);
  assert.equal(verifyPassword("Manager123!", "malformed"), false);
});
