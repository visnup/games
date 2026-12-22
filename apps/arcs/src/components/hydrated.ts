import { useSyncExternalStore } from "react";

const never = () => () => {};

/** Whether the page has hydrated: false on the server and in the hydrating render, then true. */
export const useHydrated = () =>
  useSyncExternalStore(
    never,
    () => true,
    () => false,
  );
