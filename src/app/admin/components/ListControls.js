'use client';
import { useEffect, useRef, useState } from 'react';
import Icon from './Icon';
import styles from '../admin.module.css';

// Pill tabs with optional counts: tabs = [{ id, label, count? }]
export function StatusTabs({ tabs, value, onChange }) {
  return (
    <div className={styles.statusTabs} role="tablist">
      {tabs.map((tab) => (
        <button
          key={tab.id}
          role="tab"
          aria-selected={value === tab.id}
          className={`${styles.statusTab} ${value === tab.id ? styles.statusTabActive : ''}`}
          onClick={() => onChange(tab.id)}
        >
          {tab.label}
          {tab.count != null && <span className={styles.statusTabCount}>{Number(tab.count).toLocaleString('en-IN')}</span>}
        </button>
      ))}
    </div>
  );
}

// Search box that updates the list 350ms after the user stops typing
export function SearchInput({ value, onChange, placeholder = 'Search…' }) {
  const [text, setText] = useState(value || '');
  const timer = useRef(null);
  // Follow outside changes (back button, cleared filters) without clobbering a trailing space mid-typing
  useEffect(() => {
    setText((current) => (current.trim() === (value || '') ? current : value || ''));
  }, [value]);
  useEffect(() => () => clearTimeout(timer.current), []);

  const update = (next) => {
    setText(next);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => onChange(next.trim()), 350);
  };

  return (
    <div className={styles.searchBox}>
      <Icon name="search" className={styles.searchBoxIcon} />
      <input
        type="text"
        value={text}
        onChange={(e) => update(e.target.value)}
        onKeyDown={(e) => { if (e.key === 'Enter') { clearTimeout(timer.current); onChange(text.trim()); } }}
        placeholder={placeholder}
        className={styles.searchBoxInput}
        aria-label={placeholder}
      />
      {text && (
        <button className={styles.searchBoxClear} onClick={() => { clearTimeout(timer.current); setText(''); onChange(''); }} aria-label="Clear search">
          <Icon name="times" />
        </button>
      )}
    </div>
  );
}

// From/to dates (whole days, interpreted in IST by the API)
export function DateRange({ from, to, onChange }) {
  return (
    <div className={styles.dateRange}>
      <input type="date" value={from || ''} max={to || undefined} onChange={(e) => onChange({ from: e.target.value, to })} aria-label="From date" />
      <span>to</span>
      <input type="date" value={to || ''} min={from || undefined} onChange={(e) => onChange({ from, to: e.target.value })} aria-label="To date" />
      {(from || to) && (
        <button className={styles.searchBoxClear} style={{ position: 'static' }} onClick={() => onChange({ from: '', to: '' })} aria-label="Clear dates">
          <Icon name="times" />
        </button>
      )}
    </div>
  );
}

export function FilterSelect({ value, onChange, options, label }) {
  return (
    <select className={styles.filterSelect} value={value} onChange={(e) => onChange(e.target.value)} aria-label={label}>
      {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
    </select>
  );
}

export function ExportButton({ href }) {
  return (
    <a className={`${styles.btn} ${styles.btnSecondary}`} href={href} download>
      <Icon name="file-csv" /> Export CSV
    </a>
  );
}

export function FilterBar({ children }) {
  return <div className={styles.filterBar}>{children}</div>;
}
