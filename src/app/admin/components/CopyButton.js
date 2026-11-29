'use client';
import { useState } from 'react';
import Icon from './Icon';
import styles from '../admin.module.css';

// Copies `value` and briefly shows a tick. Falls back to a hidden textarea on plain-http dev servers.
export default function CopyButton({ value, label = 'Copy' }) {
  const [copied, setCopied] = useState(false);
  if (value == null || value === '') return null;

  const copy = async (e) => {
    e.stopPropagation();
    const text = String(value);
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const area = document.createElement('textarea');
      area.value = text;
      area.style.position = 'fixed';
      area.style.opacity = '0';
      document.body.appendChild(area);
      area.select();
      document.execCommand('copy');
      area.remove();
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  return (
    <button type="button" className={styles.copyBtn} onClick={copy} title={`${label}: ${value}`} aria-label={label}>
      <Icon name={copied ? 'check' : 'copy'} style={copied ? { color: 'var(--success)' } : undefined} />
    </button>
  );
}
