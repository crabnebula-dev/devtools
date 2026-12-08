import { render, screen } from "@solidjs/testing-library";
import { createSignal, Loading } from "solid-js";
import { vi } from "vitest";
import { ImageView } from "./image-view";

const mocks = vi.hoisted(() => ({
  getEntryBytes: vi.fn(),
}));

vi.mock("~/context/connection-provider", () => ({
  useConnection: () => ({ connectionStore: { client: { sources: {} } } }),
}));
vi.mock("~/lib/sources/file-entries.ts", () => ({
  getEntryBytes: mocks.getEntryBytes,
}));

it("loads decoded paths and revokes image URLs when the source changes", async () => {
  const createObjectURL = vi
    .fn()
    .mockReturnValueOnce("blob:first")
    .mockReturnValueOnce("blob:second");
  const revokeObjectURL = vi.fn();
  vi.stubGlobal(
    "URL",
    class extends URL {
      static createObjectURL = createObjectURL;
      static revokeObjectURL = revokeObjectURL;
    },
  );
  mocks.getEntryBytes
    .mockResolvedValueOnce(new Uint8Array([1, 2, 3]))
    .mockResolvedValueOnce(new Uint8Array([4, 5, 6]));
  const [path, setPath] = createSignal("images/100% done.png");
  const view = render(() => (
    <Loading>
      <ImageView path={path()} size={3} type="image/png" />
    </Loading>
  ));

  try {
    await vi.waitFor(() =>
      expect(
        screen.getByAltText("image for images/100% done.png"),
      ).toBeTruthy(),
    );
    expect(mocks.getEntryBytes).toHaveBeenCalledWith(
      expect.anything(),
      "images/100% done.png",
      3,
    );
    expect(createObjectURL.mock.calls[0][0].type).toBe("image/png");

    setPath("images/literal%2Fname.png");
    await vi.waitFor(() =>
      expect(
        screen.getByAltText("image for images/literal%2Fname.png"),
      ).toBeTruthy(),
    );
    await vi.waitFor(() => expect(createObjectURL).toHaveBeenCalledTimes(2));
    expect(mocks.getEntryBytes).toHaveBeenLastCalledWith(
      expect.anything(),
      "images/literal%2Fname.png",
      3,
    );
    expect(revokeObjectURL).toHaveBeenCalledWith("blob:first");
  } finally {
    view.unmount();
    vi.unstubAllGlobals();
  }
  expect(revokeObjectURL).toHaveBeenCalledWith("blob:second");
});
