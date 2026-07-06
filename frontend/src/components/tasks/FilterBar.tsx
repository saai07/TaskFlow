'use client';

import React from 'react';
import { useProjectMembers } from '../../hooks/useMembers';
import { Search, ArrowUpDown } from 'lucide-react';
import { BacklogFilters } from '../../hooks/useTasks';

interface FilterBarProps {
  projectId: string;
  filters: BacklogFilters;
  onChange: (filters: BacklogFilters) => void;
}

export default function FilterBar({ projectId, filters, onChange }: FilterBarProps) {
  const { data: members = [] } = useProjectMembers(projectId);

  const handleSearchChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    onChange({ ...filters, search: e.target.value || undefined, page: 1 });
  };

  const handleStatusChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    onChange({ ...filters, status: e.target.value || undefined, page: 1 });
  };

  const handlePriorityChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    onChange({ ...filters, priority: e.target.value || undefined, page: 1 });
  };

  const handleAssigneeChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    onChange({ ...filters, assigneeId: e.target.value || undefined, page: 1 });
  };

  const handleSortByChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    onChange({ ...filters, sortBy: e.target.value || undefined });
  };

  const toggleSortDir = () => {
    const nextDir = filters.sortDir === 'asc' ? 'desc' : 'asc';
    onChange({ ...filters, sortDir: nextDir });
  };

  return (
    <div className="filter-bar">
      {/* Search Input */}
      <div style={{ position: 'relative', flexGrow: 1, minWidth: '240px' }}>
        <input
          type="text"
          className="form-input"
          placeholder="Search task title..."
          style={{ paddingLeft: '40px' }}
          value={filters.search || ''}
          onChange={handleSearchChange}
        />
        <Search size={16} style={{
          position: 'absolute',
          left: '14px',
          top: '50%',
          transform: 'translateY(-50%)',
          color: 'var(--text-muted)',
        }} />
      </div>

      {/* Status Filter */}
      <select
        className="filter-select"
        value={filters.status || ''}
        onChange={handleStatusChange}
      >
        <option value="">All Statuses</option>
        <option value="TODO">To Do</option>
        <option value="IN_PROGRESS">In Progress</option>
        <option value="DONE">Done</option>
      </select>

      {/* Priority Filter */}
      <select
        className="filter-select"
        value={filters.priority || ''}
        onChange={handlePriorityChange}
      >
        <option value="">All Priorities</option>
        <option value="LOW">Low</option>
        <option value="MEDIUM">Medium</option>
        <option value="HIGH">High</option>
      </select>

      {/* Assignee Filter */}
      <select
        className="filter-select"
        value={filters.assigneeId || ''}
        onChange={handleAssigneeChange}
      >
        <option value="">All Assignees</option>
        {members.map((m) => (
          <option key={m.userId} value={m.userId}>
            {m.user.name}
          </option>
        ))}
      </select>

      {/* Sort By Field */}
      <select
        className="filter-select"
        value={filters.sortBy || 'createdAt'}
        onChange={handleSortByChange}
      >
        <option value="createdAt">Date Created</option>
        <option value="dueDate">Due Date</option>
        <option value="priority">Priority</option>
      </select>

      {/* Sort Direction Toggle */}
      <button
        type="button"
        className="btn btn-secondary"
        onClick={toggleSortDir}
        style={{ padding: '10px 14px' }}
        title={`Sort Order: ${filters.sortDir === 'asc' ? 'Ascending' : 'Descending'}`}
      >
        <ArrowUpDown size={16} />
        <span style={{ fontSize: '0.8rem', textTransform: 'uppercase', fontWeight: 600 }}>
          {filters.sortDir || 'desc'}
        </span>
      </button>
    </div>
  );
}
