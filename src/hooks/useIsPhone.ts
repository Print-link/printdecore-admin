import { useSyncExternalStore } from 'react';

const query = window.matchMedia('(width < 48rem)');

/** True below the size where tables turn into cards, for things CSS can't change, such as charts */
export const useIsPhone = () =>
  useSyncExternalStore(
    (changed) => {
      query.addEventListener('change', changed);
      return () => query.removeEventListener('change', changed);
    },
    () => query.matches,
  );
