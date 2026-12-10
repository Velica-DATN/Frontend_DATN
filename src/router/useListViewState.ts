import { createContext, useContext, useReducer, useState, type Dispatch, type SetStateAction } from 'react';
import { useLocation } from 'react-router-dom';

export const ListViewStateContext = createContext<Map<string, unknown> | null>(null);

export function useListViewState<T>(name: string, initialValue: T): [T, Dispatch<SetStateAction<T>>] {
  const { pathname } = useLocation();
  const shared = useContext(ListViewStateContext);
  const [local] = useState(() => new Map<string, unknown>());
  const [, refresh] = useReducer((version: number) => version + 1, 0);
  const state = shared ?? local;
  const key = `${pathname}:${name}`;
  const read = () => state.has(key) ? state.get(key) as T : initialValue;

  return [read(), (update) => {
    const previous = read();
    const next = typeof update === 'function' ? (update as (value: T) => T)(previous) : update;
    if (Object.is(previous, next)) return;
    state.set(key, next);
    refresh();
  }];
}
