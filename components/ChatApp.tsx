"use client";

import {
  AlertCircle,
  Check,
  ChevronDown,
  CircleStop,
  Copy,
  Download,
  ExternalLink,
  FileImage,
  FileText,
  Globe2,
  ImagePlus,
  Info,
  Leaf,
  Menu,
  MessageSquareText,
  Mic,
  Monitor,
  Moon,
  MoreHorizontal,
  PanelLeftClose,
  Paperclip,
  Plus,
  RefreshCcw,
  Search,
  Send,
  Settings,
  ShieldCheck,
  Sparkles,
  Sun,
  ThumbsDown,
  ThumbsUp,
  Trash2,
  Volume2,
  WandSparkles,
  Wifi,
  WifiOff,
  X,
} from "lucide-react";
import Image from "next/image";
import {
  ChangeEvent,
  KeyboardEvent,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { MarkdownMessage } from "@/components/MarkdownMessage";
import type {
  AppSettings,
  Attachment,
  ChatMessage,
  Conversation,
  SourceLink,
  ThemeMode,
  ToolMode,
} from "@/lib/types";

const STORAGE_KEY = "ia-malagasy-conversations-v1";
const SETTINGS_KEY = "ia-malagasy-settings-v1";

const DEFAULT_SETTINGS: AppSettings = {
  model: "mistral-small-latest",
  temperature: 0.25,
  theme: "system",
  autoSpeak: false,
  detailedAnswers: true,
};

const SUGGESTIONS = [
  {
    eyebrow: "Kolontsaina",
    title: "Hazavao ny hevitry ny fihavanana",
    prompt:
      "Hazavao amin'ny fomba tsotra ny atao hoe fihavanana, ary omeo ohatra amin'ny fiainana andavanandro.",
    icon: Leaf,
  },
  {
    eyebrow: "Fiteny",
    title: "Hanatsara lahatsoratra malagasy",
    prompt:
      "Ampio aho hanoratra taratasy fangatahana asa amin'ny teny malagasy manara-penitra.",
    icon: FileText,
  },
  {
    eyebrow: "Tantara",
    title: "Hahalala ny Rovan'Antananarivo",
    prompt:
      "Tantarao amiko amin'ny teny tsotra ny tantaran'ny Rovan'Antananarivo ary mariho izay mila fanamarinana.",
    icon: ShieldCheck,
  },
  {
    eyebrow: "Sary",
    title: "Hamorona tontolo malagasy",
    prompt:
      "Mamoròna sary fanoharana kanto momba ny tanimbary amin'ny maraina eto Madagasikara.",
    icon: ImagePlus,
    mode: "image" as ToolMode,
  },
];

const MODELS = [
  {
    value: "mistral-small-latest",
    label: "Mistral Small",
    note: "Haingana sy mahomby",
  },
  {
    value: "mistral-medium-latest",
    label: "Mistral Medium",
    note: "Mandanjalanja tsara",
  },
  {
    value: "mistral-large-latest",
    label: "Mistral Large",
    note: "Valiny lalina kokoa",
  },
];

const uid = () =>
  typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(16).slice(2)}`;

function titleFrom(text: string) {
  const clean = text.replace(/\s+/g, " ").trim();
  if (!clean) return "Resaka vaovao";
  return clean.length > 42 ? `${clean.slice(0, 42)}…` : clean;
}

function stripMarkdown(text: string) {
  return text
    .replace(/```[\s\S]*?```/g, " fehezan-kaody ")
    .replace(/[`*_>#\[\]()~-]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function fileToDataUrl(file: File) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
}

function persistableConversations(conversations: Conversation[]) {
  return conversations.map((conversation) => ({
    ...conversation,
    messages: conversation.messages.map((message) => ({
      ...message,
      pending: false,
      attachments: message.attachments?.map(({ dataUrl: _dataUrl, ...attachment }) =>
        attachment,
      ),
    })),
  }));
}

function BrandMark({ compact = false }: { compact?: boolean }) {
  return (
    <div className={`brand ${compact ? "brand-compact" : ""}`}>
      <span className="brand-mark" aria-hidden="true">
        <span>IA</span>
      </span>
      {!compact && (
        <span className="brand-copy">
          <strong>IA Malagasy</strong>
          <small>Fahalalana amin&apos;ny fitenintsika</small>
        </span>
      )}
    </div>
  );
}

function LoadingSeed() {
  return (
    <span className="loading-seed" role="status" aria-label="Mamaly ny IA">
      <span />
      <span />
      <span />
    </span>
  );
}

function ThemeIcon({ theme }: { theme: ThemeMode }) {
  if (theme === "light") return <Sun size={18} />;
  if (theme === "dark") return <Moon size={18} />;
  return <Monitor size={18} />;
}

