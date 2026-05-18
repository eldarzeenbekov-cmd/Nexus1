export interface Profile {
  id: string;
  username: string;
  full_name: string;
  avatar: string;
  bio: string;
  status: "online" | "away" | "offline";
  custom_status: string;
  created_at: string;
}

export interface Channel {
  id: string;
  type: "dm" | "group" | "supergroup";
  name: string | null;
  avatar: string;
  description: string;
  created_by: string;
  created_at: string;
  // joined fields
  members?: Profile[];
  last_message?: Message | null;
  unread_count?: number;
  partner?: Profile; // for DMs
  topics?: Topic[];
}

export interface Topic {
  id: string;
  channel_id: string;
  name: string;
  icon: string;
  created_at: string;
}

export interface Message {
  id: string;
  channel_id: string;
  topic_id: string | null;
  sender_id: string;
  type: "text" | "voice" | "file" | "image" | "video";
  content: string;
  file_url: string | null;
  file_name: string | null;
  file_size: string | null;
  file_type: string | null;
  audio_url: string | null;
  duration: number | null;
  reply_to: string | null;
  edited: boolean;
  created_at: string;
  // joined
  sender?: Profile;
  reactions?: Reaction[];
  reply_message?: Message | null;
}

export interface Reaction {
  id: string;
  message_id: string;
  user_id: string;
  emoji: string;
  created_at: string;
  user?: Profile;
}

export interface Contact {
  id: string;
  user_id: string;
  contact_id: string;
  created_at: string;
  contact?: Profile;
}
