import type { ReactNode } from 'react';
import { IconInbox } from './icons';

interface EmptyStateProps {
  title: string;
  text?: string;
  icon?: ReactNode;
  full?: boolean;
  action?: ReactNode;
}

export function EmptyState({ title, text, icon, full, action }: EmptyStateProps) {
  return (
    <div className={`empty${full ? ' empty--full' : ''}`}>
      <div className="empty__icon">{icon ?? <IconInbox size={40} />}</div>
      <div className="empty__title">{title}</div>
      {text && <div className="empty__text">{text}</div>}
      {action}
    </div>
  );
}
