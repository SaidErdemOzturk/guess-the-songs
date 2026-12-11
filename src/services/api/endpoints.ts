/**
 * Guess The Songs REST API Endpoints Haritası
 * Kurumsal Backend entegrasyonu için yapılandırılmıştır.
 */

export const ENDPOINTS = {
  // Şarkı kataloğu endpoint'leri
  SONGS: {
    BASE: '/api/v1/songs',
    SEARCH: '/api/v1/songs/search',
    RANDOM_POOL: '/api/v1/songs/random-pool',
    BY_ID: (id: number) => `/api/v1/songs/${id}`,
    POOL_STATS: '/api/v1/songs/stats',
    STREAM: (youtubeId: string) =>
      `/api/songs/stream/${encodeURIComponent(youtubeId)}`,
    SPOTIFY_PLAYLIST: (url: string, region: string = 'tr') =>
      `/api/songs/spotify-playlist?url=${encodeURIComponent(url)}&region=${encodeURIComponent(region)}`,
  },

  // Sanatçılar
  ARTISTS: {
    BASE: '/api/v1/artists',
    SONGS: (artistName: string) => `/api/v1/artists/${encodeURIComponent(artistName)}/songs`,
  },

  // Oyun oturumu ve tahmin akışı
  GAME: {
    CREATE_SESSION: '/api/v1/game/session',
    SUBMIT_GUESS: '/api/v1/game/guess',
    SKIP_ATTEMPT: '/api/v1/game/skip',
    STAGES: '/api/v1/game/stages',
    COMPLETE_SESSION: '/api/v1/game/complete',
  },

  // Liderlik tablosu
  LEADERBOARD: {
    TOP: '/api/v1/leaderboard',
    SUBMIT: '/api/v1/leaderboard/submit',
  },

  // Oda ve Çok Oyunculu Mod (RoomsController)
  ROOMS: {
    GET_ALL: '/api/rooms/getall',
    MY_ACTIVE: '/api/rooms/my-active',
    MY_HISTORY: '/api/rooms/my-history',
    GET_BY_CODE: '/api/rooms/getbycode',
    CREATE: '/api/rooms/create',
    UPDATE: '/api/rooms/update',
    JOIN: '/api/rooms/join',
    UPDATE_SCORE: '/api/rooms/updatescore',
    CHANGE_STATUS: '/api/rooms/changestatus',
    LEADERBOARD: '/api/rooms/leaderboard',
    SET_CURRENT_SONG: '/api/rooms/setcurrentsong',
    NEXT_ROUND: '/api/rooms/nextround',
    GET_CURRENT_SONG: '/api/rooms/currentsong',
    KICK: '/api/rooms/kick',
    LEAVE: '/api/rooms/leave',
  },

  // Kimlik Doğrulama ve Kullanıcılar (AuthController & UsersController)
  AUTH: {
    LOGIN: '/api/auth/login',
    REGISTER: '/api/auth/register',
    RESET_PASSWORD: '/api/auth/reset-password',
  },
  USERS: {
    GET_ALL: '/api/users/getall',
    GET_BY_ID: (id: number) => `/api/users/getuserbyid?id=${id}`,
    GET_BY_EMAIL: (email: string) => `/api/users/getuserdtobyemail?email=${encodeURIComponent(email)}`,
    GET_CLAIMS: (id: number) => `/api/users/getclaims?id=${id}`,
  },

  // Oda İçi Mesajlaşma (MessagesController)
  MESSAGES: {
    SEND: '/api/messages/send',
    GET_BY_ROOM: (roomCode: string) => `/api/messages/getbyroom?roomCode=${encodeURIComponent(roomCode)}`,
    GET_BY_CODE: (code: string) => `/api/messages/getbycode?code=${encodeURIComponent(code)}`,
    ROOM: (roomCode: string) => `/api/messages/room/${encodeURIComponent(roomCode)}`,
    CLEAR: (roomCode: string, hostId: string) => `/api/messages/clear?roomCode=${encodeURIComponent(roomCode)}&hostId=${encodeURIComponent(hostId)}`,
  },
} as const;

