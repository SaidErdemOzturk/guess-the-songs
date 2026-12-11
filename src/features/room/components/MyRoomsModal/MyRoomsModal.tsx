import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useAuth } from '@/features/auth/context/AuthContext';
import { roomService, parseServerDateMs } from '@/services/api/roomService';
import { Badge, Button } from '@/components/ui';
import type { Room } from '@/types/room';

export type MyRoomsTab = 'active' | 'history';

interface MyRoomsModalProps {
  isOpen: boolean;
  initialTab?: MyRoomsTab;
  onClose: () => void;
  onEnterRoom: (room: Room) => void;
}

function formatDateTime(dateStr?: string): string {
  const ms = parseServerDateMs(dateStr);
  if (!ms) return '';
  try {
    return new Date(ms).toLocaleString('tr-TR', {
      day: '2-digit',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return '';
  }
}

export const MyRoomsModal: React.FC<MyRoomsModalProps> = ({
  isOpen,
  initialTab = 'active',
  onClose,
  onEnterRoom,
}) => {
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState<MyRoomsTab>(initialTab);
  const [activeRooms, setActiveRooms] = useState<Room[]>([]);
  const [historyRooms, setHistoryRooms] = useState<Room[]>([]);
  const [loading, setLoading] = useState(false);
  const [leavingRoomCode, setLeavingRoomCode] = useState<string | null>(null);
  const [expandedMatchCode, setExpandedMatchCode] = useState<string | null>(null);

  const handleLeaveActiveRoom = async (roomCode: string) => {
    if (!user?.id || leavingRoomCode) return;
    setLeavingRoomCode(roomCode);
    try {
      await roomService.leaveRoom(roomCode, user.id);
      setActiveRooms((prev) => prev.filter((r) => r.code !== roomCode));
    } finally {
      setLeavingRoomCode(null);
    }
  };

  useEffect(() => {
    if (isOpen) {
      setActiveTab(initialTab);
    }
  }, [isOpen, initialTab]);

  const fetchData = useCallback(async () => {
    if (!user?.id) return;
    setLoading(true);
    try {
      const [active, history] = await Promise.all([
        roomService.getMyActiveRooms(user.id),
        roomService.getMyMatchHistory(user.id, 50),
      ]);
      setActiveRooms(active);
      setHistoryRooms(history);
    } finally {
      setLoading(false);
    }
  }, [user?.id]);

  useEffect(() => {
    if (isOpen && user?.id) {
      void fetchData();
    }
  }, [isOpen, user?.id, fetchData]);

  const historyStats = useMemo(() => {
    let totalScore = 0;
    let firstPlaces = 0;
    for (const room of historyRooms) {
      const sorted = [...(room.participants || [])].sort((a, b) => (b.score || 0) - (a.score || 0));
      const myIdx = sorted.findIndex((p) => String(p.user.id) === String(user?.id));
      if (myIdx >= 0) {
        totalScore += sorted[myIdx].score || 0;
        if (room.roomType !== 'single' && myIdx === 0 && sorted.length > 1) {
          firstPlaces++;
        }
      }
    }
    return {
      totalMatches: historyRooms.length,
      totalScore,
      firstPlaces,
    };
  }, [historyRooms, user?.id]);

  if (!isOpen) return null;

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        backgroundColor: 'rgba(0, 0, 0, 0.78)',
        backdropFilter: 'blur(8px)',
        WebkitBackdropFilter: 'blur(8px)',
        zIndex: 1000,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '2rem 1rem',
        overflow: 'hidden',
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        style={{
          backgroundColor: '#111827',
          border: '1px solid rgba(99, 102, 241, 0.3)',
          borderRadius: '1.25rem',
          padding: '1.5rem',
          width: '100%',
          maxWidth: '42rem',
          maxHeight: 'calc(100vh - 4rem)',
          overflowY: 'auto',
          overscrollBehavior: 'contain',
          boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.75)',
          color: '#f9fafb',
          display: 'flex',
          flexDirection: 'column',
          gap: '1rem',
        }}
      >
        {/* Başlık */}
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: '0.75rem',
          }}
        >
          <div>
            <h3 style={{ margin: 0, fontSize: '1.25rem', fontWeight: 800, color: '#ffffff' }}>
              📋 Odalarım & Karşılaşma Geçmişim
            </h3>
            <p style={{ margin: '0.25rem 0 0', fontSize: '0.8125rem', color: '#9ca3af' }}>
              Aktif odalarınıza hızlıca dönün veya geçmiş oyun skorlarınızı inceleyin.
            </p>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <button
              type="button"
              onClick={() => void fetchData()}
              disabled={loading}
              title="Yenile"
              style={{
                background: 'rgba(255,255,255,0.06)',
                border: '1px solid rgba(255,255,255,0.1)',
                color: '#cbd5e1',
                width: '2rem',
                height: '2rem',
                borderRadius: '9999px',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <i className={`fa-solid fa-rotate-right ${loading ? 'fa-spin' : ''}`} />
            </button>
            <button
              type="button"
              onClick={onClose}
              title="Kapat"
              style={{
                background: 'rgba(255,255,255,0.06)',
                border: '1px solid rgba(255,255,255,0.1)',
                color: '#9ca3af',
                width: '2rem',
                height: '2rem',
                borderRadius: '9999px',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <i className="fa-solid fa-xmark" />
            </button>
          </div>
        </div>

        {/* Sekmeler */}
        <div
          style={{
            display: 'flex',
            gap: '0.5rem',
            padding: '0.25rem',
            borderRadius: '0.75rem',
            backgroundColor: 'rgba(31, 41, 55, 0.7)',
            border: '1px solid rgba(255,255,255,0.08)',
          }}
        >
          <button
            type="button"
            onClick={() => setActiveTab('active')}
            style={{
              flex: 1,
              padding: '0.6rem 0.75rem',
              borderRadius: '0.55rem',
              border: 'none',
              cursor: 'pointer',
              fontSize: '0.875rem',
              fontWeight: 700,
              backgroundColor: activeTab === 'active' ? 'rgba(99, 102, 241, 0.35)' : 'transparent',
              color: activeTab === 'active' ? '#ffffff' : '#9ca3af',
              transition: 'all 150ms ease',
            }}
          >
            🟢 Aktif Odalarım ({activeRooms.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('history')}
            style={{
              flex: 1,
              padding: '0.6rem 0.75rem',
              borderRadius: '0.55rem',
              border: 'none',
              cursor: 'pointer',
              fontSize: '0.875rem',
              fontWeight: 700,
              backgroundColor: activeTab === 'history' ? 'rgba(236, 72, 153, 0.3)' : 'transparent',
              color: activeTab === 'history' ? '#ffffff' : '#9ca3af',
              transition: 'all 150ms ease',
            }}
          >
            🏆 Karşılaşma Geçmişim ({historyRooms.length})
          </button>
        </div>

        {/* İçerik */}
        {loading && activeRooms.length === 0 && historyRooms.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '2.5rem 1rem', color: '#9ca3af' }}>
            <i className="fa-solid fa-spinner fa-spin" style={{ fontSize: '1.5rem', marginBottom: '0.5rem' }} />
            <p style={{ margin: 0, fontSize: '0.875rem' }}>Veriler yükleniyor...</p>
          </div>
        ) : activeTab === 'active' ? (
          activeRooms.length === 0 ? (
            <div
              style={{
                textAlign: 'center',
                padding: '2.5rem 1rem',
                borderRadius: '0.875rem',
                backgroundColor: 'rgba(31, 41, 55, 0.4)',
                border: '1px dashed rgba(255,255,255,0.12)',
                color: '#9ca3af',
              }}
            >
              <div style={{ fontSize: '2rem', marginBottom: '0.5rem' }}>🎵</div>
              <p style={{ margin: 0, fontWeight: 600, color: '#e5e7eb' }}>Aktif odanız bulunmuyor.</p>
              <p style={{ margin: '0.25rem 0 0', fontSize: '0.8125rem' }}>
                Yeni bir oda kurduğunuzda veya bir odaya katıldığınızda burada görünecektir.
              </p>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
              {activeRooms.map((room) => {
                const isSingle = room.roomType === 'single';
                const isInGame = room.status === 'in_game';
                const isHost = String(room.hostId) === String(user?.id);
                return (
                  <div
                    key={room.code}
                    style={{
                      display: 'flex',
                      flexWrap: 'wrap',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: '0.75rem',
                      padding: '1rem',
                      borderRadius: '0.875rem',
                      backgroundColor: 'rgba(31, 41, 55, 0.55)',
                      border: '1px solid rgba(255, 255, 255, 0.08)',
                    }}
                  >
                    <div style={{ flex: 1, minWidth: '14rem' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                        <span style={{ fontWeight: 700, fontSize: '0.95rem', color: '#ffffff' }}>
                          {room.name}
                        </span>
                        <span
                          className="font-mono-num"
                          style={{
                            fontSize: '0.75rem',
                            fontWeight: 700,
                            color: '#f472b6',
                            backgroundColor: 'rgba(236, 72, 153, 0.15)',
                            padding: '0.15rem 0.5rem',
                            borderRadius: '9999px',
                          }}
                        >
                          {room.code}
                        </span>
                        <Badge variant={isInGame ? 'warning' : 'success'}>
                          {isInGame ? '🎮 Oyunda' : '⏳ Lobi'}
                        </Badge>
                        <Badge variant="primary">
                          {isSingle ? '👤 Tek Oyunculu' : `👥 ${room.participants.length} Oyuncu`}
                        </Badge>
                        {isHost && !isSingle && <Badge variant="warning">👑 Kurucu</Badge>}
                      </div>
                      <div
                        style={{
                          marginTop: '0.4rem',
                          fontSize: '0.75rem',
                          color: '#9ca3af',
                          display: 'flex',
                          gap: '0.75rem',
                          flexWrap: 'wrap',
                        }}
                      >
                        <span>
                          🎯{' '}
                          {room.settings?.gameMode === 'long'
                            ? `${room.settings?.songCount || 10} Şarkı`
                            : '3 Şarkı'}
                        </span>
                        <span>
                          {room.settings?.playlistId
                            ? '🔗 Özel Liste'
                            : room.settings?.region === 'global'
                              ? '🌍 Global'
                              : '🇹🇷 Türkçe'}
                        </span>
                        {room.createdAt && <span>🕒 {formatDateTime(room.createdAt)}</span>}
                      </div>
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                      <Button
                        variant="primary"
                        size="sm"
                        onClick={() => {
                          onClose();
                          onEnterRoom(room);
                        }}
                      >
                        {isInGame ? 'Oyuna Devam Et →' : 'Odaya Gir →'}
                      </Button>
                      <button
                        type="button"
                        onClick={() => void handleLeaveActiveRoom(room.code)}
                        disabled={leavingRoomCode === room.code}
                        title="Odadan Ayrıl"
                        aria-label="Odadan Ayrıl"
                        style={{
                          width: '2rem',
                          height: '2rem',
                          borderRadius: '0.5rem',
                          backgroundColor: 'rgba(239, 68, 68, 0.16)',
                          border: '1px solid rgba(239, 68, 68, 0.45)',
                          color: '#ef4444',
                          display: 'inline-flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          cursor: leavingRoomCode === room.code ? 'not-allowed' : 'pointer',
                          opacity: leavingRoomCode === room.code ? 0.6 : 1,
                          transition: 'all 150ms ease',
                          flexShrink: 0,
                        }}
                      >
                        <i
                          className={
                            leavingRoomCode === room.code
                              ? 'fa-solid fa-spinner fa-spin'
                              : 'fa-solid fa-xmark'
                          }
                          style={{ fontSize: '0.9rem' }}
                        />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )
        ) : (
          <>
            {historyRooms.length === 0 ? (
              <div
                style={{
                  textAlign: 'center',
                  padding: '2.5rem 1rem',
                  borderRadius: '0.875rem',
                  backgroundColor: 'rgba(31, 41, 55, 0.4)',
                  border: '1px dashed rgba(255,255,255,0.12)',
                  color: '#9ca3af',
                }}
              >
                <div style={{ fontSize: '2rem', marginBottom: '0.5rem' }}>🏆</div>
                <p style={{ margin: 0, fontWeight: 600, color: '#e5e7eb' }}>
                  Henüz tamamlanmış bir karşılaşmanız yok.
                </p>
                <p style={{ margin: '0.25rem 0 0', fontSize: '0.8125rem' }}>
                  Bir oyunu tamamladığınızda skorunuz ve sıralamanız burada kaydedilir.
                </p>
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                {historyRooms.map((room) => {
                  const isSingle = room.roomType === 'single';
                  const sorted = [...(room.participants || [])].sort(
                    (a, b) => (b.score || 0) - (a.score || 0)
                  );
                  const myIndex = sorted.findIndex((p) => String(p.user.id) === String(user?.id));
                  const myScore = myIndex >= 0 ? sorted[myIndex].score || 0 : 0;
                  const rankMedal =
                    myIndex === 0 ? '🥇 1.' : myIndex === 1 ? '🥈 2.' : myIndex === 2 ? '🥉 3.' : `#${myIndex + 1}`;
                  const isExpanded = expandedMatchCode === room.code;

                  return (
                    <div
                      key={room.code}
                      style={{
                        borderRadius: '0.875rem',
                        backgroundColor: 'rgba(31, 41, 55, 0.55)',
                        border: '1px solid rgba(255, 255, 255, 0.08)',
                        overflow: 'hidden',
                      }}
                    >
                      <button
                        type="button"
                        onClick={() => setExpandedMatchCode(isExpanded ? null : room.code)}
                        style={{
                          width: '100%',
                          textAlign: 'left',
                          background: 'transparent',
                          border: 'none',
                          padding: '1rem',
                          cursor: 'pointer',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          gap: '0.75rem',
                          color: 'inherit',
                        }}
                      >
                        <div style={{ flex: 1 }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                            <span style={{ fontWeight: 700, fontSize: '0.95rem', color: '#ffffff' }}>
                              {room.name}
                            </span>
                            <Badge variant={isSingle ? 'primary' : 'success'}>
                              {isSingle ? '👤 Tek Oyunculu' : `👥 Çok Oyunculu (${sorted.length})`}
                            </Badge>
                            {!isSingle && myIndex >= 0 && (
                              <Badge variant={myIndex === 0 ? 'warning' : 'primary'}>
                                {rankMedal}
                              </Badge>
                            )}
                          </div>
                          <div
                            style={{
                              marginTop: '0.35rem',
                              fontSize: '0.75rem',
                              color: '#9ca3af',
                              display: 'flex',
                              gap: '0.75rem',
                              flexWrap: 'wrap',
                            }}
                          >
                            <span>Kod: {room.code}</span>
                            <span>
                              🎯 {room.songs?.length || room.settings?.songCount || 3} Şarkı
                            </span>
                            {room.createdAt && <span>🕒 {formatDateTime(room.createdAt)}</span>}
                          </div>
                        </div>

                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                          <div style={{ textAlign: 'right' }}>
                            <div style={{ fontSize: '0.65rem', color: '#818cf8', fontWeight: 700 }}>PUANIN</div>
                            <div
                              className="font-mono-num"
                              style={{ fontSize: '1.15rem', fontWeight: 800, color: '#ffffff' }}
                            >
                              {myScore.toLocaleString('tr-TR')}
                            </div>
                          </div>
                          <i
                            className={`fa-solid fa-chevron-${isExpanded ? 'up' : 'down'}`}
                            style={{ color: '#9ca3af', fontSize: '0.75rem' }}
                          />
                        </div>
                      </button>

                      {isExpanded && (
                        <div
                          style={{
                            borderTop: '1px solid rgba(255,255,255,0.08)',
                            padding: '0.875rem 1rem',
                            backgroundColor: 'rgba(17, 24, 39, 0.55)',
                            display: 'flex',
                            flexDirection: 'column',
                            gap: '0.75rem',
                          }}
                        >
                          {/* Skor Tablosu */}
                          {sorted.length > 0 && (
                            <div>
                              <div
                                style={{
                                  fontSize: '0.7rem',
                                  fontWeight: 700,
                                  color: '#9ca3af',
                                  marginBottom: '0.4rem',
                                  textTransform: 'uppercase',
                                }}
                              >
                                Sıralama
                              </div>
                              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
                                {sorted.map((p, idx) => (
                                  <div
                                    key={p.user.id || idx}
                                    style={{
                                      display: 'flex',
                                      justifyContent: 'space-between',
                                      alignItems: 'center',
                                      fontSize: '0.8125rem',
                                      padding: '0.35rem 0.6rem',
                                      borderRadius: '0.5rem',
                                      backgroundColor:
                                        String(p.user.id) === String(user?.id)
                                          ? 'rgba(99, 102, 241, 0.2)'
                                          : 'rgba(31, 41, 55, 0.5)',
                                    }}
                                  >
                                    <span>
                                      <strong style={{ color: '#a5b4fc', marginRight: '0.4rem' }}>
                                        #{idx + 1}
                                      </strong>
                                      {p.user.name}
                                      {String(p.user.id) === String(user?.id) && (
                                        <span style={{ color: '#818cf8', marginLeft: '0.35rem', fontSize: '0.75rem' }}>
                                          (Sen)
                                        </span>
                                      )}
                                    </span>
                                    <span className="font-mono-num" style={{ fontWeight: 700, color: '#fff' }}>
                                      {(p.score || 0).toLocaleString('tr-TR')} puan
                                    </span>
                                  </div>
                                ))}
                              </div>
                            </div>
                          )}

                          {/* Çalınan Şarkılar */}
                          {room.songs && room.songs.length > 0 && (
                            <div>
                              <div
                                style={{
                                  fontSize: '0.7rem',
                                  fontWeight: 700,
                                  color: '#9ca3af',
                                  marginBottom: '0.4rem',
                                  textTransform: 'uppercase',
                                }}
                              >
                                Çalınan Şarkılar ({room.songs.length})
                              </div>
                              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.25rem' }}>
                                {room.songs.map((s, idx) => (
                                  <div
                                    key={`${s.id}-${idx}`}
                                    style={{
                                      fontSize: '0.78rem',
                                      color: '#d1d5db',
                                      display: 'flex',
                                      gap: '0.4rem',
                                    }}
                                  >
                                    <span style={{ color: '#6b7280' }}>{idx + 1}.</span>
                                    <span style={{ fontWeight: 600, color: '#f3f4f6' }}>{s.title}</span>
                                    <span style={{ color: '#9ca3af' }}>— {s.artist}</span>
                                  </div>
                                ))}
                              </div>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
};
