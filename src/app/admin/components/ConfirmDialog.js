'use client';
import { createContext, useCallback, useContext, useState } from 'react';
import styles from '../admin.module.css';
import Modal from './Modal';

const ConfirmContext = createContext(null);

// const confirm = useConfirmDialog();
// if (await confirm({ title, message, confirmLabel, danger })) ...
export const useConfirmDialog = () => useContext(ConfirmContext);

export function ConfirmDialogProvider({ children }) {
  const [dialog, setDialog] = useState(null);
  const confirm = useCallback((options) => new Promise((resolve) => setDialog({ ...options, resolve })), []);
  const answer = (value) => {
    dialog.resolve(value);
    setDialog(null);
  };
  return (
    <ConfirmContext.Provider value={confirm}>
      {children}
      <Modal
        isOpen={Boolean(dialog)}
        onClose={() => answer(false)}
        title={dialog?.title}
        footer={(
          <>
            <button className={`${styles.btn} ${styles.btnSecondary}`} onClick={() => answer(false)}>Cancel</button>
            <button className={`${styles.btn} ${dialog?.danger ? styles.btnDanger : styles.btnPrimary}`} onClick={() => answer(true)} autoFocus>
              {dialog?.confirmLabel || 'Confirm'}
            </button>
          </>
        )}
      >
        <p style={{ margin: 0, color: '#cbd5e1', fontSize: 14, lineHeight: 1.6 }}>{dialog?.message}</p>
      </Modal>
    </ConfirmContext.Provider>
  );
}
