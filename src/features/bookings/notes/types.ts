export type BookingNote = {
  content: string;
  version: number;
  updatedAt: string | null;
  updatedBy: {
    id: string;
    name: string;
  } | null;
};

export type BookingNoteApiResult = {
  note: BookingNote;
  channelName: string;
};

export type BookingViewer = {
  id: string;
  name: string;
};

export type PresenceMembers = {
  each: (callback: (member: unknown) => void) => void;
  me?: {
    id: string;
  };
};

export type ClientEventMetadata = {
  user_id?: string;
};

export type TriggerableChannel = {
  trigger: (eventName: string, data: Record<string, unknown>) => boolean;
};

export type ApiEnvelope = {
  data?: {
    note?: BookingNote;
    channelName?: string;
  };
  error?: {
    message?: string;
    code?: string;
  };
};
