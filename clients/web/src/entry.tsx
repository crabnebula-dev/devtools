import {
  createRouter,
  type RouteDefinition,
  type RouteSectionProps,
  useIsRouting,
  useNavigate,
} from "@solidjs/router";
import {
  lazy,
  Errored,
  Loading,
  Show,
  onSettled,
  type Element,
} from "solid-js";
import { setCDN } from "@crabnebula/file-icons";
import { ErrorRoot } from "./components/errors/error-root.tsx";
import { Loader } from "./components/loader.tsx";
import * as Sentry from "@sentry/browser";
import Layout from "./views/dashboard/layout.tsx";

const ROUTES = [
  {
    path: "/",
    component: lazy(() => import("./views/connect.tsx")),
  },
  {
    path: "/dash/:host/:port",
    component: (props: RouteSectionProps) => <Layout>{props.children}</Layout>,
    children: [
      {
        path: "/",
        component: () => {
          const navigate = useNavigate();
          onSettled(() => navigate("console", { replace: true }));
          return null;
        },
      },
      {
        path: "/console",
        component: lazy(() => import("./views/dashboard/console.tsx")),
      },
      {
        path: "/calls",
        component: lazy(() => import("./views/dashboard/calls.tsx")),
      },
      {
        path: "/tauri/:config?/:selected?",
        component: lazy(() => import("./views/dashboard/tauri.tsx")),
      },
      {
        path: "/sources/*source",
        component: lazy(() => import("./views/dashboard/sources.tsx")),
      },
    ],
  },
  {
    path: "*404",
    component: () => {
      throw new Error("404 - Not Found: The specified path was not found");
    },
  },
] satisfies RouteDefinition[];

const Router = createRouter({ routes: ROUTES });

function RouterRoot(props: { children: Element }) {
  const isRouting = useIsRouting();

  return (
    <>
      <Show when={isRouting()}>
        <div
          role="status"
          class="fixed top-4 right-4 z-50 rounded bg-navy-800 px-4 py-2"
        >
          Loading...
        </div>
      </Show>
      <Errored
        fallback={(error) => {
          Sentry.captureException(error());
          return <ErrorRoot error={error()} />;
        }}
      >
        {props.children}
      </Errored>
    </>
  );
}

export default function Entry() {
  setCDN("/icons");

  return (
    <Loading fallback={<Loader />}>
      <Router>
        {(routerProps) => <RouterRoot>{routerProps.children}</RouterRoot>}
      </Router>
    </Loading>
  );
}
