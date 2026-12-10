import { env } from '@/config/env';
import { ENDPOINTS } from '@/services/api/endpoints';
import { resolveYouTubeId } from '@/services/audio/youtubeResolver';
import type { Song } from '@/types/song';

export type AudioProgressCallback = (currentSeconds: number, progressRatio: number) => void;

/**
 * Web Audio Service (Sadece Backend Stream - HTML5 <audio>):
 * - Tüm oyun içi ön-yükleme ve oynatma işlemleri Backend GET /api/songs/stream/{youtubeId} üzerinden yapılır.
 * - Oyun sırasında gizli YouTube IFrame Player API kesinlikle kullanılmaz.
 * - YouTube IFrame yalnızca şarkı bilindikten veya pes edildikten sonra YouTubeEmbed mini oynatıcısında gösterilir.
 * - Tarayıcı MediaSession metadata'sı maskelenerek mobil tarayıcı bildirim çubuğunda şarkı adı sızması engellenir.
 */
class WebAudioService {
  private audioEl: HTMLAudioElement | null = null;
  private pollTimerId: ReturnType<typeof setInterval> | null = null;
  private loadedSongKey: string | null = null;
  private isLoadedReady = false;
  private isPlaying = false;
  private globalVolume = 0.75;
  private isMuted = false;

  private clipStartSecond = 0;
  private targetDuration: number | null = null;
  private currentOnEnd?: () => void;
  private currentOnProgress?: AudioProgressCallback;

  private unplayableVideoIds = new Set<string>();
  private errorListeners = new Set<(videoId: string, errorCode: number) => void>();

  private emitPlaybackError(videoId: string, errorCode: number): void {
    if (videoId) {
      this.unplayableVideoIds.add(videoId);
    }
    this.errorListeners.forEach((listener) => {
      try {
        listener(videoId, errorCode);
      } catch (e) {
        console.error('[WebAudioService] Error listener failed:', e);
      }
    });
  }

  public isVideoUnplayable(videoId?: string): boolean {
    return Boolean(videoId && this.unplayableVideoIds.has(videoId));
  }

  public markVideoUnplayable(videoId: string): void {
    if (videoId) {
      this.unplayableVideoIds.add(videoId);
    }
  }

  private maskBrowserMediaSession(): void {
    try {
      if (
        typeof navigator !== 'undefined' &&
        'mediaSession' in navigator &&
        typeof MediaMetadata !== 'undefined'
      ) {
        navigator.mediaSession.metadata = new MediaMetadata({
          title: 'Şarkıyı Tahmin Et',
          artist: 'Gizli Parça',
        });
      }
    } catch {
      // ignore
    }
  }

  private buildStreamUrl(song: Song): string | null {
    if (song.audioUrl) {
      if (/^https?:\/\//i.test(song.audioUrl)) {
        return song.audioUrl;
      }
      if (env.apiBaseUrl) {
        const base = env.apiBaseUrl.replace(/\/+$/, '');
        const rel = song.audioUrl.startsWith('/') ? song.audioUrl : `/${song.audioUrl}`;
        return `${base}${rel}`;
      }
      return song.audioUrl;
    }
    const videoId = song.youtubeId || resolveYouTubeId(song);
    if (videoId && env.apiBaseUrl) {
      const base = env.apiBaseUrl.replace(/\/+$/, '');
      return `${base}${ENDPOINTS.SONGS.STREAM(videoId)}`;
    }
    if (song.previewUrl) {
      return song.previewUrl;
    }
    return null;
  }

  private getSongKey(song: Song): string {
    return String(song.youtubeId || resolveYouTubeId(song) || song.previewUrl || song.id);
  }

  private ensureAudioElement(): HTMLAudioElement | null {
    if (typeof window === 'undefined' || typeof Audio === 'undefined') return null;
    if (!this.audioEl) {
      this.audioEl = new Audio();
      this.audioEl.preload = 'auto';
      this.audioEl.crossOrigin = 'anonymous';
      this.audioEl.volume = this.globalVolume;
      this.audioEl.muted = this.isMuted;
    }
    return this.audioEl;
  }

  private clearPolling(): void {
    if (this.pollTimerId !== null) {
      clearInterval(this.pollTimerId);
      this.pollTimerId = null;
    }
  }

  private finishStreamClip(): void {
    this.clearPolling();
    this.isPlaying = false;
    this.targetDuration = null;
    this.currentOnEnd = undefined;
    this.currentOnProgress = undefined;
    if (this.audioEl) {
      try {
        this.audioEl.pause();
        this.audioEl.currentTime = this.clipStartSecond;
      } catch {
        // ignore
      }
    }
  }

