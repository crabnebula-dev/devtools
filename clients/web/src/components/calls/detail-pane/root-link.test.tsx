import { render, screen } from "@solidjs/testing-library";
import { createSignal } from "solid-js";
import { vi } from "vitest";
import { formatSpan } from "~/lib/span/format-span";
import { RootLink } from "./root-link";

const mocks = vi.hoisted(() => ({ useLocation: vi.fn() }));
vi.mock("@solidjs/router", () => ({ useLocation: mocks.useLocation }));

it("updates the parent link when the route changes", async () => {
  const [pathname, setPathname] = createSignal("/dash/first/3033/calls");
  mocks.useLocation.mockReturnValue({
    get pathname() {
      return pathname();
    },
  });
  const rootSpan = formatSpan(
    { id: 7n, metadataId: 0n, fields: [] },
    new Map(),
  );
  rootSpan.name = "parent";
  const view = render(() => <RootLink rootSpan={rootSpan} />);
  try {
    const link = screen.getByRole("link", { name: /parent/ });
    expect(link.getAttribute("href")).toBe("/dash/first/3033/calls?span=7");
    setPathname("/dash/second/3034/calls");
    await vi.waitFor(() =>
      expect(link.getAttribute("href")).toBe("/dash/second/3034/calls?span=7"),
    );
  } finally {
    view.unmount();
  }
});
