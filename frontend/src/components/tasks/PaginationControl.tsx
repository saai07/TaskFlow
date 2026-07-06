'use client';

import React from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';

interface PaginationControlProps {
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
  onPageChange: (page: number) => void;
}

export default function PaginationControl({
  page,
  pageSize,
  total,
  totalPages,
  onPageChange
}: PaginationControlProps) {
  const startItem = total === 0 ? 0 : (page - 1) * pageSize + 1;
  const endItem = Math.min(page * pageSize, total);

  return (
    <div className="pagination">
      <div style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
        Showing <strong style={{ color: '#ffffff' }}>{startItem}</strong> to{' '}
        <strong style={{ color: '#ffffff' }}>{endItem}</strong> of{' '}
        <strong style={{ color: '#ffffff' }}>{total}</strong> tasks
      </div>

      <div style={{ display: 'flex', gap: '8px' }}>
        <button
          type="button"
          className="btn btn-secondary"
          style={{ padding: '8px 12px' }}
          onClick={() => onPageChange(page - 1)}
          disabled={page <= 1}
        >
          <ChevronLeft size={16} />
        </button>

        <div style={{
          display: 'flex',
          alignItems: 'center',
          padding: '0 12px',
          fontSize: '0.85rem',
          fontWeight: 600,
          color: '#ffffff',
        }}>
          Page {page} of {totalPages || 1}
        </div>

        <button
          type="button"
          className="btn btn-secondary"
          style={{ padding: '8px 12px' }}
          onClick={() => onPageChange(page + 1)}
          disabled={page >= totalPages}
        >
          <ChevronRight size={16} />
        </button>
      </div>
    </div>
  );
}
