import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  AudioPlayer,
  GuessInput,
  StageControlBar,
  AttemptDots,
  YouTubeEmbed,
  useGameRound,
} from "@/features/game";
import { RoomScoreboard } from "@/features/room/components/RoomScoreboard/RoomScoreboard";
import { RoomGameOverModal } from "@/features/room/components/RoomGameOverModal/RoomGameOverModal";
import { RoomChat } from "@/features/room/components/RoomChat/RoomChat";
import { roomService } from "@/services/api/roomService";
import { authService } from "@/services/api/authService";
import { webAudioService } from "@/services/audio/webAudioService";
import { getAttemptSkipAdd, STAGES } from "@/constants/game";
import type { CreateGameSessionRequest } from "@/types/game";
import type { Room } from "@/types/room";
import styles from "./RoomGamePage.module.css";

interface RoomGamePageProps {
  sessionParams: CreateGameSessionRequest;
  roomCode: string;
  currentUserId?: string | null;
  initialRoom?: Room | null;
  onBackToHome: () => void;
  onBackToRoom?: () => void;
}

export const RoomGamePage: React.FC<RoomGamePageProps> = ({
  sessionParams,
  roomCode,
  currentUserId,
  initialRoom,
  onBackToHome,
  onBackToRoom,
}) => {
  const [room, setRoom] = useState<Room | null>(initialRoom || null);
  const hasGameStartedRef = useRef(false);
  const currentRoomCodeRef = useRef(roomCode);
  const isNavigatingBackRef = useRef(false);

  const [sidebarTab, setSidebarTab] = useState<"scoreboard" | "chat">(
    "scoreboard",
  );
  const [unreadChatCount, setUnreadChatCount] = useState<number>(0);
  const sidebarTabRef = useRef(sidebarTab);
  sidebarTabRef.current = sidebarTab;

  const effectiveUserId =
    currentUserId ||
    authService.getSession().user?.id ||
    (room?.participants && authService.getSession().user?.email
      ? room.participants.find(
          (p) => p.user.email === authService.getSession().user?.email,
        )?.user.id
      : undefined);

  useEffect(() => {
    if (currentRoomCodeRef.current !== roomCode) {
      currentRoomCodeRef.current = roomCode;
      hasGameStartedRef.current = false;
      isNavigatingBackRef.current = false;
    }
  }, [roomCode]);

  useEffect(() => {
    if (!roomCode) return;

    const cleanCode = roomCode.toUpperCase().trim();
    const stored = roomService.getStoredRooms()[cleanCode];
    if (stored && !room) {
      setRoom(stored);
    } else if (!room && !stored) {
      roomService.getRoomByCode(roomCode).then((updatedRoom) => {
        if (updatedRoom) {
          setRoom(updatedRoom);
        }
      });
    }

    const unsubscribe = roomService.subscribeToRoom(roomCode, (updatedRoom) => {
      setRoom(updatedRoom);
      if (updatedRoom.status === "waiting") {
        if (isNavigatingBackRef.current) return;
        isNavigatingBackRef.current = true;
        webAudioService.stopCurrentAudio();
        if (onBackToRoom) {
          onBackToRoom();
        } else {
          onBackToHome();
        }
      }
    });

    const unsubscribeKick = roomService.onParticipantKicked(
      roomCode,
      (targetUserId) => {
        if (currentUserId && String(targetUserId) === String(currentUserId)) {
          alert("Oda sahibi tarafından oyundan/odadan çıkarıldınız.");
          onBackToHome();
        }
      },
    );

    const unsubscribeChat = roomService.onChatMessage(roomCode, (newMsg) => {
      if (
        sidebarTabRef.current !== "chat" &&
        String(newMsg.userId) !== String(effectiveUserId)
      ) {
        setUnreadChatCount((prev) => prev + 1);
      }
    });

    return () => {
      unsubscribe();
      unsubscribeKick();
      unsubscribeChat();
    };
  }, [
    roomCode,
    currentUserId,
    effectiveUserId,
    onBackToHome,
    onBackToRoom,
    room,
  ]);

  // Şarkılar arka planda indirilmeye devam ederken olası erken WebSocket paket kaçışlarına karşı polling
  useEffect(() => {
    if (
      !roomCode ||
      !room ||
      room.songsPreparationStatus === "ready" ||
      room.songsPreparationStatus === "failed"
    ) {
      return;
    }

    const timer = window.setInterval(async () => {
      const fresh = await roomService.getRoomByCode(roomCode);
      if (fresh) {
        setRoom({ ...fresh });
      }
    }, 2000);

    return () => window.clearInterval(timer);
  }, [roomCode, room?.songsPreparationStatus]);

  const handleScoreUpdate = useCallback(() => {
    if (!roomCode) return;
    const cleanCode = roomCode.toUpperCase().trim();
    const stored = roomService.getStoredRooms()[cleanCode];
    if (stored) {
      setRoom({ ...stored });
    }
  }, [roomCode]);

  const roomGuessLimit =
    room?.guessTimeLimitMinutes ||
    room?.settings?.guessTimeLimitMinutes ||
    sessionParams.guessTimeLimitMinutes ||
    1;

  const isHost = Boolean(
    currentUserId &&
    ((room &&
      (String(room.hostId) === String(currentUserId) ||
        room.participants?.find(
          (p) => String(p.user.id) === String(currentUserId),
        )?.isHost)) ||
      (initialRoom &&
        (String(initialRoom.hostId) === String(currentUserId) ||
          initialRoom.participants?.find(
            (p) => String(p.user.id) === String(currentUserId),
          )?.isHost))),
  );

  const {
    currentStageIndex,
    currentAttemptIndex,
    currentDuration,
    currentSong,
    isPlaying,
    playbackSeconds,
    playbackRatio,
    feedback,
    isGameOver,
    score,
    potentialPoints,
    lastEarnedPoints,
    roundCountdownSeconds,
    isGuessLocked,
    isSongRevealed,
    isLoadingSong,
    stages,
    totalStages,
    startNewGame,
    togglePlay,
    advanceAttempt,
    submitGuess,
    goToNextSong,
  } = useGameRound({
    roomCode,
    userId: effectiveUserId,
    guessTimeLimitMinutes: roomGuessLimit,
    room,
    isHost,
    onScoreUpdate: handleScoreUpdate,
  });

  // Bileşen ilk yüklendiğinde yalnızca 1 kez oyun başlatılır (Sonsuz istek döngüsünü engeller)
  useEffect(() => {
    if (!hasGameStartedRef.current) {
      hasGameStartedRef.current = true;
      startNewGame(sessionParams);
    }
  }, [sessionParams, startNewGame]);

  // Oyun bittiğinde son skorları garantiye almak için odayı yenile
  useEffect(() => {
    if (isGameOver) {
      handleScoreUpdate();
    }
  }, [isGameOver, handleScoreUpdate]);

  const isSinglePlayer = room?.roomType === "single";

  const totalParticipants = room?.participants?.length || 0;
  const finishedParticipants =
    room?.participants?.filter(
      (p) => p.lastPointsEarned !== null && p.lastPointsEarned !== undefined,
    ).length || 0;

  const allParticipantsGuessed =
    isSinglePlayer || (totalParticipants > 0 && finishedParticipants >= totalParticipants);

  const canSkip = isSinglePlayer ? true : isHost && allParticipantsGuessed;

  const skipWaitingReason = isSinglePlayer
    ? undefined
    : !allParticipantsGuessed
      ? `Diğer oyuncular tahmin yapıyor... (${finishedParticipants}/${totalParticipants})`
      : !isHost
        ? "Oda sahibinin sıradaki şarkıya geçmesi bekleniyor..."
        : undefined;

  const handleKickParticipant = async (targetUserId: string) => {
    if (!roomCode || !currentUserId) return;
    const updated = await roomService.kickParticipant(
      roomCode,
      currentUserId,
      targetUserId,
    );
    setRoom({ ...updated });
  };

  // 'Modu değiştir' veya 'Odaya Dön' basıldığında oyunu bitirip lobiye veya ana sayfaya döndür
  const handleBackToRoomOrChangeMode = useCallback(async () => {
    if (isNavigatingBackRef.current) return;
    isNavigatingBackRef.current = true;
    webAudioService.stopCurrentAudio();
    if (isSinglePlayer) {
      onBackToHome();
      return;
    }
    if (roomCode) {
      try {
        await roomService.changeRoomStatus(roomCode, "waiting");
      } catch (err) {
        console.warn(
          "[RoomGamePage] Failed to change room status to waiting:",
          err,
        );
      }
    }
    if (onBackToRoom) {
      onBackToRoom();
    } else {
      onBackToHome();
    }
  }, [isSinglePlayer, roomCode, onBackToRoom, onBackToHome]);

  const handleNextSong = useCallback(async () => {
    setRoom((prev) =>
      prev
        ? {
            ...prev,
            currentRound: (prev.currentRound || 1) + 1,
            participants: prev.participants.map((p) => ({
              ...p,
              lastPointsEarned: undefined,
              lastGuessDuration: undefined,
              lastGuessedRound: undefined,
              lastGuessedSongId: undefined,
            })),
          }
        : null,
    );
    await goToNextSong();
  }, [goToNextSong]);

  return (
    <div
      className={styles.roomGameContainer}
      style={isSinglePlayer ? { justifyContent: "center" } : undefined}
    >
      {/* Sol / Ana Oyun Bölümü */}
      <div
        className={styles.gameMainArea}
        style={isSinglePlayer ? { maxWidth: "42rem", width: "100%" } : undefined}
      >
        {/* Üst Kontrol & Aşama Barı (Çok oyunculuda canlı geri sayım rozeti ile) */}
        <StageControlBar
          stages={stages}
          currentStageIndex={currentStageIndex}
          currentAttemptIndex={currentAttemptIndex}
          currentDuration={feedback?.isSuccess ? 8.0 : currentDuration}
          playbackSeconds={isSongRevealed ? 0 : playbackSeconds}
          playbackRatio={isSongRevealed ? 0 : playbackRatio}
          isPlaying={isSongRevealed ? false : isPlaying}
          isSolved={Boolean(feedback?.isSuccess)}
          isWrong={Boolean(feedback !== null && !feedback.isSuccess)}
          isSongRevealed={isSongRevealed}
          score={score}
          potentialPoints={potentialPoints}
          lastEarnedPoints={lastEarnedPoints}
          songDifficulty={
            room?.settings?.playlistId ||
            room?.settings?.playlistUrl ||
            sessionParams.playlistId ||
            sessionParams.playlistUrl
              ? undefined
              : currentSong?.difficulty
          }
          roundCountdownSeconds={isSinglePlayer ? undefined : roundCountdownSeconds}
          showChangeMode={isSinglePlayer || isHost}
          onBackHome={handleBackToRoomOrChangeMode}
        />

        {/* Merkez: Oynat / Sonraki Şarkı Butonu */}
        <AudioPlayer
          duration={feedback?.isSuccess ? 8.0 : currentDuration}
          isPlaying={isPlaying}
          playbackSeconds={playbackSeconds}
          onTogglePlay={togglePlay}
          feedback={feedback}
          isLoading={isLoadingSong || !currentSong}
          isSongRevealed={isSongRevealed}
          onNextSong={handleNextSong}
          isLastStage={currentStageIndex >= totalStages - 1}
          isRoomMode={!isSinglePlayer}
          isHost={isSinglePlayer || isHost}
          canSkip={canSkip}
          skipWaitingReason={skipWaitingReason}
        />

        {/* Şarkı Bildirildiğinde YouTube Embed Oynatıcı */}
        {currentSong?.youtubeId && isSongRevealed && (
          <div
            style={{ width: "100%", maxWidth: "580px", margin: "0.5rem auto" }}
          >
            <YouTubeEmbed
              youtubeId={currentSong.youtubeId}
              songTitle={`${currentSong.artist} - ${currentSong.title}`}
            />
          </div>
        )}

        {/* Alt Kısım: Tahmin & Deneme Alanı */}
        <div
          style={{
            width: "100%",
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
          }}
        >
          <GuessInput
            onGuess={submitGuess}
            onSkip={advanceAttempt}
            disabled={isGuessLocked || isLoadingSong || !currentSong}
            isLoading={isLoadingSong || !currentSong}
            skipLabel={
              getAttemptSkipAdd(currentAttemptIndex)
                ? `Geç ${getAttemptSkipAdd(currentAttemptIndex)}`
                : "Pes Et"
            }
          />
          <AttemptDots currentAttemptIndex={currentAttemptIndex} />
        </div>
      </div>

      {/* Sağ Yan Panel: Yalnızca Çok Oyunculu (multi) odalarda gösterilir */}
      {room && !isSinglePlayer && (
        <div className={styles.sidebarArea}>
          <div className={styles.sidebarTabs}>
            <button
              type="button"
              className={`${styles.sidebarTabBtn} ${sidebarTab === "scoreboard" ? styles.sidebarTabBtnActive : ""}`}
              onClick={() => setSidebarTab("scoreboard")}
            >
              🏆 Skor Tablosu
            </button>
            <button
              type="button"
              className={`${styles.sidebarTabBtn} ${sidebarTab === "chat" ? styles.sidebarTabBtnActive : ""}`}
              onClick={() => {
                setSidebarTab("chat");
                setUnreadChatCount(0);
              }}
            >
              💬 Sohbet
              {unreadChatCount > 0 && sidebarTab !== "chat" && (
                <span className={styles.unreadBadge}>{unreadChatCount}</span>
              )}
            </button>
          </div>

          {sidebarTab === "scoreboard" ? (
            <RoomScoreboard
              room={room}
              currentUserId={effectiveUserId}
              onKickParticipant={handleKickParticipant}
              isCurrentUserGuessing={
                !isGuessLocked &&
                !feedback?.isSuccess &&
                !isSongRevealed &&
                !isGameOver
              }
              currentUserEarnedPoints={lastEarnedPoints}
            />
          ) : (
            <RoomChat
              roomCode={room.code}
              currentUserId={effectiveUserId || ""}
              currentUserName={authService.getSession().user?.name}
              currentUserAvatarUrl={authService.getSession().user?.avatarUrl}
              isHost={room.hostId === effectiveUserId}
              height="500px"
            />
          )}
        </div>
      )}

      {/* Oyun Bittiğinde: Single Player ise Solo Skor Kartı, Multi ise Oda Liderlik Tablosu */}
      {(isGameOver || room?.status === "finished") &&
        room &&
        (isSinglePlayer ? (
          <div
            style={{
              position: "fixed",
              inset: 0,
              backgroundColor: "rgba(0, 0, 0, 0.8)",
              backdropFilter: "blur(12px)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              zIndex: 1000,
              padding: "1rem",
            }}
          >
            <div
              style={{
                backgroundColor: "#111827",
                border: "1px solid rgba(255, 255, 255, 0.15)",
                borderRadius: "1.5rem",
                padding: "2.25rem 2rem",
                maxWidth: "28rem",
                width: "100%",
                textAlign: "center",
                boxShadow: "0 25px 50px -12px rgba(0, 0, 0, 0.8)",
              }}
            >
              <div style={{ fontSize: "3.5rem", marginBottom: "0.5rem" }}>🏆</div>
              <h2
                style={{
                  fontSize: "1.75rem",
                  fontWeight: 800,
                  color: "#ffffff",
                  marginBottom: "0.5rem",
                }}
              >
                Oyun Tamamlandı!
              </h2>
              <p
                style={{
                  color: "#9ca3af",
                  fontSize: "0.875rem",
                  marginBottom: "1.5rem",
                  lineHeight: 1.5,
                }}
              >
                Tüm aşamaları tamamladın. Harika bir müzik kulağın var!
              </p>
              <div
                style={{
                  backgroundColor: "rgba(99, 102, 241, 0.12)",
                  border: "1px solid rgba(99, 102, 241, 0.3)",
                  borderRadius: "1rem",
                  padding: "1.25rem",
                  marginBottom: "1.75rem",
                }}
              >
                <span
                  style={{
                    fontSize: "0.75rem",
                    color: "#818cf8",
                    fontWeight: 700,
                    display: "block",
                    letterSpacing: "0.05em",
                  }}
                >
                  TOPLAM PUAN
                </span>
                <span
                  className="font-mono-num"
                  style={{
                    fontSize: "2.5rem",
                    fontWeight: 900,
                    color: "#ffffff",
                    letterSpacing: "-0.03em",
                  }}
                >
                  {score.toLocaleString()}
                </span>
              </div>
              <button
                onClick={onBackToHome}
                style={{
                  width: "100%",
                  padding: "0.875rem",
                  borderRadius: "9999px",
                  background: "linear-gradient(135deg, #6366f1 0%, #ec4899 100%)",
                  border: "none",
                  color: "#ffffff",
                  fontWeight: 700,
                  fontSize: "1rem",
                  cursor: "pointer",
                  boxShadow: "0 0 25px rgba(99, 102, 241, 0.5)",
                }}
              >
                Ana Sayfaya Dön
              </button>
            </div>
          </div>
        ) : (
          <RoomGameOverModal
            room={room}
            currentUserId={effectiveUserId}
            score={score}
            onBackToRoom={handleBackToRoomOrChangeMode}
            onBackToHome={onBackToHome}
          />
        ))}
    </div>
  );
};
