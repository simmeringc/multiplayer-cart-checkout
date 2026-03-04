import { create } from "zustand";

interface PresenceState {
  onlineUserIds: string[];
  setOnlineUserIds: (ids: string[]) => void;
}

/** Teammates who currently have the app open, from Realtime presence. */
export const usePresenceStore = create<PresenceState>((set) => ({
  onlineUserIds: [],
  setOnlineUserIds: (ids) => set({ onlineUserIds: ids }),
}));
