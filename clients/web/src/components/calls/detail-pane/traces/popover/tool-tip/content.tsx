import type { Element } from "solid-js";
import { Popover } from "@kobalte/core/popover";

export function Content(props: { children: Element }) {
  return (
    <>
      <Popover.Arrow />
      <table>{props.children}</table>
    </>
  );
}
