import { render, screen } from "@solidjs/testing-library";
import { createStore, Errored } from "solid-js";
import { vi } from "vitest";
import { ConfigurationView } from "./configuration-view";

const mocks = vi.hoisted(() => ({
  params: vi.fn(),
  monitor: vi.fn(),
  configuration: vi.fn(),
  config: vi.fn(),
  schemaMap: vi.fn(() => new Map()),
}));

vi.mock("@solidjs/router", () => ({ useParams: mocks.params }));
vi.mock("~/context/monitor-provider", async () => {
  const { getOwner } = await import("solid-js");
  return {
    useMonitor: () => {
      if (!getOwner()) throw new Error("Context accessed without an owner");
      return mocks.monitor();
    },
  };
});
vi.mock("./configuration-context", () => ({
  useConfiguration: mocks.configuration,
}));
vi.mock("~/lib/tauri/config/retrieve-configurations", () => ({
  retrieveConfigurationByKey: mocks.config,
}));
vi.mock("~/lib/tauri/build-schema-map", () => ({
  buildSchemaMap: mocks.schemaMap,
}));
vi.mock("./configuration-value", () => ({
  ConfigurationValue: (props: { value: string }) => <div>{props.value}</div>,
}));
vi.mock("./configuration-errors", () => ({
  ConfigurationErrors: () => null,
}));
vi.mock("./dialogs/missing-configuration-parameter-dialog", () => ({
  MissingConfigurationParameterDialog: () => null,
}));
vi.mock("./dialogs/missing-configuration-dialog", () => ({
  MissingConfigurationDialog: () => null,
}));

describe("ConfigurationView", () => {
  it("renders selections and updates descriptions when the selection or schema changes", async () => {
    const [params, setParams] = createStore({
      config: "loaded",
      selected: "productName",
    });
    const [monitorData, setMonitorData] = createStore({
      schema: { title: "first" },
    });
    const [config, setConfig] = createStore({
      key: "loaded",
      data: {
        productName: "Example App",
        version: "1.0.0",
        app: { theme: "light" },
      },
    });
    const setDescriptions = vi.fn();
    mocks.params.mockReturnValue(params);
    mocks.monitor.mockReturnValue({ monitorData });
    mocks.config.mockReturnValue(config);
    mocks.configuration.mockReturnValue({
      descriptions: { setDescriptions },
    });
    mocks.schemaMap.mockClear();

    const view = render(() => (
      <Errored fallback={(error) => <div>{String(error())}</div>}>
        <ConfigurationView />
      </Errored>
    ));
    try {
      await vi.waitFor(() =>
        expect(screen.getByText("Example App")).toBeTruthy(),
      );
      await vi.waitFor(() => expect(setDescriptions).toHaveBeenCalled());
      expect(mocks.schemaMap).toHaveBeenLastCalledWith(
        { title: "first" },
        { productName: "Example App" },
      );

      setParams((draft) => {
        draft.selected = "version";
      });
      await vi.waitFor(() => expect(screen.getByText("1.0.0")).toBeTruthy());
      await vi.waitFor(() =>
        expect(mocks.schemaMap).toHaveBeenLastCalledWith(
          { title: "first" },
          { version: "1.0.0" },
        ),
      );

      setMonitorData((draft) => {
        draft.schema = { title: "second" };
      });
      await vi.waitFor(() =>
        expect(mocks.schemaMap).toHaveBeenLastCalledWith(
          { title: "second" },
          { version: "1.0.0" },
        ),
      );

      setParams((draft) => {
        draft.selected = "app";
      });
      await vi.waitFor(() => expect(screen.getByText("light")).toBeTruthy());
      setConfig((draft) => {
        draft.data.app.theme = "dark";
      });
      await vi.waitFor(() => expect(screen.getByText("dark")).toBeTruthy());
      await vi.waitFor(() =>
        expect(mocks.schemaMap).toHaveBeenLastCalledWith(
          { title: "second" },
          { app: { theme: "dark" } },
        ),
      );
    } finally {
      view.unmount();
    }
  });
});
