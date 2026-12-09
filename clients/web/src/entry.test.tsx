import { render, screen } from "@solidjs/testing-library";
import { createMemo, createSignal } from "solid-js";
import { vi } from "vitest";
import Entry from "./entry";

const { captureException, routeLoading } = vi.hoisted(() => ({
  captureException: vi.fn(),
  routeLoading: {
    promise: undefined as Promise<string> | undefined,
    pending: (): boolean => false,
    fail: true,
  },
}));

vi.mock("@solidjs/router", () => ({
  createRouter:
    () => (props: { children: (route: { children: string }) => unknown }) => {
      const promise = routeLoading.promise;
      const content = createMemo(() => promise);
      return (
        <>
          {promise ? (
            <div>{content()}</div>
          ) : (
            props.children({
              get children(): string {
                if (routeLoading.fail) throw new Error("route failed");
                return "Route content";
              },
            })
          )}
        </>
      );
    },
  useNavigate: vi.fn(),
  useIsRouting: () => routeLoading.pending,
}));
vi.mock("@sentry/browser", () => ({ captureException }));
vi.mock("@crabnebula/file-icons", () => ({ setCDN: vi.fn() }));
vi.mock("./views/dashboard/layout.tsx", () => ({ default: () => null }));
vi.mock("./components/loader.tsx", () => ({
  Loader: () => <div>Loading route</div>,
}));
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

it("shows navigation progress without hiding the current route", async () => {
  const [pending, setPending] = createSignal(false);
  routeLoading.pending = pending;
  routeLoading.fail = false;
  const view = render(() => <Entry />);
  try {
    await vi.waitFor(() =>
      expect(screen.getByText("Route content")).toBeTruthy(),
    );
    expect(screen.queryByRole("status")).toBeNull();
    setPending(true);
    await vi.waitFor(() =>
      expect(screen.getByRole("status").textContent).toBe("Loading..."),
    );
    expect(screen.getByText("Route content")).toBeTruthy();
    setPending(false);
    await vi.waitFor(() => expect(screen.queryByRole("status")).toBeNull());
  } finally {
    view.unmount();
    routeLoading.pending = () => false;
    routeLoading.fail = true;
  }
});

it("shows a loading fallback while the initial route is pending", async () => {
  let resolveRoute!: (value: string) => void;
  routeLoading.promise = new Promise((resolve) => {
    resolveRoute = resolve;
  });
  const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
  const view = render(() => <Entry />);
  try {
    await vi.waitFor(() =>
      expect(screen.getByText("Loading route")).toBeTruthy(),
    );
    resolveRoute("Route loaded");
    await vi.waitFor(() =>
      expect(screen.getByText("Route loaded")).toBeTruthy(),
    );
    expect(screen.queryByText("Loading route")).toBeNull();
    expect(
      warn.mock.calls.some((args) =>
        String(args[0]).includes("ASYNC_OUTSIDE_LOADING_BOUNDARY"),
      ),
    ).toBe(false);
  } finally {
    view.unmount();
    warn.mockRestore();
    routeLoading.promise = undefined;
  }
});