  private startStreamProgressLoop(): void {
    this.clearPolling();
    this.pollTimerId = setInterval(() => {
      if (!this.isPlaying || !this.audioEl) {
        return;
      }

      const currentSec = Math.max(0, this.audioEl.currentTime - this.clipStartSecond);

      if (this.targetDuration !== null) {
        if (currentSec >= this.targetDuration || this.audioEl.ended) {
          this.currentOnProgress?.(this.targetDuration, 1);
          const endCb = this.currentOnEnd;
          this.finishStreamClip();
          endCb?.();
          return;
        }
        const ratio =
          this.targetDuration > 0 ? Math.min(1, currentSec / this.targetDuration) : 1;
        this.currentOnProgress?.(currentSec, ratio);
      } else {
        const total =
          this.audioEl.duration && Number.isFinite(this.audioEl.duration)
            ? this.audioEl.duration
            : 30;
        const ratio = Math.min(1, (currentSec % total) / total);
        this.currentOnProgress?.(currentSec, ratio);
        if (this.audioEl.ended) {
          const endCb = this.currentOnEnd;
          this.finishStreamClip();
          endCb?.();
        }
      }
    }, 50);
  }

  /**
   * Şarkıya gelindiği anda Backend /api/songs/stream/{youtubeId} kesitini ön-yükler.
   * Hazır olana kadar bekler (bu sırada UI'da loading spinner döner).
   */
  public async preloadSong(song: Song): Promise<boolean> {
    const videoId = song.youtubeId || resolveYouTubeId(song);
    const songKey = this.getSongKey(song);
    const audio = this.ensureAudioElement();
    const streamUrl = this.buildStreamUrl(song);

    if (!audio || !streamUrl) {
      if (videoId) {
        this.emitPlaybackError(videoId, 150);
      }
      return false;
    }

    if (this.loadedSongKey === songKey && this.isLoadedReady && audio.readyState >= 2) {
      return true;
    }

    this.isLoadedReady = false;
    this.loadedSongKey = songKey;

    console.log(
      `⬇️ [AUDIO ÖN-YÜKLEME BAŞLADI] "${song.artist} - ${song.title}" | URL: ${streamUrl}`
    );

    const loaded = await new Promise<boolean>((resolve) => {
      let settled = false;
      const done = (ok: boolean) => {
        if (settled) return;
        settled = true;
        clearTimeout(timeoutId);
        audio.removeEventListener('canplay', onReady);
        audio.removeEventListener('loadeddata', onReady);
        audio.removeEventListener('error', onError);
        resolve(ok);
      };

      const onReady = () => {
        this.isLoadedReady = true;
        console.log(
          `✅ [AUDIO ÖN-YÜKLEME TAMAM] "${song.artist} - ${song.title}" çalmaya hazır (BACKEND STREAM)`
        );
        done(true);
      };

      const onError = () => {
        console.warn(
          `⚠️ [AUDIO ÖN-YÜKLEME HATASI] "${song.artist} - ${song.title}" yüklenemedi | URL: ${streamUrl}`
        );
        done(false);
      };

      const timeoutId = setTimeout(() => {
        console.warn(
          `⏱️ [AUDIO ÖN-YÜKLEME ZAMAN AŞIMI] "${song.artist} - ${song.title}" | URL: ${streamUrl}`
        );
        done(false);
      }, 12000);

      audio.addEventListener('canplay', onReady);
      audio.addEventListener('loadeddata', onReady);
      audio.addEventListener('error', onError);

      try {
        audio.pause();
        audio.src = streamUrl;
        audio.load();
      } catch {
        done(false);
      }
    });

    if (!loaded && videoId) {
      this.emitPlaybackError(videoId, 150);
    }

    return loaded;
  }

  public isSongEmbedReady(song?: Song | null): boolean {
    if (!song) return false;
    const songKey = this.getSongKey(song);
    return this.loadedSongKey === songKey && this.isLoadedReady;
  }

  public async playSongClip(
    song: Song,
    durationInSeconds: number,
    onEnd?: () => void,
    onProgress?: AudioProgressCallback
  ): Promise<void> {
    this.stopCurrentAudio();
    this.clipStartSecond = Math.max(0, song.startSecond || 0);
    this.targetDuration = Math.max(0.1, durationInSeconds);
    this.currentOnEnd = onEnd;
    this.currentOnProgress = onProgress;
    this.isPlaying = true;
    this.currentOnProgress?.(0, 0);

    const videoId = song.youtubeId || resolveYouTubeId(song);
    const audio = this.ensureAudioElement();
    const streamUrl = this.buildStreamUrl(song);

    if (!audio || !streamUrl) {
      this.isPlaying = false;
      onEnd?.();
      if (videoId) {
        this.emitPlaybackError(videoId, 150);
      }
      return;
    }

    const songKey = this.getSongKey(song);

    console.log(
      `🔊 [AUDIO KAYNAK: BACKEND STREAM (HTML5 Audio)] "${song.artist} - ${song.title}" (${durationInSeconds}s) | URL: ${streamUrl}`
    );

    try {
      if (this.loadedSongKey !== songKey || !audio.src) {
        audio.src = streamUrl;
        this.loadedSongKey = songKey;
        this.isLoadedReady = false;
        audio.load();
      }
      audio.volume = this.globalVolume;
      audio.muted = this.isMuted;
      audio.currentTime = this.clipStartSecond;

      audio.onerror = () => {
        if (!this.isPlaying) return;
        console.warn(`⚠️ [WebAudioService] Stream oynatma hatası: ${streamUrl}`);
        this.finishStreamClip();
        onEnd?.();
        if (videoId) {
          this.emitPlaybackError(videoId, 150);
        }
      };

      await audio.play();
      this.isLoadedReady = true;
      this.maskBrowserMediaSession();
      this.startStreamProgressLoop();
    } catch (err) {
      console.warn('[WebAudioService] audio.play() hatası:', err);
      this.finishStreamClip();
      onEnd?.();
      if (videoId) {
        this.emitPlaybackError(videoId, 150);
      }
    }
  }

