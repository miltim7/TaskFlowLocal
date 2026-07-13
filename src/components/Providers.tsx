'use client';

import type { ReactNode } from 'react';
import { ThemeProvider } from './ThemeProvider';
import { ToastProvider } from './ToastProvider';
import { TaskProvider } from './TaskProvider';
import { ConfirmProvider } from './ConfirmProvider';

export function Providers({ children }: { children: ReactNode }) {
  return (
    <ThemeProvider>
      <ToastProvider>
        <ConfirmProvider>
          <TaskProvider>{children}</TaskProvider>
        </ConfirmProvider>
      </ToastProvider>
    </ThemeProvider>
  );
}
