import { render, screen, within } from "@solidjs/testing-library";
import { createSignal } from "solid-js";
import { vi } from "vitest";
import { formatSpan } from "~/lib/span/format-span";
import { Args } from "./args";

function call(id: bigint, value: string) {
  const span = formatSpan(
    {
      id,
      metadataId: 0n,
      fields: [
        {
          name: "field",
          metadataId: 0n,
          value: { oneofKind: "strVal", strVal: value },
        },
      ],
    },
    new Map(),
  );
  span.kind = "ipc";
  span.ipcData = {
    cmd: "test",
    response: null,
    tauriInputs: { shared: { value }, cmd: "hidden" },
    inputs: { shared: value, callback: "hidden" },
  };
  return span;
}

it("updates values while keeping argument rows for the same keys", async () => {
  const [selected, setSelected] = createSignal(call(1n, "first"));
  const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
  const view = render(() => <Args call={selected()} />);

  try {
    await vi.waitFor(() => expect(screen.getAllByRole("row")).toHaveLength(3));
    const rows = screen.getAllByRole("row");
    expect(within(rows[0]).getByText('{"value":"first"}')).toBeTruthy();
    expect(within(rows[1]).getByText("first")).toBeTruthy();
    expect(within(rows[2]).getByText("first")).toBeTruthy();
    expect(screen.queryByText("hidden")).toBeNull();

    setSelected(call(2n, "second"));
    await vi.waitFor(() =>
      expect(screen.getAllByText("second")).toHaveLength(2),
    );
    const updatedRows = screen.getAllByRole("row");
    updatedRows.forEach((row, index) => expect(row).toBe(rows[index]));
    expect(within(updatedRows[0]).getByText('{"value":"second"}')).toBeTruthy();
    expect(
      warn.mock.calls.some((args) =>
        String(args[0]).includes("UNSTABLE_LIST_IDENTITY"),
      ),
    ).toBe(false);
  } finally {
    view.unmount();
    warn.mockRestore();
  }
});
