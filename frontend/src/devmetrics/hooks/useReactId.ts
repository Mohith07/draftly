import React from 'react';

export const useReactId = (prefix = 'id') => {
  if (typeof (React as any).useId === 'function') {
    return (React as any).useId();
  }

  return React.useMemo(
    () => `${prefix}-${Math.random().toString(36).slice(2, 9)}`,
    [prefix]
  );
};
