import React, { Suspense, lazy, useCallback, useEffect, useState } from 'react';
import { MainLayout } from '@/layouts/MainLayout';
import { HomePage } from '@/pages/HomePage/HomePage';
import { LoadingSpinner } from '@/components/feedback/LoadingSpinner';
import { useAuth } from '@/features/auth/context/AuthContext';
import { roomService } from '@/services/api/roomService';
import { webAudioService } from '@/services/audio/webAudioService';
import type { User } from '@/types/auth';
import type { CreateGameSessionRequest } from '@/types/game';
import type { Room } from '@/types/room';

const GamePage = lazy(() =>
  import('@/pages/GamePage/GamePage').then((m) => ({ default: m.GamePage }))
);
const RoomGamePage = lazy(() =>
  import('@/pages/RoomGamePage/RoomGamePage').then((m) => ({ default: m.RoomGamePage }))
);
const LoginPage = lazy(() =>
  import('@/pages/LoginPage/LoginPage').then((m) => ({ default: m.LoginPage }))
);
const RoomPage = lazy(() =>
  import('@/pages/RoomPage/RoomPage').then((m) => ({ default: m.RoomPage }))
);
const CreateRoomModal = lazy(() =>
  import('@/features/room/components/CreateRoomModal/CreateRoomModal').then((m) => ({
    default: m.CreateRoomModal,
  }))
);
const JoinRoomModal = lazy(() =>
  import('@/features/room/components/JoinRoomModal/JoinRoomModal').then((m) => ({
    default: m.JoinRoomModal,
  }))
);
const PlaylistViewer = lazy(() =>
  import('@/components/PlaylistViewer').then((m) => ({ default: m.PlaylistViewer }))
);
const MyRoomsModal = lazy(() =>
  import('@/features/room/components/MyRoomsModal/MyRoomsModal').then((m) => ({
    default: m.MyRoomsModal,
  }))
);

type ViewMode = 'home' | 'game' | 'login' | 'room';

