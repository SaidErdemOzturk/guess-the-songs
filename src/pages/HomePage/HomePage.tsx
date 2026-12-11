import React, { useEffect, useState } from "react";
import { songService } from "@/services/api/songService";
import type { CreateGameSessionRequest, GameMode } from "@/types/game";
import type { EraFilter, GenreFilter, RegionFilter } from "@/types/song";

interface HomePageProps {
  onStartGame: (params: CreateGameSessionRequest) => void | Promise<void>;
  isStartingGame?: boolean;
  onCreateRoomClick?: () => void;
  onJoinRoomClick?: () => void;
}

export const HomePage: React.FC<HomePageProps> = ({
  onStartGame,
  isStartingGame = false,
  onCreateRoomClick,
  onJoinRoomClick,
}) => {
  const [region, setRegion] = useState<RegionFilter>("tr");
  const [genre, setGenre] = useState<GenreFilter>("all");
  const [era, setEra] = useState<EraFilter>("all");
  const [gameMode, setGameMode] = useState<GameMode>("short");
  const [songCount, setSongCount] = useState<number>(10);
  const [poolCount, setPoolCount] = useState<number>(200);
  const maxSelectableSongs = Math.max(1, Math.min(poolCount, 50));

  useEffect(() => {
    songService.getPoolStats({ region, genre, era }).then((stats) => {
      const count = stats.filteredCount || 200;
      setPoolCount(count);
      setSongCount((prev) => Math.max(1, Math.min(prev, Math.min(count, 50))));
    });
  }, [region, genre, era]);

  // Kullanıcı "Başla"ya basınca bölge, tür, dönem ve oyun modu parametreleri iletilir
  const handleStart = () => {
    onStartGame({
      region,
      genre,
      era,
      gameMode,
      songCount: gameMode === "long" ? songCount : 3,
    });
  };

  return (
    <div
      style={{
        flex: 1,
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        width: "100%",
        maxWidth: "42rem",
        margin: "0 auto",
        padding: "0 1rem",
        textAlign: "center",
        zIndex: 10,
      }}
    >
      <div style={{ marginTop: "0.5rem", marginBottom: "2rem" }}>
        <h2
          style={{
            fontSize: "1.25rem",
            fontWeight: 700,
            color: "#f9fafb",
            marginBottom: "0.625rem",
          }}
        >
          Ne oynuyorsun?
        </h2>
        <p
          className="font-mono-num"
          style={{
            fontSize: "0.8125rem",
            color: "#9ca3af",
            lineHeight: 1.6,
            maxWidth: "36rem",
            margin: "0 auto",
            fontWeight: 400,
          }}
        >
          {gameMode === "short" ? (
            <>
              3 aşama <span style={{ color: "#6366f1" }}>·</span> her aşama{" "}
              <span style={{ color: "#818cf8", fontWeight: 600 }}>0.5s</span> ile
              başlar ve 4 denemede{" "}
              <span style={{ color: "#ec4899", fontWeight: 600 }}>15s</span>'ye
              kadar genişler <span style={{ color: "#6366f1" }}>·</span> zorlaşan
              şey süre değil şarkıdır
            </>
          ) : (
            <>
              {songCount} şarkı <span style={{ color: "#6366f1" }}>·</span> tüm
              listeler birleşik havuzda <span style={{ color: "#6366f1" }}>·</span>{" "}
              her şarkı{" "}
              <span style={{ color: "#818cf8", fontWeight: 600 }}>0.5s</span> ile
              başlar ve 4 denemede{" "}
              <span style={{ color: "#ec4899", fontWeight: 600 }}>15s</span>'ye
              kadar genişler
            </>
          )}
        </p>
      </div>

      {/* Dropdown Filtre Seçenekleri */}
      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          alignItems: "center",
          justifyContent: "center",
          gap: "0.75rem",
          marginBottom: "1.25rem",
          width: "100%",
        }}
      >
        {/* Bölge */}
        <div style={{ position: "relative" }}>
          <select
            value={region}
            onChange={(e) => setRegion(e.target.value as RegionFilter)}
            style={{
              backgroundColor: "rgba(17, 24, 39, 0.85)",
              color: "#e2e8f0",
              fontSize: "0.8125rem",
              padding: "0.5rem 2rem 0.5rem 1rem",
              borderRadius: "9999px",
              border: "1px solid rgba(255, 255, 255, 0.1)",
              backdropFilter: "blur(8px)",
              cursor: "pointer",
              outline: "none",
              appearance: "none",
              fontWeight: 500,
            }}
          >
            <option value="tr">Türkçe</option>
            <option value="global">Global</option>
          </select>
          <i
            className="fa-solid fa-chevron-down"
            style={{
              fontSize: "10px",
              color: "#818cf8",
              position: "absolute",
              right: "0.75rem",
              top: "50%",
              transform: "translateY(-50%)",
              pointerEvents: "none",
            }}
          />
        </div>

        {/* Oyun Modu Seçimi: Kısa / Uzun */}
        <div style={{ position: "relative" }}>
          <select
            value={gameMode}
            onChange={(e) => setGameMode(e.target.value as GameMode)}
            style={{
              backgroundColor: "rgba(17, 24, 39, 0.85)",
              color: "#e2e8f0",
              fontSize: "0.8125rem",
              padding: "0.5rem 2rem 0.5rem 1rem",
              borderRadius: "9999px",
              border: "1px solid rgba(255, 255, 255, 0.1)",
              backdropFilter: "blur(8px)",
              cursor: "pointer",
              outline: "none",
              appearance: "none",
              fontWeight: 500,
            }}
          >
            <option value="short">⚡ Kısa (3 Şarkı)</option>
            <option value="long">🎯 Uzun (Özel Sayı)</option>
          </select>
          <i
            className="fa-solid fa-chevron-down"
            style={{
              fontSize: "10px",
              color: "#818cf8",
              position: "absolute",
              right: "0.75rem",
              top: "50%",
              transform: "translateY(-50%)",
              pointerEvents: "none",
            }}
          />
        </div>

        {/* Uzun Mod seçildiğinde açılan Şarkı Sayısı Inputu */}
        {gameMode === "long" && (
          <div
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "0.5rem",
              padding: "0.25rem 0.75rem",
              borderRadius: "9999px",
              backgroundColor: "rgba(17, 24, 39, 0.85)",
              border: "1px solid rgba(99, 102, 241, 0.4)",
              backdropFilter: "blur(8px)",
              boxShadow: "0 0 15px rgba(99, 102, 241, 0.15)",
            }}
          >
            <span
              style={{
                fontSize: "0.8125rem",
                color: "#c7d2fe",
                fontWeight: 600,
              }}
            >
              Şarkı Sayısı:
            </span>
            <input
              type="number"
              min={1}
              max={maxSelectableSongs}
              value={songCount}
              onChange={(e) => {
                const val = parseInt(e.target.value, 10);
                if (isNaN(val)) {
                  setSongCount(1);
                } else {
                  setSongCount(Math.max(1, Math.min(maxSelectableSongs, val)));
                }
              }}
              style={{
                width: "3.75rem",
                backgroundColor: "rgba(31, 41, 55, 0.9)",
                color: "#ffffff",
                fontSize: "0.875rem",
                fontWeight: 800,
                textAlign: "center",
                padding: "0.25rem 0.25rem",
                borderRadius: "0.5rem",
                border: "1px solid rgba(99, 102, 241, 0.6)",
                outline: "none",
              }}
            />
          </div>
        )}

        {/* Tür */}
        {/* <div style={{ position: "relative" }}>
          <select
            value={genre}
            onChange={(e) => setGenre(e.target.value as GenreFilter)}
            style={{
              backgroundColor: "rgba(17, 24, 39, 0.85)",
              color: "#e2e8f0",
              fontSize: "0.8125rem",
              padding: "0.5rem 2rem 0.5rem 1rem",
              borderRadius: "9999px",
              border: "1px solid rgba(255, 255, 255, 0.1)",
              backdropFilter: "blur(8px)",
              cursor: "pointer",
              outline: "none",
              appearance: "none",
              fontWeight: 500,
            }}
          >
            <option value="all">Tüm türler</option>
            <option value="pop">Türkçe Pop & Rock</option>
            <option value="rap">Türkçe Rap / Hip-Hop</option>
            <option value="rock">Anadolu Rock & Klasikler</option>
          </select>
          <i
            className="fa-solid fa-chevron-down"
            style={{
              fontSize: "10px",
              color: "#818cf8",
              position: "absolute",
              right: "0.75rem",
              top: "50%",
              transform: "translateY(-50%)",
              pointerEvents: "none",
            }}
          />
        </div> */}

        {/* Dönem */}
        {/* <div style={{ position: "relative" }}>
          <select
            value={era}
            onChange={(e) => setEra(e.target.value as EraFilter)}
            style={{
              backgroundColor: "rgba(17, 24, 39, 0.85)",
              color: "#e2e8f0",
              fontSize: "0.8125rem",
              padding: "0.5rem 2rem 0.5rem 1rem",
              borderRadius: "9999px",
              border: "1px solid rgba(255, 255, 255, 0.1)",
              backdropFilter: "blur(8px)",
              cursor: "pointer",
              outline: "none",
              appearance: "none",
              fontWeight: 500,
            }}
          >
            <option value="all">Tüm dönemler</option>
            <option value="2020s">2020'ler (En Yeniler)</option>
            <option value="2010s">2010'lar</option>
            <option value="2000s">2000'ler & 90'lar</option>
          </select>
          <i
            className="fa-solid fa-chevron-down"
            style={{
              fontSize: "10px",
              color: "#818cf8",
              position: "absolute",
              right: "0.75rem",
              top: "50%",
              transform: "translateY(-50%)",
              pointerEvents: "none",
            }}
          />
        </div> */}
      </div>

      {/* Havuzdaki Şarkı Sayısı Göstergesi */}
      <p
        className="font-mono-num"
        style={{
          fontSize: "0.75rem",
          color: "#6b7280",
          marginBottom: "2.25rem",
        }}
      >
        {poolCount.toLocaleString("tr-TR")} şarkı bu havuzda bulunuyor.
      </p>

      {/* Başla Butonu */}
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          gap: "0.75rem",
          width: "100%",
          maxWidth: "20rem",
        }}
      >
        <button
          onClick={handleStart}
          disabled={isStartingGame}
          style={{
            width: "100%",
            height: "3.1rem",
            background: "linear-gradient(135deg, #6366f1 0%, #ec4899 100%)",
            color: "#ffffff",
            fontWeight: 800,
            fontSize: "1rem",
            borderRadius: "9999px",
            border: "none",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            gap: "0.5rem",
            cursor: isStartingGame ? "not-allowed" : "pointer",
            opacity: isStartingGame ? 0.75 : 1,
            boxShadow: "0 4px 20px rgba(99, 102, 241, 0.45)",
            transition: "all 200ms ease",
          }}
          onMouseEnter={(e) => {
            if (isStartingGame) return;
            e.currentTarget.style.transform = "translateY(-2px)";
            e.currentTarget.style.boxShadow =
              "0 6px 25px rgba(99, 102, 241, 0.6)";
          }}
          onMouseLeave={(e) => {
            e.currentTarget.style.transform = "translateY(0)";
            e.currentTarget.style.boxShadow =
              "0 4px 20px rgba(99, 102, 241, 0.45)";
          }}
        >
          <i
            className={isStartingGame ? "fa-solid fa-spinner fa-spin" : "fa-solid fa-play"}
            style={{ fontSize: "0.875rem" }}
          />
          <span>{isStartingGame ? "Oda Hazırlanıyor..." : "Başla"}</span>
        </button>

        {/* Odaya Katıl & Oda Kur Butonları (Giriş yapılı değilse de görünür) */}
        <div
          style={{
            display: "flex",
            gap: "0.625rem",
            width: "100%",
          }}
        >
          <button
            type="button"
            onClick={onJoinRoomClick}
            style={{
              flex: 1,
              height: "2.75rem",
              backgroundColor: "rgba(31, 41, 55, 0.85)",
              border: "1px solid rgba(255, 255, 255, 0.12)",
              color: "#e2e8f0",
              fontWeight: 700,
              fontSize: "0.875rem",
              borderRadius: "9999px",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              gap: "0.45rem",
              cursor: "pointer",
              transition: "all 180ms ease",
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.backgroundColor = "rgba(55, 65, 81, 0.9)";
              e.currentTarget.style.borderColor = "rgba(6, 182, 212, 0.5)";
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.backgroundColor = "rgba(31, 41, 55, 0.85)";
              e.currentTarget.style.borderColor = "rgba(255, 255, 255, 0.12)";
            }}
          >
            <i
              className="fa-solid fa-right-to-bracket"
              style={{ fontSize: "0.8125rem", color: "#22d3ee" }}
            />
            <span>Odaya Katıl</span>
          </button>

          <button
            type="button"
            onClick={onCreateRoomClick}
            style={{
              flex: 1,
              height: "2.75rem",
              backgroundColor: "rgba(31, 41, 55, 0.85)",
              border: "1px solid rgba(255, 255, 255, 0.12)",
              color: "#e2e8f0",
              fontWeight: 700,
              fontSize: "0.875rem",
              borderRadius: "9999px",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              gap: "0.45rem",
              cursor: "pointer",
              transition: "all 180ms ease",
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.backgroundColor = "rgba(55, 65, 81, 0.9)";
              e.currentTarget.style.borderColor = "rgba(129, 140, 248, 0.5)";
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.backgroundColor = "rgba(31, 41, 55, 0.85)";
              e.currentTarget.style.borderColor = "rgba(255, 255, 255, 0.12)";
            }}
          >
            <i
              className="fa-solid fa-users"
              style={{ fontSize: "0.8125rem", color: "#818cf8" }}
            />
            <span>Oda Kur</span>
          </button>
        </div>
      </div>
    </div>
  );
};
