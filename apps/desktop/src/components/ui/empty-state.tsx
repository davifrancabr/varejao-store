import { Inbox } from 'lucide-react';

export function EmptyState({ title, description }: { title: string; description?: string }) {
  return (
    <div className="empty-state">
      <Inbox className="empty-icon" aria-hidden="true" />
      <p className="empty-title">{title}</p>
      {description ? <p>{description}</p> : null}
    </div>
  );
}