  public async playSongContinuous(
    song: Song,
    onProgress?: AudioProgressCallback
  ): Promise<void> {
    this.stopCurrentAudio();
    this.clipStartSecond = Math.max(0, song.startSecond || 0);
    this.targetDuration = null;
    this.currentOnEnd = undefined;
    this.currentOnProgress = onProgress;
    this.isPlaying = true;

    const videoId = song.youtubeId || resolveYouTubeId(song);
    const audio = this.ensureAudioElement();
    const streamUrl = this.buildStreamUrl(song);

    if (!audio || !streamUrl) {
      this.isPlaying = false;
      if (videoId) {
        this.emitPlaybackError(videoId, 150);
      }
      return;
    }

    const songKey = this.getSongKey(song);

    console.log(
      `🔊 [AUDIO KAYNAK: BACKEND STREAM (HTML5 Audio - SÜREKLİ)] "${song.artist} - ${song.title}" | URL: ${streamUrl}`
    );

    try {
      if (this.loadedSongKey !== songKey || !audio.src) {
        audio.src = streamUrl;
        this.loadedSongKey = songKey;
        this.isLoadedReady = false;
        audio.load();
      }
      audio.volume = this.globalVolume;
      audio.muted = this.isMuted;
      audio.currentTime = this.clipStartSecond;

      audio.onerror = () => {
        if (!this.isPlaying) return;
        const playedSec = Math.max(0, audio.currentTime - this.clipStartSecond);
        if (playedSec >= 10) {
          // Kesit sonuna ulaşıldı, normal bitiş olarak kabul et
          this.finishStreamClip();
          return;
        }
        this.finishStreamClip();
        if (videoId) {
          this.emitPlaybackError(videoId, 150);
        }
      };

      await audio.play();
      this.isLoadedReady = true;
      this.maskBrowserMediaSession();
      this.startStreamProgressLoop();
    } catch (err) {
      console.warn('[WebAudioService] continuous audio.play() hatası:', err);
      this.finishStreamClip();
      if (videoId) {
        this.emitPlaybackError(videoId, 150);
      }
    }
  }

  public pauseAudio(): void {
    this.clearPolling();
    this.isPlaying = false;
    if (this.audioEl) {
      try {
        this.audioEl.pause();
      } catch {
        // ignore
      }
    }
  }

  public async resumeAudio(onProgress?: AudioProgressCallback): Promise<void> {
    if (onProgress) {
      this.currentOnProgress = onProgress;
    }
    if (!this.audioEl) {
      this.isPlaying = false;
      return;
    }
    this.isPlaying = true;
    try {
      await this.audioEl.play();
      this.maskBrowserMediaSession();
      this.startStreamProgressLoop();
    } catch {
      this.isPlaying = false;
    }
  }

  public stopCurrentAudio(): void {
    this.clearPolling();
    this.isPlaying = false;
    this.targetDuration = null;
    this.currentOnEnd = undefined;
    this.currentOnProgress = undefined;
    if (this.audioEl) {
      try {
        this.audioEl.onerror = null;
        this.audioEl.pause();
        this.audioEl.currentTime = this.clipStartSecond;
      } catch {
        // ignore
      }
    }
  }

  public getIsPlaying(): boolean {
    return this.isPlaying;
  }

  public setVolume(volume: number): void {
    this.globalVolume = Math.max(0, Math.min(1, volume));
    if (this.audioEl) {
      this.audioEl.volume = this.globalVolume;
    }
    if (this.globalVolume === 0) {
      this.isMuted = true;
    }
  }

  public getVolume(): number {
    return this.globalVolume;
  }

  public toggleMute(): boolean {
    this.isMuted = !this.isMuted;
    if (this.audioEl) {
      this.audioEl.muted = this.isMuted;
    }
    return this.isMuted;
  }

  public getIsMuted(): boolean {
    return this.isMuted;
  }

  public onPlaybackError(listener: (videoId: string, errorCode: number) => void): () => void {
    this.errorListeners.add(listener);
    return () => {
      this.errorListeners.delete(listener);
    };
  }
}

export const webAudioService = new WebAudioService();
