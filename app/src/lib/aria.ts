// ============================================================================
// WHAT A SCREEN READER IS TOLD IN A BROWSER. React Native says a control's state in `accessibilityState`, and
// React Native Web drops that prop: a ticked box read the same as an empty one. This is the same state in the
// browser's own words; `lectores.web.ts` puts it on every control.
//
// ⚠️ *SELECTED* HAS NO ONE WORD THERE: a button is pressed, a radio is checked, a tab is selected and the row
// of a menu is where she is. The wrong one for the role is read by nobody.
// ============================================================================

export interface Estado {
  readonly checked?: boolean | 'mixed';
  readonly selected?: boolean;
  readonly disabled?: boolean;
  readonly expanded?: boolean;
  readonly busy?: boolean;
}

const ELEGIDO: Readonly<Record<string, string>> = {
  tab: 'aria-selected',
  option: 'aria-selected',
  radio: 'aria-checked',
  menuitem: 'aria-current',
  link: 'aria-current',
};

export function ariaDe(role: unknown, estado: Estado): Readonly<Record<string, boolean | 'mixed'>> {
  const { checked, selected, disabled, expanded, busy } = estado;
  const dicho: Record<string, boolean | 'mixed'> = {};
  if (selected !== undefined) dicho[ELEGIDO[String(role)] ?? 'aria-pressed'] = selected;
  if (checked !== undefined) dicho['aria-checked'] = checked;
  if (disabled !== undefined) dicho['aria-disabled'] = disabled;
  if (expanded !== undefined) dicho['aria-expanded'] = expanded;
  if (busy !== undefined) dicho['aria-busy'] = busy;
  return dicho;
}