export const AppRouter: React.FC = () => {
  const { isAuthenticated, token, user } = useAuth();
  const [viewMode, setViewMode] = useState<ViewMode>('home');
  const [activeRoomCode, setActiveRoomCode] = useState<string | null>(null);
  const [pendingInviteCode, setPendingInviteCode] = useState<string | null>(null);
  const [pendingRoomAction, setPendingRoomAction] = useState<'create-room' | 'join-room' | null>(null);
  const [isCreateRoomModalOpen, setIsCreateRoomModalOpen] = useState(false);
  const [isJoinRoomModalOpen, setIsJoinRoomModalOpen] = useState(false);
  const [isPlaylistModalOpen, setIsPlaylistModalOpen] = useState(false);
  const [myRoomsModalTab, setMyRoomsModalTab] = useState<'active' | 'history' | null>(null);
  const [isStartingSolo, setIsStartingSolo] = useState(false);

  const [sessionParams, setSessionParams] = useState<CreateGameSessionRequest>({
    region: 'tr',
    genre: 'all',
    era: 'all',
  });

  const [activeRoom, setActiveRoom] = useState<Room | null>(null);

  // Sayfa ilk yüklendiğinde URL'de ?room=... davet kodu var mı kontrol et
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const roomParam = params.get('room');

    if (roomParam) {
      if (isAuthenticated && token) {
        // Kullanıcı zaten giriş yapmışsa doğrudan odaya geç
        setActiveRoomCode(roomParam.toUpperCase());
        setViewMode('room');
      } else {
        // Kullanıcı giriş yapmamışsa, odaya girmek için önce login sayfasına yönlendir
        setPendingInviteCode(roomParam.toUpperCase());
        setViewMode('login');
      }
    }
  }, [isAuthenticated, token]);

  const handleStartGame = async (params: CreateGameSessionRequest) => {
    if (isStartingSolo) return;
    setIsStartingSolo(true);
    try {
      const soloUser: User = user || {
        id: `guest_${Date.now()}`,
        name: 'Misafir',
        email: '',
        createdAt: new Date().toISOString(),
      };

      const gameMode = params.gameMode || 'short';
      const songCount = gameMode === 'long' ? params.songCount || 10 : 3;

      const createdRoom = await roomService.createRoom(
        {
          name: `${soloUser.name} - Tek Oyunculu`,
          roomType: 'single',
          maxParticipants: 1,
          guessTimeLimitMinutes: params.guessTimeLimitMinutes || 1,
          settings: {
            region: params.region || 'tr',
            genre: params.genre || 'all',
            era: params.era || 'all',
            guessTimeLimitMinutes: params.guessTimeLimitMinutes || 1,
            gameMode,
            songCount,
            playlistId: params.playlistId,
            playlistUrl: params.playlistUrl,
          },
        },
        soloUser,
        token
      );

      // En az ilk şarkı backend'de inip tarayıcı RAM'ine çekilene kadar bekle
      const readyRoom =
        (await roomService.waitForFirstSongReady(createdRoom.code, 18000)) ||
        createdRoom;

      if (readyRoom.songs && readyRoom.songs.length > 0) {
        const firstReady =
          readyRoom.songs.find((s) => s.isAudioReady) || readyRoom.songs[0];
        if (firstReady) {
          await webAudioService.prefetchSongToMemory(firstReady);
        }
        webAudioService.prefetchSongs(readyRoom.songs);
      }

      setActiveRoom(readyRoom);
      setActiveRoomCode(readyRoom.code);
      setSessionParams({
        ...params,
        gameMode,
        songCount,
      });
      setIsPlaylistModalOpen(false);
      setViewMode('game');
    } catch (err) {
      console.error('[AppRouter] Single player room creation failed:', err);
      setSessionParams(params);
      setViewMode('game');
    } finally {
      setIsStartingSolo(false);
    }
  };

  const handleBackToHome = () => {
    if (activeRoomCode) {
      const url = new URL(window.location.href);
      url.searchParams.delete('room');
      url.searchParams.delete('invite');
      window.history.replaceState({}, '', url.pathname);
      roomService.disconnectWebSocket();
      setActiveRoomCode(null);
      setActiveRoom(null);
    }
    setViewMode('home');
  };

  const handleLoginSuccess = () => {
    if (pendingInviteCode) {
      const code = pendingInviteCode;
      setPendingInviteCode(null);
      setPendingRoomAction(null);
      setActiveRoomCode(code);
      setViewMode('room');
      const url = new URL(window.location.href);
      url.searchParams.set('room', code);
      url.searchParams.set('invite', 'true');
      window.history.replaceState({}, '', `${url.pathname}?${url.searchParams.toString()}`);
    } else if (pendingRoomAction === 'create-room') {
      setPendingRoomAction(null);
      setViewMode('home');
      setIsCreateRoomModalOpen(true);
    } else if (pendingRoomAction === 'join-room') {
      setPendingRoomAction(null);
      setViewMode('home');
      setIsJoinRoomModalOpen(true);
    } else {
      setViewMode('home');
    }
  };

  const handleContinueAsGuest = () => {
    setPendingInviteCode(null);
    setPendingRoomAction(null);
    setViewMode('home');
  };

  const handleOpenCreateRoom = () => {
    if (isAuthenticated) {
      setIsCreateRoomModalOpen(true);
    } else {
      setPendingRoomAction('create-room');
      setViewMode('login');
    }
  };

  const handleOpenJoinRoom = () => {
    if (isAuthenticated) {
      setIsJoinRoomModalOpen(true);
    } else {
      setPendingRoomAction('join-room');
      setViewMode('login');
    }
  };

  const handleJoinRoomSubmit = (roomCode: string) => {
    setIsJoinRoomModalOpen(false);
    setActiveRoomCode(roomCode);
    setViewMode('room');
    const url = new URL(window.location.href);
    url.searchParams.set('room', roomCode);
    url.searchParams.set('invite', 'true');
    window.history.replaceState({}, '', `${url.pathname}?${url.searchParams.toString()}`);
  };

  const handleRoomCreated = (room: Room) => {
    setActiveRoom(room);
    setActiveRoomCode(room.code);
    setIsCreateRoomModalOpen(false);
    setViewMode('room');
    const url = new URL(window.location.href);
    url.searchParams.set('room', room.code);
    url.searchParams.delete('invite');
    window.history.replaceState({}, '', `${url.pathname}?${url.searchParams.toString()}`);
  };

  const handleStartRoomGame = useCallback((room: Room) => {
    const cleanRoom: Room = {
      ...room,
      currentRound: 1,
      currentSong:
        room.songs && room.songs.length > 0
          ? room.songs[0]
          : room.currentSong || null,
      participants: (room.participants || []).map((p) => ({
        ...p,
        score: 0,
        lastPointsEarned: undefined,
        lastGuessDuration: undefined,
        lastGuessedRound: undefined,
        lastGuessedSongId: undefined,
      })),
    };
    setActiveRoom(cleanRoom);
    setSessionParams({
      region: room.settings?.region || 'tr',
      genre: room.settings?.genre || 'all',
      era: room.settings?.era || 'all',
      guessTimeLimitMinutes: room.guessTimeLimitMinutes || room.settings?.guessTimeLimitMinutes || 1,
      gameMode: room.settings?.gameMode || 'short',
      songCount: room.settings?.songCount || (room.settings?.gameMode === 'long' ? 10 : 3),
      playlistId: room.settings?.playlistId,
      playlistUrl: room.settings?.playlistUrl,
    });
    setViewMode('game');
  }, []);

  const handleEnterActiveRoom = useCallback((room: Room) => {
    setActiveRoom(room);
    setActiveRoomCode(room.code);
    setSessionParams({
      region: room.settings?.region || 'tr',
      genre: room.settings?.genre || 'all',
      era: room.settings?.era || 'all',
      guessTimeLimitMinutes: room.guessTimeLimitMinutes || room.settings?.guessTimeLimitMinutes || 1,
      gameMode: room.settings?.gameMode || 'short',
      songCount: room.settings?.songCount || (room.settings?.gameMode === 'long' ? 10 : 3),
      playlistId: room.settings?.playlistId,
      playlistUrl: room.settings?.playlistUrl,
    });
    if (room.status === 'in_game' || room.roomType === 'single') {
      setViewMode('game');
    } else {
      setViewMode('room');
      const url = new URL(window.location.href);
      url.searchParams.set('room', room.code);
      url.searchParams.delete('invite');
      window.history.replaceState({}, '', `${url.pathname}?${url.searchParams.toString()}`);
    }
  }, []);

  const getContentMaxWidth = () => {
    switch (viewMode) {
      case 'room':
        return '56rem';
      case 'login':
        return '34rem';
      case 'game':
        return activeRoom?.roomType === 'single' || !activeRoomCode ? '42rem' : '68rem';
      case 'home':
      default:
        return '42rem';
    }
  };

  return (
    <MainLayout
      onNavigateHome={handleBackToHome}
      onLoginClick={() => setViewMode('login')}
      onCreateRoomClick={handleOpenCreateRoom}
      onPlaylistViewerClick={() => setIsPlaylistModalOpen(true)}
      onMyActiveRoomsClick={() => setMyRoomsModalTab('active')}
      onMyHistoryClick={() => setMyRoomsModalTab('history')}
      maxWidth={getContentMaxWidth()}
      justifyContent={viewMode === 'login' ? 'center' : 'flex-start'}
    >
      <Suspense
        fallback={
          <div style={{ padding: '3rem 0', display: 'flex', justifyContent: 'center' }}>
            <LoadingSpinner size={36} />
          </div>
        }
      >
        {viewMode === 'login' && (
          <LoginPage
            pendingInviteRoomCode={pendingInviteCode}
            pendingAction={pendingRoomAction}
            onSuccessLogin={handleLoginSuccess}
            onContinueAsGuest={handleContinueAsGuest}
          />
        )}

        {viewMode === 'room' && activeRoomCode && (
          <RoomPage
            roomCode={activeRoomCode}
            onLeaveRoom={handleBackToHome}
            onStartGame={handleStartRoomGame}
          />
        )}

        {viewMode === 'home' && (
          <HomePage
            onStartGame={handleStartGame}
            isStartingGame={isStartingSolo}
            onCreateRoomClick={handleOpenCreateRoom}
            onJoinRoomClick={handleOpenJoinRoom}
          />
        )}

        {viewMode === 'game' && !activeRoomCode && (
          <GamePage
            sessionParams={sessionParams}
            onBackToHome={handleBackToHome}
          />
        )}

        {viewMode === 'game' && activeRoomCode && (
          <RoomGamePage
            sessionParams={sessionParams}
            roomCode={activeRoomCode}
            currentUserId={user?.id || activeRoom?.hostId}
            initialRoom={activeRoom}
            onBackToHome={handleBackToHome}
            onBackToRoom={
              activeRoom?.roomType === 'single'
                ? handleBackToHome
                : () => setViewMode('room')
            }
          />
        )}

        {/* Oda Kurma Modalı */}
        {isCreateRoomModalOpen && (
          <CreateRoomModal
            isOpen={isCreateRoomModalOpen}
            onClose={() => setIsCreateRoomModalOpen(false)}
            onRoomCreated={handleRoomCreated}
          />
        )}

        {/* Aktif Odalarım & Karşılaşma Geçmişim Modalı */}
        {myRoomsModalTab && (
          <MyRoomsModal
            isOpen={Boolean(myRoomsModalTab)}
            initialTab={myRoomsModalTab}
            onClose={() => setMyRoomsModalTab(null)}
            onEnterRoom={handleEnterActiveRoom}
          />
        )}

        {/* Odaya Katılma Modalı */}
        {isJoinRoomModalOpen && (
          <JoinRoomModal
            isOpen={isJoinRoomModalOpen}
            onClose={() => setIsJoinRoomModalOpen(false)}
            onJoinRoom={handleJoinRoomSubmit}
          />
        )}

        {/* Tokensiz Playlist Çekici Modal */}
        {isPlaylistModalOpen && (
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
              padding: '2rem 1rem',
              overflow: 'hidden',
            }}
            onClick={(e) => {
              if (e.target === e.currentTarget) setIsPlaylistModalOpen(false);
            }}
          >
            <div
              style={{
                width: '100%',
                maxWidth: '46rem',
                maxHeight: 'calc(100vh - 4rem)',
                display: 'flex',
                flexDirection: 'column',
              }}
            >
              <PlaylistViewer
                onClose={() => {
                  if (!isStartingSolo) setIsPlaylistModalOpen(false);
                }}
                isStartingGame={isStartingSolo}
                onStartGame={async (params) => {
                  if (activeRoomCode) {
                    setActiveRoomCode(null);
                    const url = new URL(window.location.href);
                    url.searchParams.delete('room');
                    url.searchParams.delete('invite');
                    window.history.replaceState({}, '', url.pathname);
                  }
                  await handleStartGame(params);
                }}
              />
            </div>
          </div>
        )}
      </Suspense>
    </MainLayout>
  );
};
