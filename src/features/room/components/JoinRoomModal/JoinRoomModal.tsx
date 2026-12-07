import React, { useState } from 'react';
import { Button, Input } from '@/components/ui';

export interface JoinRoomModalProps {
  isOpen: boolean;
  onClose: () => void;
  onJoinRoom: (roomCode: string) => void;
}

export const JoinRoomModal: React.FC<JoinRoomModalProps> = ({
  isOpen,
  onClose,
  onJoinRoom,
}) => {
  const [code, setCode] = useState('');
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = code.trim().toUpperCase();
    if (!cleaned || cleaned.length < 3) {
      setError('Lütfen geçerli bir oda kodu girin (örn: GTS-7892).');
      return;
    }
    setError(null);
    setCode('');
    onClose();
    onJoinRoom(cleaned);
  };

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        backgroundColor: 'rgba(0, 0, 0, 0.75)',
        backdropFilter: 'blur(8px)',
        WebkitBackdropFilter: 'blur(8px)',
        zIndex: 1000,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '1rem',
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        style={{
          backgroundColor: '#111827',
          border: '1px solid rgba(99, 102, 241, 0.35)',
          borderRadius: '1.5rem',
          padding: '1.75rem',
          width: '100%',
          maxWidth: '24rem',
          boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.6)',
          position: 'relative',
        }}
      >
        <button
          type="button"
          onClick={onClose}
          style={{
            position: 'absolute',
            top: '1rem',
            right: '1rem',
            color: '#9ca3af',
            fontSize: '1.125rem',
            cursor: 'pointer',
            background: 'none',
            border: 'none',
          }}
        >
          <i className="fa-solid fa-xmark" />
        </button>

        <h3
          style={{
            fontSize: '1.25rem',
            fontWeight: 800,
            color: '#ffffff',
            marginBottom: '0.5rem',
            display: 'flex',
            alignItems: 'center',
            gap: '0.5rem',
          }}
        >
          <span>🚪</span> Odaya Katıl
        </h3>
        <p style={{ fontSize: '0.8125rem', color: '#9ca3af', marginBottom: '1.25rem' }}>
          Arkadaşınızdan aldığınız oda kodunu girerek canlı yarışmaya katılın.
        </p>

        {error && (
          <div
            style={{
              padding: '0.5rem 0.75rem',
              backgroundColor: 'rgba(239, 68, 68, 0.2)',
              border: '1px solid rgba(239, 68, 68, 0.4)',
              borderRadius: 'var(--radius-sm)',
              color: '#f87171',
              fontSize: '0.75rem',
              marginBottom: '1rem',
            }}
          >
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <Input
            label="Oda Kodu"
            placeholder="GTS-7892"
            value={code}
            onChange={(e) => {
              setCode(e.target.value.toUpperCase());
              if (error) setError(null);
            }}
            style={{ letterSpacing: '0.1em', fontWeight: 700 }}
            autoFocus
          />

          <div style={{ display: 'flex', gap: '0.625rem', marginTop: '0.25rem' }}>
            <Button
              type="button"
              variant="secondary"
              size="md"
              onClick={onClose}
              style={{ flex: 1 }}
            >
              İptal
            </Button>
            <Button
              type="submit"
              variant="primary"
              size="md"
              style={{ flex: 1 }}
            >
              Katıl
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
};
