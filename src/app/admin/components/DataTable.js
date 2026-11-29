'use client';
import styles from '../admin.module.css';
import { EmptyState } from './States';
import Icon from './Icon';

// Generic admin table.
//   columns: [{ key, label, render(row), sortKey?, align?, width? }]
//   sort: '-createdAt' style string; onSortChange(nextSort)
//   selectable rows: selected (Set of keys), onSelectionChange(Set), isSelectable(row)
//   focusKey: row highlighted by the keyboard (queue shortcuts)
// On phones each row becomes a stacked card, labelled from the column labels.
export default function DataTable({
  columns, rows, rowKey = (r) => r._id, loading, error,
  emptyIcon = 'inbox', emptyTitle = 'Nothing here yet', emptyDesc,
  onRowClick, activeKey, focusKey,
  sort, onSortChange,
  selected, onSelectionChange, isSelectable = () => true,
}) {
  const selectable = Boolean(onSelectionChange);
  const selectableRows = selectable ? (rows || []).filter(isSelectable) : [];
  const allSelected = selectableRows.length > 0 && selectableRows.every((r) => selected?.has(rowKey(r)));

  const toggleAll = () => {
    const next = new Set(selected);
    if (allSelected) selectableRows.forEach((r) => next.delete(rowKey(r)));
    else selectableRows.forEach((r) => next.add(rowKey(r)));
    onSelectionChange(next);
  };
  const toggleOne = (row) => {
    const next = new Set(selected);
    const key = rowKey(row);
    if (next.has(key)) next.delete(key); else next.add(key);
    onSelectionChange(next);
  };

  const sortIcon = (col) => {
    if (!col.sortKey || !sort) return null;
    const active = sort.replace(/^-/, '') === col.sortKey;
    const icon = !active ? 'sort' : sort.startsWith('-') ? 'sort-down' : 'sort-up';
    return <Icon name={icon} style={{ marginLeft: 6, opacity: active ? 1 : 0.35 }} />;
  };
  const onHeaderClick = (col) => {
    if (!col.sortKey || !onSortChange) return;
    const active = sort?.replace(/^-/, '') === col.sortKey;
    onSortChange(active && sort.startsWith('-') ? col.sortKey : `-${col.sortKey}`);
  };

  const colSpan = columns.length + (selectable ? 1 : 0);

  return (
    <div className={styles.sectionCard} style={{ marginBottom: 0 }}>
      <div className={styles.tableContainer}>
        <table className={`${styles.table} ${styles.stackTable}`}>
          <thead>
            <tr>
              {selectable && (
                <th style={{ width: 44 }}>
                  <input
                    type="checkbox"
                    className={styles.checkbox}
                    checked={allSelected}
                    disabled={!selectableRows.length}
                    onChange={toggleAll}
                    aria-label="Select all"
                  />
                </th>
              )}
              {columns.map((col) => (
                <th
                  key={col.key}
                  style={{ width: col.width, textAlign: col.align || 'left' }}
                  aria-sort={col.sortKey && sort?.replace(/^-/, '') === col.sortKey ? (sort.startsWith('-') ? 'descending' : 'ascending') : undefined}
                >
                  {/* A real button, so sorting works from the keyboard too */}
                  {col.sortKey && onSortChange ? (
                    <button type="button" className={styles.sortBtn} onClick={() => onHeaderClick(col)}>
                      {col.label}{sortIcon(col)}
                    </button>
                  ) : (
                    <>{col.label}{sortIcon(col)}</>
                  )}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {loading && !rows?.length ? (
              Array.from({ length: 5 }).map((_, i) => (
                <tr key={`skeleton-${i}`}>
                  <td colSpan={colSpan}><div className={styles.skeleton} /></td>
                </tr>
              ))
            ) : error ? (
              <tr>
                <td colSpan={colSpan}><EmptyState icon="exclamation-triangle" title="Couldn't load this list" desc={error} /></td>
              </tr>
            ) : !rows?.length ? (
              <tr>
                <td colSpan={colSpan}><EmptyState icon={emptyIcon} title={emptyTitle} desc={emptyDesc} /></td>
              </tr>
            ) : (
              rows.map((row) => {
                const key = rowKey(row);
                const isSelected = selected?.has(key);
                return (
                  <tr
                    key={key}
                    onClick={onRowClick ? () => onRowClick(row) : undefined}
                    className={[
                      onRowClick ? styles.rowClickable : '',
                      isSelected ? styles.rowSelected : '',
                      activeKey === key ? styles.rowActive : '',
                      focusKey === key ? styles.rowFocus : '',
                    ].join(' ')}
                    data-row-focus={focusKey === key ? '' : undefined}
                    style={{ opacity: loading ? 0.6 : 1 }}
                  >
                    {selectable && (
                      <td data-label="" onClick={(e) => e.stopPropagation()}>
                        {isSelectable(row) && (
                          <input
                            type="checkbox"
                            className={styles.checkbox}
                            checked={Boolean(isSelected)}
                            onChange={() => toggleOne(row)}
                            aria-label="Select row"
                          />
                        )}
                      </td>
                    )}
                    {columns.map((col) => (
                      <td key={col.key} data-label={col.label} style={{ textAlign: col.align || 'left' }}>
                        {col.render ? col.render(row) : row[col.key]}
                      </td>
                    ))}
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function Pagination({ page, pageSize, total, onPageChange }) {
  const pages = Math.max(1, Math.ceil((total || 0) / pageSize));
  const current = Math.min(Number(page) || 1, pages);
  const from = total ? (current - 1) * pageSize + 1 : 0;
  const to = Math.min(current * pageSize, total || 0);
  return (
    <div className={styles.paginationBar}>
      <span className={styles.paginationInfo}>
        {total ? `Showing ${from.toLocaleString('en-IN')}–${to.toLocaleString('en-IN')} of ${Number(total).toLocaleString('en-IN')}` : 'No results'}
      </span>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        <button className={styles.paginationBtn} disabled={current <= 1} onClick={() => onPageChange(current - 1)}>
          <Icon name="chevron-left" /> Prev
        </button>
        <span className={styles.paginationInfo}>Page {current} of {pages}</span>
        <button className={styles.paginationBtn} disabled={current >= pages} onClick={() => onPageChange(current + 1)}>
          Next <Icon name="chevron-right" />
        </button>
      </div>
    </div>
  );
}
