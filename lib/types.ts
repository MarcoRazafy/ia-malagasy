export type Role = "user" | "assistant";
export type ToolMode = "chat" | "web" | "image";
export type ThemeMode = "light" | "dark" | "system";

export interface Attachment {
  id: string;
  name: string;
  type: string;
  size: number;
  dataUrl?: string;
  extractedText?: string;
  status?: "ready" | "processing" | "error";
}

export interface SourceLink {
  title: string;
  url: string;
}

export interface ChatMessage {
  id: string;
  role: Role;
  content: string;
  createdAt: number;
  attachments?: Attachment[];
  images?: string[];
  sources?: SourceLink[];
  pending?: boolean;
  error?: boolean;
}

export interface Conversation {
  id: string;
  title: string;
  messages: ChatMessage[];
  createdAt: number;
  updatedAt: number;
}

export interface AppSettings {
  model: string;
  temperature: number;
  theme: ThemeMode;
  autoSpeak: boolean;
  detailedAnswers: boolean;
}
