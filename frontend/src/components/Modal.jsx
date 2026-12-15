import React from 'react';
import { IconX } from '@tabler/icons-react';

export function Modal({ open, title, onClose, children, footer }) {
  if (!open) return null;
  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h3 style={{ fontSize: 16 }}>{title}</h3>
          <button className="toast-close" onClick={onClose} aria-label="Cerrar">
            <IconX size={18} />
          </button>
        </div>
        <div className="modal-body">{children}</div>
        {footer && <div className="modal-footer">{footer}</div>}
      </div>
    </div>
  );
}

export function ConfirmModal({ open, title, message, details = [], confirmLabel = 'Confirmar', loading = false, onCancel, onConfirm }) {
  return (
    <Modal
      open={open}
      title={title}
      onClose={onCancel}
      footer={
        <>
          <button type="button" className="btn btn-outline" onClick={onCancel} disabled={loading}>
            Cancelar
          </button>
          <button type="button" className="btn btn-purple" onClick={onConfirm} disabled={loading}>
            {loading ? 'Procesando...' : confirmLabel}
          </button>
        </>
      }
    >
      <p style={{ margin: '0 0 12px', color: 'var(--grey-700)' }}>{message}</p>
      {details.length > 0 && (
        <div className="ref-strip" style={{ margin: 0 }}>
          {details.map((d, idx) => (
            <div key={idx}>
              <div className="ref-item-lbl">{d.label}</div>
              <div className="ref-item-val">{d.value}</div>
            </div>
          ))}
        </div>
      )}
    </Modal>
  );
}
