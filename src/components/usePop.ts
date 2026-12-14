import { useState } from 'react';

/** Returns a counter that changes whenever `value` changes after the first render; use it as a `key` to replay a pop animation. */
export function usePopKey(value: number): number {
  const [state, setState] = useState({ value, key: 0 });
  if (state.value !== value) setState({ value, key: state.key + 1 });
  return state.value !== value ? state.key + 1 : state.key;
}
