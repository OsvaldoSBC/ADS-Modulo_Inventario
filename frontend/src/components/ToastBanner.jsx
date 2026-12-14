import React from 'react';
import { IconAlertCircle, IconCircleCheck, IconAlertTriangle, IconX } from '@tabler/icons-react';

export default function ToastBanner({ toast, onClose }) {
  if (!toast || !toast.message) return null;
  const type = toast.type === 'err' ? 'err' : toast.type === 'warn' ? 'warn' : 'ok';
  const Icon = type === 'err' ? IconAlertCircle : type === 'warn' ? IconAlertTriangle : IconCircleCheck;

  return (
    <div className={`toast-banner ${type}`} role="alert">
      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
        <Icon size={19} stroke={2} />
        <span>{toast.message}</span>
      </div>
      {onClose && (
        <button className="toast-close" onClick={onClose} aria-label="Cerrar aviso">
          <IconX size={16} />
        </button>
      )}
    </div>
  );
}
