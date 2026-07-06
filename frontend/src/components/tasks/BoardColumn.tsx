import React from 'react';

interface BoardColumnProps {
  title: string;
  badgeClass: string;
  count: number;
  children: React.ReactNode;
}

export default function BoardColumn({
  title,
  badgeClass,
  count,
  children,
}: BoardColumnProps) {
  return (
    <div className="board-column">
      <div className="column-header">
        <div className="column-title-group">
          <span className={`badge ${badgeClass}`}>{title}</span>
          <span className="column-count">{count}</span>
        </div>
      </div>
      <div className="task-list">{children}</div>
    </div>
  );
}