function MessageActions({
  message,
  onSpeak,
  onRegenerate,
}: {
  message: ChatMessage;
  onSpeak: (message: ChatMessage) => void;
  onRegenerate: () => void;
}) {
  const [copied, setCopied] = useState(false);
  const [feedback, setFeedback] = useState<"up" | "down" | null>(null);

  const copy = async () => {
    await navigator.clipboard.writeText(message.content);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1400);
  };

  return (
    <div className="message-actions" aria-label="Fitaovana valiny">
      <button className="icon-btn action-btn" onClick={copy} aria-label="Adika">
        {copied ? <Check size={16} /> : <Copy size={16} />}
      </button>
      <button
        className="icon-btn action-btn"
        onClick={() => onSpeak(message)}
        aria-label="Vakio amin'ny feo"
      >
        <Volume2 size={16} />
      </button>
      <button
        className={`icon-btn action-btn ${feedback === "up" ? "selected" : ""}`}
        onClick={() => setFeedback(feedback === "up" ? null : "up")}
        aria-label="Valiny tsara"
      >
        <ThumbsUp size={16} />
      </button>
      <button
        className={`icon-btn action-btn ${feedback === "down" ? "selected" : ""}`}
        onClick={() => setFeedback(feedback === "down" ? null : "down")}
        aria-label="Valiny mila fanatsarana"
      >
        <ThumbsDown size={16} />
      </button>
      <button
        className="icon-btn action-btn"
        onClick={onRegenerate}
        aria-label="Avereno ny valiny"
      >
        <RefreshCcw size={16} />
      </button>
    </div>
  );
}

function SettingsDialog({
  open,
  settings,
  configured,
  onChange,
  onClose,
  onClear,
}: {
  open: boolean;
  settings: AppSettings;
  configured: boolean;
  onChange: (settings: AppSettings) => void;
  onClose: () => void;
  onClear: () => void;
}) {
  const dialogRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: globalThis.KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    window.setTimeout(() => dialogRef.current?.focus(), 0);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="modal-backdrop" role="presentation" onMouseDown={onClose}>
      <div
        className="settings-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="settings-title"
        onMouseDown={(event) => event.stopPropagation()}
        tabIndex={-1}
        ref={dialogRef}
      >
        <div className="dialog-header">
          <div>
            <span className="section-kicker">Fanarahana manokana</span>
            <h2 id="settings-title">Fikirana</h2>
          </div>
          <button className="icon-btn" onClick={onClose} aria-label="Hidio">
            <X size={20} />
          </button>
        </div>

        <div className={`api-card ${configured ? "connected" : "demo"}`}>
          <span className="api-icon">
            {configured ? <Wifi size={20} /> : <WifiOff size={20} />}
          </span>
          <div>
            <strong>{configured ? "Mifandray amin'ny Mistral" : "Fomba andrana"}</strong>
            <p>
              {configured
                ? "Voatahiry ao amin'ny serveur ny lakile, fa tsy alefa amin'ny navigateur."
                : "Ampidiro ao amin'ny .env.local ny MISTRAL_API_KEY mba hampandeha ny IA."}
            </p>
          </div>
        </div>

        <div className="settings-section">
          <label htmlFor="model-select">Modely Mistral</label>
          <div className="select-wrap">
            <select
              id="model-select"
              value={settings.model}
              onChange={(event) => onChange({ ...settings, model: event.target.value })}
            >
              {!MODELS.some((model) => model.value === settings.model) && (
                <option value={settings.model}>{settings.model} — Modely manokana</option>
              )}
              {MODELS.map((model) => (
                <option key={model.value} value={model.value}>
                  {model.label} — {model.note}
                </option>
              ))}
            </select>
            <ChevronDown size={18} aria-hidden="true" />
          </div>
        </div>

        <fieldset className="settings-section">
          <legend>Endrika</legend>
          <div className="theme-grid">
            {(["light", "dark", "system"] as ThemeMode[]).map((theme) => (
              <button
                key={theme}
                className={`theme-option ${settings.theme === theme ? "active" : ""}`}
                onClick={() => onChange({ ...settings, theme })}
                aria-pressed={settings.theme === theme}
              >
                <ThemeIcon theme={theme} />
                <span>
                  {theme === "light" ? "Mazava" : theme === "dark" ? "Maizina" : "Rafitra"}
                </span>
              </button>
            ))}
          </div>
        </fieldset>

        <div className="settings-section slider-row">
          <div>
            <label htmlFor="temperature">Famoronana</label>
            <small>Marina kokoa ←→ Mamorona kokoa</small>
          </div>
          <output>{settings.temperature.toFixed(2)}</output>
          <input
            id="temperature"
            type="range"
            min="0"
            max="0.8"
            step="0.05"
            value={settings.temperature}
            onChange={(event) =>
              onChange({ ...settings, temperature: Number(event.target.value) })
            }
          />
        </div>

        <label className="toggle-row">
          <span>
            <strong>Valiny feno</strong>
            <small>Fanazavana voarafitra sy misy antsipiriany</small>
          </span>
          <input
            type="checkbox"
            checked={settings.detailedAnswers}
            onChange={(event) =>
              onChange({ ...settings, detailedAnswers: event.target.checked })
            }
          />
          <span className="toggle" aria-hidden="true" />
        </label>

        <label className="toggle-row">
          <span>
            <strong>Vakio ho azy</strong>
            <small>Vakio amin'ny feon'ny fitaovana ny valiny</small>
          </span>
          <input
            type="checkbox"
            checked={settings.autoSpeak}
            onChange={(event) =>
              onChange({ ...settings, autoSpeak: event.target.checked })
            }
          />
          <span className="toggle" aria-hidden="true" />
        </label>

        <div className="quality-note">
          <Info size={18} />
          <p>
            Tsy misy IA mahafehy 100% ny fiteny rehetra. IA Malagasy dia manondro ny
            fisalasalany ary mamporisika fanamarinana amin'ny mpahay teny sy ny tompon'ny
            kolontsaina.
          </p>
        </div>

        <div className="dialog-footer">
          <button className="danger-link" onClick={onClear}>
            <Trash2 size={17} />
            Fafao ny resaka rehetra
          </button>
          <button className="primary-btn" onClick={onClose}>
            Vita
          </button>
        </div>
      </div>
    </div>
  );
}

