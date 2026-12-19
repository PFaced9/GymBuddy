import { afterEach, describe, expect, it, vi } from "vitest";
import { newId } from "./id";

const V4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
afterEach(() => vi.unstubAllGlobals());

describe("newId", () => {
  it("returns a v4 uuid", () => {
    expect(newId()).toMatch(V4);
  });

  // Phones open the app over plain http://<lan-ip>, an insecure context where crypto.randomUUID does not exist.
  it("still works without crypto.randomUUID (insecure origin)", () => {
    vi.stubGlobal("crypto", { getRandomValues: globalThis.crypto.getRandomValues.bind(globalThis.crypto) });
    const ids = Array.from({ length: 2000 }, () => newId());
    for (const id of ids) expect(id).toMatch(V4);
    expect(new Set(ids).size).toBe(ids.length);
  });
});
