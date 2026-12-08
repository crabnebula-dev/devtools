import { decodeFileName, encodeFileName, getEntryBytes } from "../file-entries";

const length = 512;
const getChunk = (len: number) =>
  window.crypto.getRandomValues(new Uint8Array(len));
const buffer = [getChunk(length / 2), getChunk(length / 2)];

async function* fileResponse() {
  for (const buf of buffer) {
    yield { bytes: buf };
  }
}

class SourcesClient {
  getEntryBytes() {
    return {
      responses: fileResponse(),
    };
  }
}

describe("fileEntries", () => {
  it.each([
    "src/index.html",
    "src/my file #1.ts",
    "src/100% done.json",
    "src/literal%2Fname.js",
    "src/literal%DDD%25.txt",
    "src/日本語.txt",
  ])("round-trips the router-decoded path %s", (path) => {
    const routerParam = decodeURIComponent(encodeFileName(path));
    expect(decodeFileName(routerParam)).toBe(path);
  });

  it("should get file entries with file size", async () => {
    // @ts-expect-error this is a test...
    const entry = await getEntryBytes(new SourcesClient(), "", length);
    expect(entry?.length).toBe(length);
  });

  it("should get file entries without file size", async () => {
    // @ts-expect-error this is a test...
    const entry = await getEntryBytes(new SourcesClient(), "");
    expect(entry?.length).toBe(length);
  });
});
