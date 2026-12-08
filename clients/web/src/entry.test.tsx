import { render, screen } from "@solidjs/testing-library";
import { vi } from "vitest";
import Entry from "./entry";

const { captureException } = vi.hoisted(() => ({
  captureException: vi.fn(),
}));

vi.mock("@solidjs/router", () => ({
  createRouter: () =>
    (props: { children: (route: { children: never }) => unknown }) => (
      <>
        {props.children({
          get children(): never {
            throw new Error("route failed");
          },
        })}
      </>
    ),
  useNavigate: vi.fn(),
}));
vi.mock("@sentry/browser", () => ({ captureException }));
vi.mock("@crabnebula/file-icons", () => ({ setCDN: vi.fn() }));
vi.mock("./views/dashboard/layout.tsx", () => ({ default: () => null }));
vi.mock("./components/errors/error-root.tsx", () => ({
  ErrorRoot: (props: { error: unknown }) => <div>{String(props.error)}</div>,
}));

it("reports and displays the actual error from the boundary", async () => {
  const view = render(() => <Entry />);
  try {
    await vi.waitFor(() =>
      expect(screen.getByText("Error: route failed")).toBeTruthy(),
    );
    expect(captureException).toHaveBeenCalledWith(
      expect.objectContaining({ message: "route failed" }),
    );
  } finally {
    view.unmount();
  }
});