export function ChatApp() {
  const [hydrated, setHydrated] = useState(false);
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [activeId, setActiveId] = useState("");
  const [input, setInput] = useState("");
  const [toolMode, setToolMode] = useState<ToolMode>("chat");
  const [attachments, setAttachments] = useState<Attachment[]>([]);
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS);
  const [configured, setConfigured] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileSidebar, setMobileSidebar] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [generating, setGenerating] = useState(false);
  const [recording, setRecording] = useState(false);
  const [processingFile, setProcessingFile] = useState(false);
  const [toast, setToast] = useState("");
  const [openMenu, setOpenMenu] = useState<string | null>(null);

  const scrollRef = useRef<HTMLDivElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const abortRef = useRef<AbortController | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const toastTimerRef = useRef<number | null>(null);

  const activeConversation = useMemo(
    () => conversations.find((conversation) => conversation.id === activeId),
    [activeId, conversations],
  );

  const filteredConversations = useMemo(() => {
    const query = searchQuery.trim().toLocaleLowerCase();
    if (!query) return conversations;
    return conversations.filter((conversation) =>
      `${conversation.title} ${conversation.messages.map((message) => message.content).join(" ")}`
        .toLocaleLowerCase()
        .includes(query),
    );
  }, [conversations, searchQuery]);

  const showToast = useCallback((message: string) => {
    setToast(message);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(""), 3200);
  }, []);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      const savedSettings = localStorage.getItem(SETTINGS_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as Conversation[];
        setConversations(parsed);
        if (parsed[0]) setActiveId(parsed[0].id);
      }
      if (savedSettings) {
        setSettings({ ...DEFAULT_SETTINGS, ...(JSON.parse(savedSettings) as AppSettings) });
      }
    } catch {
      localStorage.removeItem(STORAGE_KEY);
    } finally {
      setHydrated(true);
    }

    fetch("/api/status", { cache: "no-store" })
      .then((response) => response.json())
      .then((data: { configured?: boolean; chatModel?: string }) => {
        setConfigured(Boolean(data.configured));
        if (!localStorage.getItem(SETTINGS_KEY) && data.chatModel) {
          setSettings((current) => ({ ...current, model: data.chatModel as string }));
        }
      })
      .catch(() => setConfigured(false));
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify(persistableConversations(conversations)),
      );
    } catch {
      showToast("Feno ny toerana fitahirizana resaka amin'ity navigateur ity.");
    }
  }, [conversations, hydrated, showToast]);

  useEffect(() => {
    if (!hydrated) return;
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
    const root = document.documentElement;
    const preferredDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
    const resolved = settings.theme === "system" ? (preferredDark ? "dark" : "light") : settings.theme;
    root.dataset.theme = resolved;
  }, [hydrated, settings]);

  useEffect(() => {
    const container = scrollRef.current;
    if (!container) return;
    container.scrollTo({ top: container.scrollHeight, behavior: generating ? "smooth" : "auto" });
  }, [activeConversation?.messages, generating]);

  useEffect(() => {
    const textarea = textareaRef.current;
    if (!textarea) return;
    textarea.style.height = "0px";
    textarea.style.height = `${Math.min(textarea.scrollHeight, 180)}px`;
  }, [input]);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
      window.speechSynthesis?.cancel();
    };
  }, []);

  const updateMessage = useCallback(
    (conversationId: string, messageId: string, patch: Partial<ChatMessage>) => {
      setConversations((current) =>
        current.map((conversation) =>
          conversation.id === conversationId
            ? {
                ...conversation,
                updatedAt: Date.now(),
                messages: conversation.messages.map((message) =>
                  message.id === messageId ? { ...message, ...patch } : message,
                ),
              }
            : conversation,
        ),
      );
    },
    [],
  );

  const appendMessageText = useCallback(
    (conversationId: string, messageId: string, chunk: string) => {
      setConversations((current) =>
        current.map((conversation) =>
          conversation.id === conversationId
            ? {
                ...conversation,
                updatedAt: Date.now(),
                messages: conversation.messages.map((message) =>
                  message.id === messageId
                    ? { ...message, content: `${message.content}${chunk}` }
                    : message,
                ),
              }
            : conversation,
        ),
      );
    },
    [],
  );

  const speak = useCallback(
    (message: ChatMessage) => {
      if (!("speechSynthesis" in window)) {
        showToast("Tsy tohanan'ity navigateur ity ny famakiana amin'ny feo.");
        return;
      }
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(stripMarkdown(message.content));
      const voices = window.speechSynthesis.getVoices();
      const malagasyVoice = voices.find((voice) => voice.lang.toLowerCase().startsWith("mg"));
      const fallbackVoice = voices.find((voice) => voice.lang.toLowerCase().startsWith("fr"));
      if (malagasyVoice) {
        utterance.voice = malagasyVoice;
        utterance.lang = malagasyVoice.lang;
      } else {
        if (fallbackVoice) utterance.voice = fallbackVoice;
        utterance.lang = "mg-MG";
        showToast("Tsy misy feo malagasy amin'ny fitaovana; mety tsy ho lavorary ny fanononana.");
      }
      utterance.rate = 0.96;
      window.speechSynthesis.speak(utterance);
    },
    [showToast],
  );

  const createConversationWithMessages = useCallback(
    (conversationId: string, title: string, messages: ChatMessage[]) => {
      const now = Date.now();
      setConversations((current) => {
        const existing = current.find((conversation) => conversation.id === conversationId);
        const next: Conversation = existing
          ? { ...existing, title: existing.title || title, messages, updatedAt: now }
          : { id: conversationId, title, messages, createdAt: now, updatedAt: now };
        return [next, ...current.filter((conversation) => conversation.id !== conversationId)];
      });
    },
    [],
  );

  const sendMessage = useCallback(
    async (explicitText?: string, explicitMode?: ToolMode) => {
      const text = (explicitText ?? input).trim();
      const selectedAttachments = explicitText ? [] : attachments;
      const mode = explicitMode ?? toolMode;
      if ((!text && !selectedAttachments.length) || generating) return;

      const conversationId = activeId || uid();
      const previousMessages =
        conversations.find((conversation) => conversation.id === conversationId)?.messages ?? [];
      const userMessage: ChatMessage = {
        id: uid(),
        role: "user",
        content: text || "Diniho ity rakitra ity.",
        createdAt: Date.now(),
        attachments: selectedAttachments.length ? selectedAttachments : undefined,
      };
      const assistantMessage: ChatMessage = {
        id: uid(),
        role: "assistant",
        content: "",
        createdAt: Date.now() + 1,
        pending: true,
      };
      const requestMessages = [...previousMessages, userMessage];

      setActiveId(conversationId);
      createConversationWithMessages(conversationId, titleFrom(userMessage.content), [
        ...requestMessages,
        assistantMessage,
      ]);
      setInput("");
      setAttachments([]);
      setGenerating(true);
      setMobileSidebar(false);

      const controller = new AbortController();
      abortRef.current = controller;

      try {
        if (mode === "image") {
          const response = await fetch("/api/image", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ prompt: userMessage.content }),
            signal: controller.signal,
          });
          const data = (await response.json()) as {
            error?: string;
            text?: string;
            images?: string[];
          };
          if (!response.ok) throw new Error(data.error ?? "Tsy voaforona ny sary.");
          updateMessage(conversationId, assistantMessage.id, {
            content: data.text || "Ity ny sary noforonina araka ny fangatahanao.",
            images: data.images,
            pending: false,
          });
          return;
        }

        const response = await fetch("/api/chat", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            messages: requestMessages,
            mode,
            model: settings.model,
            temperature: settings.temperature,
            detailedAnswers: settings.detailedAnswers,
          }),
          signal: controller.signal,
        });

        const contentType = response.headers.get("content-type") ?? "";
        if (contentType.includes("application/json")) {
          const data = (await response.json()) as {
            error?: string;
            text?: string;
            sources?: SourceLink[];
          };
          if (!response.ok) throw new Error(data.error ?? "Tsy nahazo valiny.");
          updateMessage(conversationId, assistantMessage.id, {
            content: data.text || "Tsy nisy lahatsoratra naverina.",
            sources: data.sources,
            pending: false,
          });
          if (settings.autoSpeak && data.text) {
            speak({ ...assistantMessage, content: data.text, pending: false });
          }
          return;
        }

        if (!response.ok || !response.body) {
          throw new Error("Tsy afaka mifandray amin'ny IA.");
        }

        const reader = response.body.getReader();
        const decoder = new TextDecoder();
        let completeText = "";
        while (true) {
          const { value, done } = await reader.read();
          if (done) break;
          const chunk = decoder.decode(value, { stream: true });
          completeText += chunk;
          appendMessageText(conversationId, assistantMessage.id, chunk);
        }
        updateMessage(conversationId, assistantMessage.id, { pending: false });
        if (settings.autoSpeak && completeText) {
          speak({ ...assistantMessage, content: completeText, pending: false });
        }
      } catch (error) {
        if (controller.signal.aborted) {
          updateMessage(conversationId, assistantMessage.id, {
            pending: false,
            content: "_Najanona ny valiny._",
          });
        } else {
          const message = error instanceof Error ? error.message : "Nisy olana tsy fantatra.";
          updateMessage(conversationId, assistantMessage.id, {
            pending: false,
            error: true,
            content: message,
          });
          showToast(message);
        }
      } finally {
        setGenerating(false);
        abortRef.current = null;
      }
    },
    [
      activeId,
      appendMessageText,
      attachments,
      conversations,
      createConversationWithMessages,
      generating,
      input,
      settings,
      showToast,
      speak,
      toolMode,
      updateMessage,
    ],
  );

  const regenerate = useCallback(() => {
    if (!activeConversation || generating) return;
    const messages = [...activeConversation.messages];
    const lastAssistantIndex = messages.map((message) => message.role).lastIndexOf("assistant");
    if (lastAssistantIndex < 0) return;
    const previousUser = [...messages.slice(0, lastAssistantIndex)]
      .reverse()
      .find((message) => message.role === "user");
    if (!previousUser) return;

    setConversations((current) =>
      current.map((conversation) =>
        conversation.id === activeConversation.id
          ? { ...conversation, messages: messages.slice(0, lastAssistantIndex - 1) }
          : conversation,
      ),
    );
    setInput(previousUser.content);
    window.setTimeout(() => textareaRef.current?.focus(), 0);
  }, [activeConversation, generating]);

  const stopGeneration = () => {
    abortRef.current?.abort();
  };

  const startNewConversation = () => {
    if (generating) abortRef.current?.abort();
    setActiveId("");
    setInput("");
    setAttachments([]);
    setToolMode("chat");
    setMobileSidebar(false);
    window.setTimeout(() => textareaRef.current?.focus(), 0);
  };

  const deleteConversation = (id: string) => {
    setConversations((current) => current.filter((conversation) => conversation.id !== id));
    if (activeId === id) setActiveId("");
    setOpenMenu(null);
  };

  const renameConversation = (conversation: Conversation) => {
    const nextTitle = window.prompt("Anarana vaovao", conversation.title)?.trim();
    if (!nextTitle) return;
    setConversations((current) =>
      current.map((item) =>
        item.id === conversation.id ? { ...item, title: nextTitle } : item,
      ),
    );
    setOpenMenu(null);
  };

  const exportConversation = () => {
    if (!activeConversation) return;
    const markdown = `# ${activeConversation.title}\n\n${activeConversation.messages
      .map(
        (message) =>
          `## ${message.role === "user" ? "Mpampiasa" : "IA Malagasy"}\n\n${message.content}`,
      )
      .join("\n\n")}`;
    const blob = new Blob([markdown], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `${activeConversation.title.replace(/[^a-zA-Z0-9À-ÿ-]+/g, "-")}.md`;
    anchor.click();
    URL.revokeObjectURL(url);
  };

  const clearAll = () => {
    if (!window.confirm("Hofafana tanteraka ve ny resaka rehetra?")) return;
    setConversations([]);
    setActiveId("");
    setSettingsOpen(false);
  };

  const handleFiles = async (event: ChangeEvent<HTMLInputElement>) => {
    const files = [...(event.target.files ?? [])].slice(0, 4);
    event.target.value = "";
    if (!files.length) return;
    setProcessingFile(true);

    for (const file of files) {
      if (file.size > 8_000_000) {
        showToast(`${file.name}: mihoatra ny 8 Mo ilay rakitra.`);
        continue;
      }

      const attachmentId = uid();
      const base: Attachment = {
        id: attachmentId,
        name: file.name,
        type: file.type || "application/octet-stream",
        size: file.size,
        status: "processing",
      };
      setAttachments((current) => [...current, base]);

      try {
        const isText =
          file.type.startsWith("text/") || /\.(md|txt|csv|json|js|ts|tsx|jsx)$/i.test(file.name);
        if (isText) {
          const extractedText = (await file.text()).slice(0, 60000);
          setAttachments((current) =>
            current.map((item) =>
              item.id === attachmentId ? { ...item, extractedText, status: "ready" } : item,
            ),
          );
          continue;
        }

        const dataUrl = await fileToDataUrl(file);
        if (file.type.startsWith("image/")) {
          setAttachments((current) =>
            current.map((item) =>
              item.id === attachmentId ? { ...item, dataUrl, status: "ready" } : item,
            ),
          );
          continue;
        }

        const response = await fetch("/api/ocr", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ dataUrl, mimeType: file.type, name: file.name }),
        });
        const data = (await response.json()) as { text?: string; error?: string };
        if (!response.ok) throw new Error(data.error ?? "Tsy voavaky ilay rakitra.");
        setAttachments((current) =>
          current.map((item) =>
            item.id === attachmentId
              ? { ...item, extractedText: data.text, status: "ready" }
              : item,
          ),
        );
      } catch (error) {
        const message = error instanceof Error ? error.message : "Tsy voavaky ilay rakitra.";
        setAttachments((current) =>
          current.map((item) =>
            item.id === attachmentId ? { ...item, status: "error" } : item,
          ),
        );
        showToast(message);
      }
    }
    setProcessingFile(false);
  };

  const transcribeAudio = async (blob: Blob) => {
    setProcessingFile(true);
    try {
      const form = new FormData();
      form.append("audio", blob, "feon-kira.webm");
      const response = await fetch("/api/transcribe", { method: "POST", body: form });
      const data = (await response.json()) as { text?: string; error?: string };
      if (!response.ok) throw new Error(data.error ?? "Tsy voadika ny feo.");
      setInput((current) => `${current}${current ? " " : ""}${data.text ?? ""}`);
      window.setTimeout(() => textareaRef.current?.focus(), 0);
    } catch (error) {
      showToast(error instanceof Error ? error.message : "Tsy voadika ny feo.");
    } finally {
      setProcessingFile(false);
    }
  };

  const toggleRecording = async () => {
    if (recording) {
      recorderRef.current?.stop();
      recorderRef.current?.stream.getTracks().forEach((track) => track.stop());
      setRecording(false);
      return;
    }

    if (!navigator.mediaDevices?.getUserMedia) {
      showToast("Tsy tohanan'ity navigateur ity ny mikrô.");
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      chunksRef.current = [];
      recorder.ondataavailable = (event) => {
        if (event.data.size) chunksRef.current.push(event.data);
      };
      recorder.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: recorder.mimeType || "audio/webm" });
        void transcribeAudio(blob);
      };
      recorderRef.current = recorder;
      recorder.start();
      setRecording(true);
    } catch {
      showToast("Tsy nahazo alalana hampiasa ny mikrô.");
    }
  };

  const onComposerKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      void sendMessage();
    }
  };

  const chooseSuggestion = (prompt: string, mode?: ToolMode) => {
    setInput(prompt);
    if (mode) setToolMode(mode);
    window.setTimeout(() => textareaRef.current?.focus(), 0);
  };

  if (!hydrated) {
    return (
      <main className="app-loading">
        <BrandMark />
        <LoadingSeed />
        <p>Manomana ny sehatra…</p>
      </main>
    );
  }

  return (
    <main className={`app-shell ${sidebarCollapsed ? "sidebar-is-collapsed" : ""}`}>
      <a className="skip-link" href="#chat-main">
        Mankanesa mivantana amin'ny resaka
      </a>
      <aside
        className={`sidebar ${mobileSidebar ? "mobile-open" : ""}`}
        aria-label="Resaka"
      >
        <div className="sidebar-top">
          <BrandMark compact={sidebarCollapsed} />
          <button
            className="icon-btn collapse-btn"
            onClick={() => setSidebarCollapsed((value) => !value)}
            aria-label={sidebarCollapsed ? "Sokafy ny sisiny" : "Akombony ny sisiny"}
          >
            <PanelLeftClose size={19} />
          </button>
          <button
            className="icon-btn mobile-close"
            onClick={() => setMobileSidebar(false)}
            aria-label="Hidio ny sisiny"
          >
            <X size={20} />
          </button>
        </div>

        <button className="new-chat-btn" onClick={startNewConversation}>
          <Plus size={19} />
          {!sidebarCollapsed && <span>Resaka vaovao</span>}
        </button>

        {!sidebarCollapsed && (
          <div className="sidebar-search">
            <Search size={17} aria-hidden="true" />
            <input
              value={searchQuery}
              onChange={(event) => setSearchQuery(event.target.value)}
              placeholder="Karohy ny resaka"
              aria-label="Karohy ny resaka"
            />
            <kbd>⌘K</kbd>
          </div>
        )}

        <div className="conversation-section">
          {!sidebarCollapsed && <span className="sidebar-label">Resaka farany</span>}
          <div className="conversation-list">
            {filteredConversations.length === 0 && !sidebarCollapsed && (
              <div className="empty-history">
                <MessageSquareText size={20} />
                <p>Tsy mbola misy resaka voatahiry.</p>
              </div>
            )}
            {filteredConversations.map((conversation) => (
              <div
                key={conversation.id}
                className={`conversation-row ${activeId === conversation.id ? "active" : ""}`}
              >
                <button
                  className="conversation-link"
                  onClick={() => {
                    setActiveId(conversation.id);
                    setMobileSidebar(false);
                  }}
                  title={conversation.title}
                >
                  <MessageSquareText size={18} />
                  {!sidebarCollapsed && <span>{conversation.title}</span>}
                </button>
                {!sidebarCollapsed && (
                  <button
                    className="icon-btn conversation-more"
                    onClick={() =>
                      setOpenMenu(openMenu === conversation.id ? null : conversation.id)
                    }
                    aria-label={`Safidy ho an'ny ${conversation.title}`}
                  >
                    <MoreHorizontal size={17} />
                  </button>
                )}
                {openMenu === conversation.id && (
                  <div className="conversation-menu">
                    <button onClick={() => renameConversation(conversation)}>
                      <FileText size={16} /> Hanova anarana
                    </button>
                    <button className="danger" onClick={() => deleteConversation(conversation.id)}>
                      <Trash2 size={16} /> Hamafa
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>

        <div className="sidebar-footer">
          <button className="sidebar-settings" onClick={() => setSettingsOpen(true)}>
            <Settings size={19} />
            {!sidebarCollapsed && (
              <span>
                <strong>Fikirana</strong>
                <small className={configured ? "status-connected" : "status-demo"}>
                  {configured ? "Mistral mifandray" : "Fomba andrana"}
                </small>
              </span>
            )}
          </button>
        </div>
      </aside>

      {mobileSidebar && (
        <button
          className="sidebar-scrim"
          onClick={() => setMobileSidebar(false)}
          aria-label="Hidio ny sisiny"
        />
      )}

      <section className="chat-panel" id="chat-main" tabIndex={-1}>
        <header className="topbar">
          <div className="topbar-left">
            <button
              className="icon-btn mobile-menu-btn"
              onClick={() => setMobileSidebar(true)}
              aria-label="Sokafy ny lisitry ny resaka"
            >
              <Menu size={21} />
            </button>
            <div className="conversation-heading">
              <h1>{activeConversation?.title ?? "IA Malagasy"}</h1>
              <span>
                <i className={configured ? "online" : "demo"} />
                {configured ? "Vonona hanampy" : "Fampisehoana"}
              </span>
            </div>
          </div>
          <div className="topbar-actions">
            <button className="model-pill" onClick={() => setSettingsOpen(true)}>
              <Sparkles size={16} />
              <span>
                {MODELS.find((model) => model.value === settings.model)?.label ?? settings.model}
              </span>
              <ChevronDown size={15} />
            </button>
            {activeConversation && (
              <button className="icon-btn" onClick={exportConversation} aria-label="Sintomy ny resaka">
                <Download size={19} />
              </button>
            )}
            <button className="icon-btn" onClick={() => setSettingsOpen(true)} aria-label="Fikirana">
              <Settings size={19} />
            </button>
          </div>
        </header>

        <div className="chat-scroll" ref={scrollRef}>
          {!activeConversation?.messages.length ? (
            <section className="welcome" aria-labelledby="welcome-title">
              <div className="welcome-art" aria-hidden="true">
                <Image
                  src="/images/madagascar-dawn.png"
                  alt=""
                  fill
                  priority
                  sizes="(max-width: 768px) 100vw, 760px"
                />
                <div className="welcome-art-overlay" />
                <span className="woven-line woven-line-one" />
                <span className="woven-line woven-line-two" />
              </div>

              <div className="welcome-copy">
                <div className="welcome-seal">
                  <WandSparkles size={22} />
                </div>
                <span className="section-kicker">Tongasoa eto amin'ny IA Malagasy</span>
                <h2 id="welcome-title">
                  Fahalalana maneran-tany,
                  <br />
                  <em>amin'ny fitenintsika.</em>
                </h2>
                <p>
                  Manontania, mianara, manorata ary mamoròna amin'ny teny malagasy. Hajaina
                  ny maha-samy hafa ny faritra sy ny kolontsaina.
                </p>
              </div>

              <div className="suggestion-grid">
                {SUGGESTIONS.map((suggestion, index) => {
                  const Icon = suggestion.icon;
                  return (
                    <button
                      key={suggestion.title}
                      className="suggestion-card"
                      style={{ "--delay": `${index * 70}ms` } as React.CSSProperties}
                      onClick={() => chooseSuggestion(suggestion.prompt, suggestion.mode)}
                    >
                      <span className="suggestion-icon">
                        <Icon size={19} />
                      </span>
                      <span>
                        <small>{suggestion.eyebrow}</small>
                        <strong>{suggestion.title}</strong>
                      </span>
                      <ChevronDown className="suggestion-arrow" size={17} />
                    </button>
                  );
                })}
              </div>
            </section>
          ) : (
            <div className="messages" aria-live="polite">
              {activeConversation.messages.map((message, index) => (
                <article
                  key={message.id}
                  className={`message-row ${message.role} ${message.error ? "has-error" : ""}`}
                >
                  {message.role === "assistant" && (
                    <div className="assistant-avatar" aria-label="IA Malagasy">
                      <span>IA</span>
                    </div>
                  )}
                  <div className="message-content-wrap">
                    {message.attachments?.length ? (
                      <div className="message-attachments">
                        {message.attachments.map((attachment) => (
                          <span key={attachment.id}>
                            {attachment.type.startsWith("image/") ? (
                              <FileImage size={16} />
                            ) : (
                              <FileText size={16} />
                            )}
                            {attachment.name}
                          </span>
                        ))}
                      </div>
                    ) : null}
                    <div className="message-bubble">
                      {message.error && <AlertCircle size={18} className="message-error-icon" />}
                      {message.content ? (
                        <MarkdownMessage content={message.content} />
                      ) : message.pending ? (
                        <LoadingSeed />
                      ) : null}
                      {message.images?.length ? (
                        <div className="generated-images">
                          {message.images.map((url) => (
                            // Generated Mistral URLs are temporary and are intentionally rendered directly.
                            // eslint-disable-next-line @next/next/no-img-element
                            <img key={url} src={url} alt="Sary noforonin'ny IA Malagasy" />
                          ))}
                        </div>
                      ) : null}
                    </div>
                    {message.sources?.length ? (
                      <div className="sources-card">
                        <strong>Loharano</strong>
                        <div>
                          {message.sources.map((source, sourceIndex) => (
                            <a key={source.url} href={source.url} target="_blank" rel="noreferrer">
                              <span>{sourceIndex + 1}</span>
                              {source.title}
                              <ExternalLink size={14} />
                            </a>
                          ))}
                        </div>
                      </div>
                    ) : null}
                    {message.role === "assistant" && !message.pending && message.content && (
                      <MessageActions message={message} onSpeak={speak} onRegenerate={regenerate} />
                    )}
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>

        <div className="composer-zone">
          <div className="composer-tools" aria-label="Fitaovana">
            <button
              className={`tool-chip ${toolMode === "web" ? "active" : ""}`}
              onClick={() => setToolMode(toolMode === "web" ? "chat" : "web")}
              aria-pressed={toolMode === "web"}
            >
              <Globe2 size={16} />
              Tranonkala
            </button>
            <button
              className={`tool-chip ${toolMode === "image" ? "active" : ""}`}
              onClick={() => setToolMode(toolMode === "image" ? "chat" : "image")}
              aria-pressed={toolMode === "image"}
            >
              <ImagePlus size={16} />
              Mamorona sary
            </button>
            {toolMode !== "chat" && (
              <span className="active-tool-note">
                {toolMode === "web" ? "Hikaroka loharano vaovao" : "Hampiasa Mistral Image"}
              </span>
            )}
          </div>

          <div className={`composer ${recording ? "is-recording" : ""}`}>
            {attachments.length ? (
              <div className="attachment-tray">
                {attachments.map((attachment) => (
                  <div className={`attachment-chip ${attachment.status}`} key={attachment.id}>
                    <span className="attachment-icon">
                      {attachment.status === "processing" ? (
                        <LoadingSeed />
                      ) : attachment.type.startsWith("image/") ? (
                        <FileImage size={17} />
                      ) : (
                        <FileText size={17} />
                      )}
                    </span>
                    <span>
                      <strong>{attachment.name}</strong>
                      <small>
                        {attachment.status === "processing"
                          ? "Mamaky…"
                          : attachment.status === "error"
                            ? "Tsy voavaky"
                            : `${Math.max(1, Math.round(attachment.size / 1024))} Ko`}
                      </small>
                    </span>
                    <button
                      onClick={() =>
                        setAttachments((current) =>
                          current.filter((item) => item.id !== attachment.id),
                        )
                      }
                      aria-label={`Esory ${attachment.name}`}
                    >
                      <X size={15} />
                    </button>
                  </div>
                ))}
              </div>
            ) : null}

            {recording ? (
              <div className="recording-line" role="status">
                <span className="record-dot" />
                <div className="voice-wave" aria-hidden="true">
                  {Array.from({ length: 12 }).map((_, index) => (
                    <i key={index} style={{ "--bar": index } as React.CSSProperties} />
                  ))}
                </div>
                <span>Mihaino… tsindrio indray raha vita</span>
              </div>
            ) : (
              <textarea
                ref={textareaRef}
                value={input}
                onChange={(event) => setInput(event.target.value)}
                onKeyDown={onComposerKeyDown}
                placeholder={
                  toolMode === "image"
                    ? "Farito amin'ny antsipiriany ny sary tianao…"
                    : "Manontania amin'ny teny malagasy…"
                }
                aria-label="Soraty eto ny hafatrao"
                rows={1}
              />
            )}

            <div className="composer-bottom">
              <div className="composer-left-actions">
                <input
                  ref={fileRef}
                  type="file"
                  multiple
                  accept="image/*,.pdf,.txt,.md,.csv,.json"
                  onChange={handleFiles}
                  hidden
                />
                <button
                  className="icon-btn composer-icon"
                  onClick={() => fileRef.current?.click()}
                  disabled={processingFile}
                  aria-label="Hampiditra rakitra"
                >
                  <Paperclip size={20} />
                </button>
                <button
                  className={`icon-btn composer-icon ${recording ? "recording" : ""}`}
                  onClick={toggleRecording}
                  aria-label={recording ? "Ajanony ny firaketana" : "Hampiasa mikrô"}
                >
                  {recording ? <CircleStop size={20} /> : <Mic size={20} />}
                </button>
              </div>
              <span className="composer-hint">Enter handefa · Shift + Enter andalana vaovao</span>
              {generating ? (
                <button className="send-btn stop" onClick={stopGeneration} aria-label="Ajanony ny valiny">
                  <span />
                </button>
              ) : (
                <button
                  className="send-btn"
                  onClick={() => void sendMessage()}
                  disabled={(!input.trim() && !attachments.length) || processingFile}
                  aria-label="Alefaso"
                >
                  <Send size={19} />
                </button>
              )}
            </div>
          </div>
          <p className="composer-disclaimer">
            Mety hisy fahadisoana ny IA. Hamarino ny vaovao manan-danja sy ny fomba isam-paritra.
          </p>
        </div>
      </section>

      <SettingsDialog
        open={settingsOpen}
        settings={settings}
        configured={configured}
        onChange={setSettings}
        onClose={() => setSettingsOpen(false)}
        onClear={clearAll}
      />

      {toast && (
        <div className="toast" role="status">
          <Info size={18} />
          <span>{toast}</span>
          <button onClick={() => setToast("")} aria-label="Hidio">
            <X size={16} />
          </button>
        </div>
      )}
    </main>
  );
}
