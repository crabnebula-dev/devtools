import { JSX } from "@solidjs/web";
import { ToggleButton } from "@kobalte/core/toggle-button";

type FilterToggleProps = {
  children: JSX.Element;
  defaultPressed?: boolean;
  changeHandler?: () => void;
  stylesOverride?: string;
  "aria-label": string;
};

export function FilterToggle(props: FilterToggleProps) {
  return (
    <ToggleButton
      defaultPressed={props.defaultPressed}
      aria-label={props["aria-label"]}
      class={props.stylesOverride}
      onChange={props.changeHandler}
    >
      {(state) => (
        <span class={`${state.pressed() ? "text-teal-500" : ""}`}>
          {props.children}
        </span>
      )}
    </ToggleButton>
  );
}
