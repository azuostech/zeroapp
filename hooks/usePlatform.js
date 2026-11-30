'use client';

import { useContext } from 'react';
import { PlatformContext } from '@/components/platform/PlatformProvider';

export function usePlatform() {
  return useContext(PlatformContext);
}
