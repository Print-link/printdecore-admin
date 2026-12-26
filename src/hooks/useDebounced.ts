import { useEffect, useState } from 'react';

/** The value once it has stopped changing, so a search asks the server once and not on every key */
export const useDebounced = <T,>(value: T, ms = 300): T => {
  const [settled, setSettled] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setSettled(value), ms);
    return () => clearTimeout(t);
  }, [value, ms]);
  return settled;
};
