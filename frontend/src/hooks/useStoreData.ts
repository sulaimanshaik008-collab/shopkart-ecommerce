import { useContext } from 'react';
import { StoreDataContext, StoreDataContextValue } from '../contexts/StoreDataContext';

export function useStoreData(): StoreDataContextValue {
  const ctx = useContext(StoreDataContext);
  if (!ctx) {
    throw new Error('useStoreData must be used within a StoreDataProvider');
  }
  return ctx;
}
