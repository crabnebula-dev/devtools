import { render, screen } from "@solidjs/testing-library";
import { vi } from "vitest";
import { Message } from "./message";

vi.mock("~/context/connection-provider", () => ({
  useConnection: () => ({
    connectionStore: { host: "localhost", port: "3033" },
  }),
}));

it("renders a log message and removes its resize listener on unmount", async () => {
  const addListener = vi.spyOn(window, "addEventListener");
  const removeListener = vi.spyOn(window, "removeEventListener");
  const view = render(() => (
    <Message
      processedEvent={{
        timeDate: new Date(),
        message: "Flaky request failed",
        levelStyle: "",
        target: undefined,
        metadata: undefined,
        fields: [],
        parent: undefined,
      }}
      showLinks={false}
    />
  ));

  try {
    await vi.waitFor(() =>
      expect(screen.getByText("Flaky request failed")).toBeTruthy(),
    );
    await vi.waitFor(() =>
      expect(addListener.mock.calls.some(([event]) => event === "resize")).toBe(
        true,
      ),
    );
    const listener = addListener.mock.calls.find(
      ([event]) => event === "resize",
    )?.[1];
    view.unmount();
    expect(removeListener).toHaveBeenCalledWith("resize", listener);
  } finally {
    view.unmount();
    addListener.mockRestore();
    removeListener.mockRestore();
  }
});
