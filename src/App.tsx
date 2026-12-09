import React, { useState, useRef, useEffect, useCallback } from "react";
import { motion, AnimatePresence } from "motion/react";
import {
  Copy,
  Check,
  Play,
  Heart,
  Upload,
  X,
  MessageSquareText,
  Compass,
  Library,
  Shuffle,
  Trash2,
  RotateCcw,
  ArrowUpRight,
  ChevronLeft,
  ClipboardPaste,
  Pencil,
  History,
  Share2,
} from "lucide-react";
import {
  TONES,
  SCENARIO_PRESETS,
  generateReplies,
  MAX_MESSAGE_CHARS,
  type ReplyResponse,
  type AppMode,
  type ScenarioIntent,
} from "./lib/gemini.ts";
import {
  TOOL_ROUTES,
  PRIMARY_QUICK_TOOLS,
  findToolByPath,
  type ToolConfig,
  type ToolExample,
} from "./lib/tools-routes.ts";
import {
  copyTextSafely,
  readClipboardTextSafely,
  prepareScreenshotImage,
} from "./lib/browser-utils.ts";
import { formatWordCount } from "./lib/text-utils.ts";

type ActiveTab = "reply" | "scenario" | "library";

interface SavedLine {
  id: string;
  text: string;
  tone: string;
  mode: AppMode;
  hint?: string;
  savedAt: number;
}

interface SessionItem {
  id: string;
  title: string;
  mode: AppMode;
  intent: ScenarioIntent;
  tone: string;
  isShort: boolean;
  message: string;
  result: ReplyResponse;
  createdAt: number;
}

const VIBE_ACCENTS: Record<
  string,
  { glow: string; coverBg: string; coverRing: string; label: string }
> = {
  rizz: {
    glow: "rgba(29, 185, 84, 0.22)",
    coverBg: "from-[#1DB954] via-[#138A3E] to-[#0B3D1D]",
    coverRing: "border-[#1DB954]/30",
    label: "Smooth Mix",
  },
  casual: {
    glow: "rgba(56, 189, 248, 0.18)",
    coverBg: "from-[#0EA5E9] via-[#0369A1] to-[#0C2D48]",
    coverRing: "border-sky-400/30",
    label: "Daily Casual",
  },
  friendly: {
    glow: "rgba(52, 211, 153, 0.18)",
    coverBg: "from-[#10B981] via-[#047857] to-[#063B2B]",
    coverRing: "border-emerald-400/30",
    label: "Warm Vibes",
  },
  flirty: {
    glow: "rgba(244, 63, 94, 0.20)",
    coverBg: "from-[#F43F5E] via-[#BE123C] to-[#4C0519]",
    coverRing: "border-rose-400/30",
    label: "After Hours",
  },
  funny: {
    glow: "rgba(245, 158, 11, 0.20)",
    coverBg: "from-[#F59E0B] via-[#B45309] to-[#451A03]",
    coverRing: "border-amber-400/30",
    label: "Comedy Club",
  },
  witty: {
    glow: "rgba(168, 85, 247, 0.20)",
    coverBg: "from-[#A855F7] via-[#7E22CE] to-[#3B0764]",
    coverRing: "border-purple-400/30",
    label: "Sharp Cut",
  },
  comfort: {
    glow: "rgba(96, 165, 250, 0.20)",
    coverBg: "from-[#60A5FA] via-[#2563EB] to-[#172554]",
    coverRing: "border-blue-400/30",
    label: "Late Night Acoustic",
  },
  corporate: {
    glow: "rgba(148, 163, 184, 0.18)",
    coverBg: "from-[#94A3B8] via-[#475569] to-[#1E293B]",
    coverRing: "border-slate-400/30",
    label: "Executive Desk",
  },
  roast: {
    glow: "rgba(249, 115, 22, 0.22)",
    coverBg: "from-[#F97316] via-[#C2410C] to-[#431407]",
    coverRing: "border-orange-400/30",
    label: "Heat Check",
  },
};

interface Draft {
  message: string;
  image: string | null;
  imageMimeType: string | null;
}

const EMPTY_DRAFT: Draft = { message: "", image: null, imageMimeType: null };

/** Destructive button that needs a second tap within a few seconds. */
function ConfirmButton({
  label,
  icon,
  onConfirm,
  className,
  title,
}: {
  label: string;
  icon?: React.ReactNode;
  onConfirm: () => void;
  className: string;
  title?: string;
}) {
  const [armed, setArmed] = useState(false);

  useEffect(() => {
    if (!armed) return;
    const timer = setTimeout(() => setArmed(false), 4000);
    return () => clearTimeout(timer);
  }, [armed]);

  return (
    <button
      type="button"
      title={title}
      className={`${className} ${armed ? "!text-red-300" : ""}`}
      onClick={() => {
        setArmed(!armed);
        if (armed) onConfirm();
      }}
    >
      {icon}
      <span aria-live="polite">{armed ? "Tap again to clear" : label}</span>
    </button>
  );
}

const STORAGE_SAVED_KEY = "replybro_saved_lines_v1";
const STORAGE_HISTORY_KEY = "replybro_recent_sessions_v1";

const DEFAULT_SEO_TITLE = "Reply Bro – AI Text Reply & Conversation Starter Generator";
const DEFAULT_SEO_DESC =
  "Get instant text replies from messages or chat screenshots, plus custom conversation starters and next moves for any scenario.";

function updateMetaTag(selector: string, attr: "content" | "href", value: string) {
  const el = document.querySelector(selector);
  if (el) {
    el.setAttribute(attr, value);
  }
}

export default function App() {
  const initialTool =
    typeof window !== "undefined" ? findToolByPath(window.location.pathname) : null;

  const [currentTool, setCurrentTool] = useState<ToolConfig | null>(initialTool);
  const [activeTab, setActiveTab] = useState<ActiveTab>(
    initialTool ? initialTool.mode : "reply"
  );
  const [scenarioIntent, setScenarioIntent] = useState<ScenarioIntent>(
    initialTool ? initialTool.intent : "starter"
  );
  const [message, setMessage] = useState("");
  const [image, setImage] = useState<string | null>(null);
  const [imageMimeType, setImageMimeType] = useState<string | null>(null);
  const [selectedTone, setSelectedTone] = useState<string>(
    initialTool ? initialTool.defaultTone : "rizz"
  );
  const [isShort, setIsShort] = useState(Boolean(initialTool?.defaultShort));
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<ReplyResponse | null>(null);
  const [copiedIndex, setCopiedIndex] = useState<number | null>(null);
  const [copiedBanner, setCopiedBanner] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [libraryTab, setLibraryTab] = useState<"saved" | "recent">("saved");
  const [isInputFocused, setIsInputFocused] = useState(false);
  const [editingIndex, setEditingIndex] = useState<number | null>(null);
  const [editingText, setEditingText] = useState("");
  const [clipboardHint, setClipboardHint] = useState<string | null>(null);
  // Message that produced the visible results, to flag results that are out of date
  const [resultMessage, setResultMessage] = useState("");
  // Error text of the last failed generation; only that error offers "Try again"
  const [retryableError, setRetryableError] = useState<string | null>(null);

  const [savedLines, setSavedLines] = useState<SavedLine[]>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_SAVED_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  });

  const [recentSessions, setRecentSessions] = useState<SessionItem[]>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_HISTORY_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  });

  const fileInputRef = useRef<HTMLInputElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const resultsRef = useRef<HTMLDivElement>(null);
  const mainStageRef = useRef<HTMLElement>(null);
  const errorRef = useRef<HTMLDivElement>(null);
  const requestRef = useRef(0);
  // Reply and Scenario each keep their own draft; this holds the one not on screen
  const draftsRef = useRef<Record<AppMode, Draft>>({
    reply: EMPTY_DRAFT,
    scenario: EMPTY_DRAFT,
  });
  /** The Recent Mixes entry that the replies on screen belong to. */
  const currentSessionIdRef = useRef<string | null>(null);
  const draftModeRef = useRef<AppMode>(initialTool ? initialTool.mode : "reply");

  /** Ignore the response of any request still in flight. */
  const cancelPending = () => {
    requestRef.current += 1;
    setLoading(false);
  };

  const activateDraft = (mode: AppMode) => {
    if (mode === draftModeRef.current) return;
    cancelPending();
    draftsRef.current[draftModeRef.current] = { message, image, imageMimeType };
    const next = draftsRef.current[mode];
    setMessage(next.message);
    setImage(next.image);
    setImageMimeType(next.imageMimeType);
    draftModeRef.current = mode;
  };
  const activateDraftRef = useRef(activateDraft);
  activateDraftRef.current = activateDraft;

  // Sync browser back/forward navigation
  useEffect(() => {
    const handlePopState = () => {
      const matched = findToolByPath(window.location.pathname);
      cancelPending();
      activateDraftRef.current(matched ? matched.mode : "reply");
      setCurrentTool(matched);
      if (matched) {
        setActiveTab(matched.mode);
        setScenarioIntent(matched.intent);
        setSelectedTone(matched.defaultTone);
        setIsShort(Boolean(matched.defaultShort));
      } else {
        setActiveTab("reply");
      }
      setResult(null);
      setError(null);
    };
    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  }, []);

  // Dynamically update document SEO metadata, canonical URL, og:url, and FAQPage JSON-LD
  useEffect(() => {
    const title = currentTool ? currentTool.seoTitle : DEFAULT_SEO_TITLE;
    const desc = currentTool ? currentTool.seoDescription : DEFAULT_SEO_DESC;
    const canonicalUrl = `${window.location.origin}${currentTool ? currentTool.slug : "/"}`;

    document.title = title;
    updateMetaTag('meta[name="description"]', "content", desc);
    updateMetaTag('meta[property="og:url"]', "content", canonicalUrl);
    updateMetaTag('meta[property="og:title"]', "content", title);
    updateMetaTag('meta[property="og:description"]', "content", desc);
    updateMetaTag('meta[name="twitter:title"]', "content", title);
    updateMetaTag('meta[name="twitter:description"]', "content", desc);

    let canonicalEl = document.querySelector('link[rel="canonical"]') as HTMLLinkElement | null;
    if (!canonicalEl) {
      canonicalEl = document.createElement("link");
      canonicalEl.rel = "canonical";
      document.head.appendChild(canonicalEl);
    }
    canonicalEl.href = canonicalUrl;

    const dynamicFaqId = "dynamic-route-faq-ld";
    let scriptEl = document.getElementById(dynamicFaqId) as HTMLScriptElement | null;
    if (!scriptEl) {
      scriptEl = document.createElement("script");
      scriptEl.id = dynamicFaqId;
      scriptEl.type = "application/ld+json";
      document.head.appendChild(scriptEl);
    }

    const faqsToUse =
      currentTool && currentTool.faqs.length > 0
        ? currentTool.faqs
        : [
            {
              question: "How do I reply to a chat screenshot with Reply Bro?",
              answer:
                "Upload or paste a screenshot from iMessage, WhatsApp, Hinge, or Instagram DMs, choose your preferred tone, and receive 5 tailored replies.",
            },
            {
              question: "What is a good opener after matching on Hinge?",
              answer:
                "Reference a specific detail from their Hinge prompt or photo with playful curiosity rather than sending a generic hey.",
            },
            {
              question: "How do you reply to a dry text like haha or lol?",
              answer:
                "Match their energy with a light, playful tease or pivot cleanly without writing a long paragraph.",
            },
          ];

    scriptEl.textContent = JSON.stringify({
      "@context": "https://schema.org",
      "@type": "FAQPage",
      mainEntity: faqsToUse.map((faq) => ({
        "@type": "Question",
        name: faq.question,
        acceptedAnswer: {
          "@type": "Answer",
          text: faq.answer,
        },
      })),
    });
  }, [currentTool]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_SAVED_KEY, JSON.stringify(savedLines));
    } catch {
      // Ignore storage quota issues
    }
  }, [savedLines]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_HISTORY_KEY, JSON.stringify(recentSessions));
    } catch {
      // Ignore storage quota issues
    }
  }, [recentSessions]);

  const currentMode: AppMode = currentTool
    ? currentTool.mode
    : activeTab === "scenario"
    ? "scenario"
    : "reply";
  const accent = VIBE_ACCENTS[selectedTone] || VIBE_ACCENTS.rizz;

  const processImageFile = useCallback(async (file: File) => {
    cancelPending();
    setResult(null);
    setError(null);
    try {
      const processed = await prepareScreenshotImage(file);
      setImage(processed.data);
      setImageMimeType(processed.mimeType);
    } catch (err: any) {
      setError(err?.message || "Could not process this screenshot.");
    }
  }, []);

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    // Reset so the same file can be picked again
    e.target.value = "";
    if (file) {
      void processImageFile(file);
    }
  };

  const handlePaste = (e: React.ClipboardEvent<HTMLTextAreaElement>) => {
    // Safari often exposes pasted images in clipboardData.files; Chrome uses clipboardData.items
    const files = e.clipboardData?.files;
    if (files && files.length > 0) {
      for (let i = 0; i < files.length; i++) {
        if (files[i].type.startsWith("image/")) {
          e.preventDefault();
          void processImageFile(files[i]);
          return;
        }
      }
    }

    const items = e.clipboardData?.items;
    if (!items) return;
    for (let i = 0; i < items.length; i++) {
      if (items[i].type.startsWith("image/")) {
        const file = items[i].getAsFile();
        if (file) {
          e.preventDefault();
          void processImageFile(file);
          break;
        }
      }
    }
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      processImageFile(file);
    }
  };

  const clearImage = () => {
    cancelPending();
    setImage(null);
    setImageMimeType(null);
    setResult(null);
    setError(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const handleClearText = () => {
    cancelPending();
    setMessage("");
    setResult(null);
    setError(null);
  };

  const handleClearAll = () => {
    cancelPending();
    setMessage("");
    setImage(null);
    setImageMimeType(null);
    setResult(null);
    setError(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const handleTextChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    const val = e.target.value;
    setMessage(val);
    if (!val.trim() && !image) {
      setResult(null);
    }
  };

  const navigateToTool = (tool: ToolConfig | null) => {
    const targetPath = tool ? tool.slug : "/";
    if (window.location.pathname !== targetPath) {
      window.history.pushState({}, "", targetPath);
    }
    cancelPending();
    setCurrentTool(tool);
    if (tool) {
      activateDraft(tool.mode);
      setActiveTab(tool.mode);
      setScenarioIntent(tool.intent);
      setSelectedTone(tool.defaultTone);
      setIsShort(Boolean(tool.defaultShort));
    }
    setMessage("");
    setImage(null);
    setImageMimeType(null);
    setResult(null);
    setError(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
    mainStageRef.current?.scrollTo({ top: 0, behavior: "smooth" });
  };

  const switchTab = (tab: ActiveTab) => {
    if (currentTool) {
      window.history.pushState({}, "", "/");
      setCurrentTool(null);
    }
    if (tab !== activeTab || currentTool) {
      setError(null);
      if (tab !== "library") {
        // Coming back from Saved Lines to the same screen keeps its replies.
        const returningToSameScreen = activeTab === "library" && !currentTool && tab === draftModeRef.current;
        activateDraft(tab);
        if (!returningToSameScreen) setResult(null);
      }
      setActiveTab(tab);
    }
  };

  const applyPreset = (preset: (typeof SCENARIO_PRESETS)[number]) => {
    if (currentTool) {
      window.history.pushState({}, "", "/");
      setCurrentTool(null);
    }
    cancelPending();
    activateDraft("scenario");
    setActiveTab("scenario");
    setScenarioIntent(preset.intent);
    setSelectedTone(preset.tone);
    setMessage(preset.prompt);
    setResult(null);
    setError(null);
  };

  const applyToolExample = (example: ToolExample) => {
    cancelPending();
    setMessage(example.text);
    if (example.tone) {
      setSelectedTone(example.tone);
    }
    setResult(null);
    setError(null);
  };

  const handleGenerate = async (
    overrideTone?: string,
    overrideShort?: boolean,
    exclude: string[] = []
  ) => {
    const toneToUse = overrideTone || selectedTone;
    const shortToUse = overrideShort !== undefined ? overrideShort : isShort;

    if (!message.trim() && !image) {
      setError(
        currentMode === "scenario"
          ? "Describe your scenario first or pick a quick starter above."
          : "Paste a message or attach a screenshot first."
      );
      return;
    }

    // Keep the current results until new ones arrive, so a failed retry loses nothing
    const requestId = ++requestRef.current;
    setEditingIndex(null);
    setEditingText("");
    setLoading(true);
    setError(null);
    setRetryableError(null);

    try {
      const imageData =
        image && imageMimeType ? { data: image, mimeType: imageMimeType } : undefined;
      const data = await generateReplies(
        message,
        toneToUse,
        shortToUse,
        imageData,
        currentMode,
        scenarioIntent,
        exclude
      );
      if (requestId !== requestRef.current) return;
      setResult(data);
      setResultMessage(message.trim());

      const sessionTitle =
        message.trim().slice(0, 48) ||
        (data.detectedText
          ? `Screenshot: ${data.detectedText.slice(0, 36)}`
          : "Screenshot analysis");

      const newSession: SessionItem = {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        title: sessionTitle,
        mode: currentMode,
        intent: scenarioIntent,
        tone: toneToUse,
        isShort: shortToUse,
        message: message.trim(),
        result: data,
        createdAt: Date.now(),
      };

      currentSessionIdRef.current = newSession.id;
      setRecentSessions((prev) => {
        const filtered = prev.filter(
          (s) =>
            !(
              s.mode === currentMode &&
              s.intent === scenarioIntent &&
              s.message === message.trim() &&
              s.title === sessionTitle
            )
        );
        return [newSession, ...filtered].slice(0, 10);
      });

      setTimeout(() => {
        if (window.innerWidth < 1280) {
          try {
            resultsRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
          } catch {
            resultsRef.current?.scrollIntoView();
          }
        }
      }, 80);
    } catch (err: any) {
      if (requestId !== requestRef.current) return;
      const text = err?.message || "Something went wrong generating suggestions.";
      setError(text);
      setRetryableError(text);
      setTimeout(() => {
        errorRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
      }, 80);
    } finally {
      if (requestId === requestRef.current) setLoading(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
      e.preventDefault();
      if (!loading && (message.trim() || image)) {
        void handleGenerate();
      }
    }
  };

  const copyToClipboard = async (text: string, index: number) => {
    const ok = await copyTextSafely(text);
    if (ok) {
      setCopiedIndex(index);
      setCopiedBanner(text);
      setTimeout(() => setCopiedIndex(null), 1800);
      setTimeout(() => {
        setCopiedBanner((prev) => (prev === text ? null : prev));
      }, 2600);
    } else {
      setError("Could not copy automatically — please select and copy the line manually.");
    }
  };

  const isLineSaved = (text: string) => savedLines.some((s) => s.text === text);

  const toggleSaveLine = (
    e: React.MouseEvent,
    text: string,
    hint?: string
  ) => {
    e.stopPropagation();
    if (isLineSaved(text)) {
      setSavedLines((prev) => prev.filter((item) => item.text !== text));
    } else {
      setSavedLines((prev) => [
        {
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          text,
          tone: result?.tone || selectedTone,
          mode: currentMode,
          hint,
          savedAt: Date.now(),
        },
        ...prev,
      ]);
    }
  };

  const restoreSession = (session: SessionItem) => {
    if (currentTool) {
      window.history.pushState({}, "", "/");
      setCurrentTool(null);
    }
    cancelPending();
    activateDraft(session.mode);
    setResultMessage(session.message);
    setActiveTab(session.mode);
    setScenarioIntent(session.intent);
    setSelectedTone(session.tone);
    setIsShort(session.isShort);
    setMessage(session.message);
    setImage(null);
    setImageMimeType(null);
    setResult(session.result);
    currentSessionIdRef.current = session.id;
    setEditingIndex(null);
    setEditingText("");
    setError(null);
  };

  const handlePasteButton = async () => {
    setClipboardHint(null);
    const text = await readClipboardTextSafely();
    if (text === null) {
      textareaRef.current?.focus();
      setClipboardHint("Tap in the box to paste from your clipboard");
      setTimeout(() => setClipboardHint(null), 3000);
      return;
    }
    if (!text) {
      textareaRef.current?.focus();
      setClipboardHint("Clipboard is empty — type a message or attach a screenshot");
      setTimeout(() => setClipboardHint(null), 3000);
      return;
    }
    cancelPending();
    setMessage(text.slice(0, MAX_MESSAGE_CHARS));
    setResult(null);
    setError(null);
  };

  const handleToneSelect = (toneId: string) => {
    if (toneId === selectedTone) return;
    setSelectedTone(toneId);
    if (result && !loading && (message.trim() || image)) {
      void handleGenerate(toneId);
    }
  };

  const startEditingReply = (e: React.MouseEvent, idx: number, text: string) => {
    e.stopPropagation();
    setEditingIndex(idx);
    setEditingText(text);
  };

  const saveEditedReply = (e?: React.FormEvent | React.MouseEvent, copyAfter = false) => {
    e?.stopPropagation?.();
    if (editingIndex === null || !result) return;
    const trimmed = editingText.trim();
    if (!trimmed) {
      setEditingIndex(null);
      setEditingText("");
      return;
    }
    const updatedReplies = result.replies.map((r, i) =>
      i === editingIndex ? trimmed : r
    );
    const updatedResult = { ...result, replies: updatedReplies };
    setResult(updatedResult);
    const sessionId = currentSessionIdRef.current;
    if (sessionId) {
      setRecentSessions((prev) => prev.map((s) => (s.id === sessionId ? { ...s, result: updatedResult } : s)));
    }
    const targetIdx = editingIndex;
    setEditingIndex(null);
    setEditingText("");
    if (copyAfter) {
      void copyToClipboard(trimmed, targetIdx);
    }
  };

  const canNativeShare =
    typeof navigator !== "undefined" && typeof navigator.share === "function";

  const shareReply = async (e: React.MouseEvent, text: string) => {
    e.stopPropagation();
    try {
      await navigator.share({ text });
    } catch {
      // User dismissed share sheet
    }
  };

  // Global keyboard shortcuts 1-5 to copy generated options quickly on desktop
  useEffect(() => {
    const onGlobalKey = (e: KeyboardEvent) => {
      if (!result || loading || activeTab === "library" || editingIndex !== null) return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const tag = (document.activeElement?.tagName || "").toUpperCase();
      if (tag === "TEXTAREA" || tag === "INPUT" || tag === "SELECT") return;
      const num = Number(e.key);
      if (num >= 1 && num <= Math.min(5, result.replies.length)) {
        e.preventDefault();
        void copyToClipboard(result.replies[num - 1], num - 1);
      }
    };
    window.addEventListener("keydown", onGlobalKey);
    return () => window.removeEventListener("keydown", onGlobalKey);
  }, [result, loading, activeTab, editingIndex]);

  const activeToneObj = TONES.find((t) => t.id === selectedTone) || TONES[0];
  const isReplySidebarActive = (!currentTool && activeTab === "reply") || currentTool?.mode === "reply";
  const isScenarioSidebarActive = (!currentTool && activeTab === "scenario") || currentTool?.mode === "scenario";
  const showSplit = activeTab !== "library" && Boolean(result || loading);

  return (
    <div className="min-h-[100dvh] bg-black text-white flex flex-col lg:flex-row lg:h-[100dvh] lg:overflow-hidden p-0 lg:p-2 gap-2">
      {/* Desktop Spotify-style Left Sidebar */}
      <aside className="hidden lg:flex lg:w-[272px] shrink-0 flex-col gap-2 h-full">
        {/* Primary Navigation Panel */}
        <div className="bg-[#121212] rounded-xl p-3 flex flex-col gap-1">
          <div className="flex items-center gap-3 px-3 py-2.5 mb-1">
            <div className="w-8 h-8 rounded-full bg-[#1DB954] flex items-center justify-center shrink-0">
              <Play className="w-4 h-4 text-black fill-black translate-x-[1px]" />
            </div>
            <span className="font-display font-bold text-lg tracking-tight text-white whitespace-nowrap">
              Reply Bro
            </span>
          </div>

          <button
            type="button"
            onClick={() => switchTab("reply")}
            className={`w-full flex items-center gap-3.5 px-3 py-2.5 min-h-[44px] rounded-lg text-sm font-semibold transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1DB954] ${
              isReplySidebarActive
                ? "bg-[#242424] text-white"
                : "text-[#B3B3B3] hover:text-white hover:bg-white/[0.04]"
            }`}
          >
            <MessageSquareText
              className={`w-5 h-5 shrink-0 ${
                isReplySidebarActive ? "text-[#1DB954]" : ""
              }`}
            />
            <span>Reply to Message</span>
          </button>

          <button
            type="button"
            onClick={() => switchTab("scenario")}
            className={`w-full flex items-center gap-3.5 px-3 py-2.5 min-h-[44px] rounded-lg text-sm font-semibold transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1DB954] ${
              isScenarioSidebarActive
                ? "bg-[#242424] text-white"
                : "text-[#B3B3B3] hover:text-white hover:bg-white/[0.04]"
            }`}
          >
            <Compass
              className={`w-5 h-5 shrink-0 ${
                isScenarioSidebarActive ? "text-[#1DB954]" : ""
              }`}
            />
            <span>Scenario Studio</span>
          </button>

          <button
            type="button"
            onClick={() => switchTab("library")}
            className={`w-full flex items-center justify-between px-3 py-2.5 min-h-[44px] rounded-lg text-sm font-semibold transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1DB954] ${
              !currentTool && activeTab === "library"
                ? "bg-[#242424] text-white"
                : "text-[#B3B3B3] hover:text-white hover:bg-white/[0.04]"
            }`}
          >
            <span className="flex items-center gap-3.5">
              <Library
                className={`w-5 h-5 shrink-0 ${
                  !currentTool && activeTab === "library" ? "text-[#1DB954]" : ""
                }`}
              />
              <span>Saved Lines</span>
            </span>
            <span className="text-xs font-mono tabular-nums text-[#B3B3B3]">
              {savedLines.length}
            </span>
          </button>
        </div>

        {/* Library / Recent Mixes Panel */}
        <div className="bg-[#121212] rounded-xl flex-1 flex flex-col min-h-0 overflow-hidden">
          <div className="px-4 pt-4 pb-2 flex items-center justify-between border-b border-white/[0.06]">
            <h2 className="text-sm font-semibold text-[#B3B3B3]">Recent Mixes</h2>
            {recentSessions.length > 0 && (
              <ConfirmButton
                label="Clear"
                title="Clear recent history"
                onConfirm={() => setRecentSessions([])}
                className="text-xs text-[#B3B3B3] hover:text-white transition-colors min-h-[32px] px-2 rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1DB954]"
              />
            )}
          </div>

          <div className="flex-1 overflow-y-auto p-2 flex flex-col gap-1">
            {recentSessions.length === 0 ? (
              <div className="p-4 text-xs text-[#B3B3B3] leading-relaxed">
                Your generated replies and conversation starters will appear here so you can jump back anytime.
              </div>
            ) : (
              recentSessions.map((item) => {
                const itemAccent = VIBE_ACCENTS[item.tone] || VIBE_ACCENTS.rizz;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => restoreSession(item)}
                    className="w-full text-left flex items-center gap-3 p-2 rounded-lg hover:bg-white/[0.06] transition-colors group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1DB954]"
                  >
                    <div
                      className={`w-10 h-10 rounded-md bg-gradient-to-br ${itemAccent.coverBg} shrink-0 flex items-center justify-center text-xs font-bold text-white/90`}
                    >
                      {item.mode === "scenario" ? (
                        <Compass className="w-4 h-4" />
                      ) : (
                        <MessageSquareText className="w-4 h-4" />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium text-white truncate group-hover:text-[#1ED760] transition-colors">
                        {item.title}
                      </p>
                      <p className="text-xs text-[#B3B3B3] truncate capitalize">
                        {item.mode === "scenario"
                          ? item.intent === "starter"
                            ? "Starter"
                            : "Next move"
                          : "Reply"}{" "}
                        · {item.tone}
                      </p>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>
      </aside>

      {/* Main Spotify Stage */}
      <main
        ref={mainStageRef}
        className="flex-1 min-w-0 bg-[#121212] lg:rounded-xl relative overflow-y-auto overflow-x-clip pb-28 lg:pb-12"
      >
        {/* Atmospheric Mood Gradient */}
        <div
          className="pointer-events-none absolute inset-x-0 top-0 h-72 transition-colors duration-500"
          style={{
            background: `linear-gradient(180deg, ${accent.glow} 0%, rgba(18,18,18,0) 100%)`,
          }}
        />

        <div
          className={`relative mx-auto px-4 sm:px-8 pt-4 sm:pt-6 flex flex-col gap-5 sm:gap-6 transition-[max-width] duration-200 ${
            showSplit ? "max-w-6xl" : "max-w-4xl"
          }`}
        >
          {/* Top Bar */}
          <header className="flex items-center justify-between gap-4 min-h-[48px]">
            <div className="flex items-center gap-3 min-w-0">
              {currentTool ? (
                <button
                  type="button"
                  onClick={() => navigateToTool(null)}
                  className="min-h-[40px] px-3 rounded-full bg-black/50 hover:bg-white/10 text-xs font-semibold text-[#E5E5E5] flex items-center gap-1 transition-colors whitespace-nowrap shrink-0"
                >
                  <ChevronLeft className="w-4 h-4" />
                  <span className="hidden sm:inline">Main Studio</span>
                  <span className="sr-only sm:hidden">Main Studio</span>
                </button>
              ) : (
                <div className="lg:hidden w-8 h-8 rounded-full bg-[#1DB954] flex items-center justify-center shrink-0">
                  <Play className="w-4 h-4 text-black fill-black translate-x-[1px]" />
                </div>
              )}

              <h1 className="font-display font-bold text-lg sm:text-2xl leading-tight tracking-tight text-white line-clamp-2 sm:line-clamp-1">
                {currentTool
                  ? currentTool.headline
                  : activeTab === "reply"
                  ? "Reply to a Message"
                  : activeTab === "scenario"
                  ? "Scenario Studio"
                  : "Saved Lines"}
              </h1>
            </div>

            {activeTab !== "library" && (
              <div className="flex items-center gap-2 shrink-0">
                {!currentTool && (
                  <div className="hidden sm:flex lg:hidden items-center bg-black/50 p-1 rounded-full border border-white/[0.08]">
                    <button
                      type="button"
                      onClick={() => switchTab("reply")}
                      className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                        activeTab === "reply"
                          ? "bg-white text-black"
                          : "text-[#B3B3B3] hover:text-white"
                      }`}
                    >
                      Reply
                    </button>
                    <button
                      type="button"
                      onClick={() => switchTab("scenario")}
                      className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                        activeTab === "scenario"
                          ? "bg-white text-black"
                          : "text-[#B3B3B3] hover:text-white"
                      }`}
                    >
                      Scenario &amp; Starters
                    </button>
                  </div>
                )}

                {(message.length > 0 || image || result) && (
                  <button
                    type="button"
                    onClick={handleClearAll}
                    className="px-3.5 py-2 min-h-[40px] rounded-full text-xs font-semibold text-[#B3B3B3] hover:text-white hover:bg-white/[0.08] transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Reset</span>
                  </button>
                )}
              </div>
            )}
          </header>

          {/* Mobile Mode Switcher (< 640px) so Scenario & Starters is always visible at the top */}
          {!currentTool && activeTab !== "library" && (
            <div className="flex sm:hidden items-center bg-[#181818] p-1 rounded-full border border-white/[0.08] w-full">
              <button
                type="button"
                onClick={() => switchTab("reply")}
                className={`flex-1 px-3 py-2 min-h-[40px] rounded-full text-xs font-semibold transition-colors whitespace-nowrap ${
                  activeTab === "reply"
                    ? "bg-white text-black"
                    : "text-[#B3B3B3] hover:text-white"
                }`}
              >
                Reply
              </button>
              <button
                type="button"
                onClick={() => switchTab("scenario")}
                className={`flex-1 px-3 py-2 min-h-[40px] rounded-full text-xs font-semibold transition-colors whitespace-nowrap ${
                  activeTab === "scenario"
                    ? "bg-white text-black"
                    : "text-[#B3B3B3] hover:text-white"
                }`}
              >
                Scenario &amp; Starters
              </button>
            </div>
          )}

          {currentTool && activeTab !== "library" && (
            <p className="text-sm text-[#B3B3B3] -mt-3 max-w-2xl leading-relaxed">
              {currentTool.subheadline}
            </p>
          )}

          {/* LIBRARY VIEW */}
          {activeTab === "library" ? (
            <section className="flex flex-col gap-5">
              {/* Mobile/Tablet Saved vs Recent Switcher (Desktop has Recent in sidebar) */}
              <div className="flex lg:hidden items-center bg-[#181818] p-1 rounded-full border border-white/[0.08] w-full sm:w-auto sm:self-start">
                <button
                  type="button"
                  onClick={() => setLibraryTab("saved")}
                  className={`flex-1 sm:flex-initial px-4 py-2 min-h-[40px] rounded-full text-xs font-semibold transition-colors whitespace-nowrap flex items-center justify-center gap-1.5 ${
                    libraryTab === "saved"
                      ? "bg-white text-black"
                      : "text-[#B3B3B3] hover:text-white"
                  }`}
                >
                  <Heart className="w-3.5 h-3.5" />
                  <span>Saved ({savedLines.length})</span>
                </button>
                <button
                  type="button"
                  onClick={() => setLibraryTab("recent")}
                  className={`flex-1 sm:flex-initial px-4 py-2 min-h-[40px] rounded-full text-xs font-semibold transition-colors whitespace-nowrap flex items-center justify-center gap-1.5 ${
                    libraryTab === "recent"
                      ? "bg-white text-black"
                      : "text-[#B3B3B3] hover:text-white"
                  }`}
                >
                  <History className="w-3.5 h-3.5" />
                  <span>Recent ({recentSessions.length})</span>
                </button>
              </div>

              {libraryTab === "recent" && (
                <div className="flex flex-col gap-4 lg:hidden">
                  <div className="flex items-end justify-between gap-4 border-b border-white/10 pb-4">
                    <div>
                      <p className="text-xs font-medium text-[#B3B3B3]">
                        Recent sessions ·{" "}
                        <span className="tabular-nums">{recentSessions.length}</span>
                      </p>
                      <p className="text-sm text-[#B3B3B3] mt-1">
                        Tap any recent mix to reopen and tweak it.
                      </p>
                    </div>
                    {recentSessions.length > 0 && (
                      <ConfirmButton
                        label="Clear Recent"
                        icon={<Trash2 className="w-3.5 h-3.5" />}
                        onConfirm={() => setRecentSessions([])}
                        className="px-3.5 py-2 min-h-[40px] rounded-full text-xs font-semibold text-[#B3B3B3] hover:text-white hover:bg-white/[0.08] transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0"
                      />
                    )}
                  </div>

                  {recentSessions.length === 0 ? (
                    <div className="bg-[#181818] rounded-xl p-10 text-center flex flex-col items-center gap-4 border border-white/[0.06]">
                      <div className="w-12 h-12 rounded-full bg-[#242424] flex items-center justify-center text-[#B3B3B3]">
                        <History className="w-5 h-5" />
                      </div>
                      <div className="max-w-sm">
                        <h2 className="font-display font-bold text-base text-white">
                          No recent mixes yet
                        </h2>
                        <p className="text-sm text-[#B3B3B3] mt-1">
                          Your generated replies and conversation starters will appear here automatically.
                        </p>
                      </div>
                    </div>
                  ) : (
                    <div className="flex flex-col gap-2">
                      {recentSessions.map((item) => {
                        const itemAccent = VIBE_ACCENTS[item.tone] || VIBE_ACCENTS.rizz;
                        return (
                          <button
                            key={item.id}
                            type="button"
                            onClick={() => restoreSession(item)}
                            className="w-full text-left flex items-center gap-3 p-3 rounded-xl bg-[#181818] hover:bg-[#222222] border border-white/[0.06] transition-colors"
                          >
                            <div
                              className={`w-10 h-10 rounded-lg bg-gradient-to-br ${itemAccent.coverBg} shrink-0 flex items-center justify-center text-white`}
                            >
                              {item.mode === "scenario" ? (
                                <Compass className="w-4 h-4" />
                              ) : (
                                <MessageSquareText className="w-4 h-4" />
                              )}
                            </div>
                            <div className="min-w-0 flex-1">
                              <p className="text-sm font-medium text-white truncate">
                                {item.title}
                              </p>
                              <p className="text-xs text-[#B3B3B3] truncate capitalize mt-0.5">
                                {item.mode === "scenario"
                                  ? item.intent === "starter"
                                    ? "Starter"
                                    : "Next move"
                                  : "Reply"}{" "}
                                · {item.tone} · {item.result.replies.length} tracks
                              </p>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              <div
                className={`${libraryTab === "recent" ? "hidden lg:flex" : "flex"} flex-col gap-5`}
              >
                  <div className="flex items-end justify-between gap-4 border-b border-white/10 pb-4">
                    <div>
                      <p className="text-xs font-medium text-[#B3B3B3]">
                        Your personal collection ·{" "}
                        <span className="tabular-nums">{savedLines.length}</span>{" "}
                        {savedLines.length === 1 ? "line" : "lines"}
                      </p>
                      <p className="text-sm text-[#B3B3B3] mt-1">
                        Tap any saved message to copy it immediately.
                      </p>
                    </div>
                    {savedLines.length > 0 && (
                      <ConfirmButton
                        label="Clear Saved"
                        icon={<Trash2 className="w-3.5 h-3.5" />}
                        onConfirm={() => setSavedLines([])}
                        className="px-3.5 py-2 min-h-[40px] rounded-full text-xs font-semibold text-[#B3B3B3] hover:text-white hover:bg-white/[0.08] transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0"
                      />
                    )}
                  </div>

                  {savedLines.length === 0 ? (
                    <div className="bg-[#181818] rounded-xl p-10 text-center flex flex-col items-center gap-4 border border-white/[0.06]">
                      <div className="w-12 h-12 rounded-full bg-[#242424] flex items-center justify-center text-[#B3B3B3]">
                        <Heart className="w-5 h-5" />
                      </div>
                      <div className="max-w-sm">
                        <h2 className="font-display font-bold text-base text-white">
                          No saved lines yet
                        </h2>
                        <p className="text-sm text-[#B3B3B3] mt-1">
                          Generate replies or conversation starters and tap the heart icon on your favorites to keep them here.
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => switchTab("scenario")}
                        className="mt-1 px-6 py-2.5 min-h-[44px] rounded-full bg-[#1DB954] hover:bg-[#1ED760] text-black text-sm font-bold transition-transform active:scale-[0.98]"
                      >
                        Try Scenario Studio
                      </button>
                    </div>
                  ) : (
                    <div className="flex flex-col gap-3 sm:gap-0">
                      {savedLines.map((item, idx) => (
                        <div
                          key={item.id}
                          onClick={() => copyToClipboard(item.text, idx)}
                          className="group flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 sm:gap-4 p-4 sm:px-3 sm:py-3.5 min-h-[60px] rounded-2xl sm:rounded-lg bg-[#181818] sm:bg-transparent border border-white/[0.06] sm:border-0 hover:bg-[#202020] sm:hover:bg-white/[0.07] transition-colors cursor-pointer"
                        >
                          <div className="flex items-start sm:items-center gap-3 sm:gap-4 min-w-0 flex-1">
                            <span className="hidden sm:inline-block w-6 text-right text-sm font-mono tabular-nums text-[#B3B3B3] shrink-0">
                              {String(idx + 1).padStart(2, "0")}
                            </span>
                            <div className="min-w-0 flex-1">
                              <p className="text-[15px] font-medium text-white leading-relaxed sm:leading-snug break-words">
                                {item.text}
                              </p>
                              <p className="text-xs text-[#B3B3B3] mt-1.5 sm:mt-1 capitalize tabular-nums">
                                <span className="sm:hidden font-mono">
                                  {String(idx + 1).padStart(2, "0")} ·{" "}
                                </span>
                                {item.tone}
                                {item.hint ? ` · ${item.hint}` : ""} ·{" "}
                                {item.mode === "scenario" ? "Scenario" : "Reply"}
                              </p>
                            </div>
                          </div>

                          <div className="flex items-center justify-between sm:justify-end gap-2 shrink-0 pt-2.5 sm:pt-0 border-t border-white/[0.06] sm:border-0">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setSavedLines((prev) =>
                                  prev.filter((s) => s.id !== item.id)
                                );
                              }}
                              className="min-h-[44px] sm:min-h-[40px] min-w-[44px] sm:min-w-[40px] flex items-center justify-center rounded-full text-[#1DB954] hover:bg-white/10 transition-colors"
                              title="Remove from saved"
                              aria-label="Remove from saved"
                            >
                              <Heart className="w-4 h-4 fill-[#1DB954]" />
                            </button>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                copyToClipboard(item.text, idx);
                              }}
                              className={`min-h-[44px] sm:min-h-[40px] px-5 sm:px-3 rounded-full text-xs font-bold sm:font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap ${
                                copiedIndex === idx
                                  ? "bg-[#1DB954] text-black"
                                  : "bg-[#242424] hover:bg-[#303030] text-white"
                              }`}
                            >
                              {copiedIndex === idx ? (
                                <>
                                  <Check className="w-3.5 h-3.5" />
                                  <span>Copied</span>
                                </>
                              ) : (
                                <>
                                  <Copy className="w-3.5 h-3.5 text-[#B3B3B3]" />
                                  <span>Copy</span>
                                </>
                              )}
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
              </div>
            </section>
          ) : (
            <div
              className={
                showSplit
                  ? "flex flex-col gap-6 xl:grid xl:grid-cols-12 xl:gap-6 xl:items-start"
                  : "flex flex-col gap-6"
              }
            >
              <div
                className={
                  showSplit
                    ? "xl:col-span-5 xl:sticky xl:top-6 flex flex-col gap-4"
                    : "flex flex-col gap-4"
                }
              >
              {/* COMPOSER SURFACE */}
              <section
                onDragOver={(e) => {
                  e.preventDefault();
                  setIsDragging(true);
                }}
                onDragLeave={() => setIsDragging(false)}
                onDrop={handleDrop}
                className={`bg-[#181818] rounded-2xl p-4 sm:p-6 flex flex-col gap-4 sm:gap-5 border transition-colors ${
                  isDragging ? "border-[#1DB954]" : "border-white/[0.06]"
                }`}
              >
                {/* Tool-Specific Quick Examples OR Scenario Studio Presets */}
                {currentTool ? (
                  <div className="flex flex-col gap-2">
                    <span className="text-xs text-[#B3B3B3]">
                      Try a quick example:
                    </span>
                    <div className="flex flex-wrap gap-2">
                      {currentTool.examples.map((ex) => (
                        <button
                          key={ex.label}
                          type="button"
                          onClick={() => applyToolExample(ex)}
                          className="px-3 py-1.5 min-h-[36px] rounded-lg bg-[#242424] hover:bg-[#2F2F2F] text-xs font-medium text-[#E5E5E5] transition-colors flex items-center gap-1 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1DB954]"
                        >
                          <span>{ex.label}</span>
                          <ArrowUpRight className="w-3 h-3 text-[#B3B3B3]" />
                        </button>
                      ))}
                    </div>
                  </div>
                ) : (
                  activeTab === "scenario" && (
                    <div className="flex flex-col gap-3.5">
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="inline-flex items-center bg-[#242424] p-1 rounded-lg">
                          <button
                            type="button"
                            onClick={() => {
                              cancelPending();
                              setScenarioIntent("starter");
                              setResult(null);
                            }}
                            className={`px-3.5 py-2 min-h-[36px] rounded-md text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                              scenarioIntent === "starter"
                                ? "bg-[#1DB954] text-black"
                                : "text-[#B3B3B3] hover:text-white"
                            }`}
                          >
                            Start a Convo
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              cancelPending();
                              setScenarioIntent("next_move");
                              setResult(null);
                            }}
                            className={`px-3.5 py-2 min-h-[36px] rounded-md text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                              scenarioIntent === "next_move"
                                ? "bg-[#1DB954] text-black"
                                : "text-[#B3B3B3] hover:text-white"
                            }`}
                          >
                            What to Send Now
                          </button>
                        </div>

                        <span className="text-xs text-[#B3B3B3]">
                          {scenarioIntent === "starter"
                            ? "Fresh openers & icebreakers"
                            : "Next move & follow-up lines"}
                        </span>
                      </div>

                      {/* Quick Scenario Buttons */}
                      <div className="flex flex-wrap gap-2">
                        {SCENARIO_PRESETS.map((preset) => (
                          <button
                            key={preset.id}
                            type="button"
                            onClick={() => applyPreset(preset)}
                            className="px-3 py-1.5 min-h-[36px] rounded-lg bg-[#242424] hover:bg-[#2F2F2F] text-xs font-medium text-[#E5E5E5] transition-colors flex items-center gap-1 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1DB954]"
                          >
                            <span>{preset.label}</span>
                            <ArrowUpRight className="w-3 h-3 text-[#B3B3B3]" />
                          </button>
                        ))}
                      </div>
                    </div>
                  )
                )}

                {/* Input Area */}
                <div className="flex flex-col gap-3">
                  <div className="flex items-center justify-between gap-2">
                    <label
                      htmlFor="context-input"
                      className="text-xs font-medium text-[#B3B3B3]"
                    >
                      {currentTool
                        ? currentTool.inputLabel
                        : activeTab === "scenario"
                        ? "Describe the scenario, relationship, or details to reference"
                        : "Paste their message or attach a chat screenshot"}
                    </label>
                    {message.length > 0 && (
                      <button
                        type="button"
                        onClick={handleClearText}
                        className="text-xs font-medium text-[#B3B3B3] hover:text-white px-3 py-1 min-h-[36px] sm:min-h-0 sm:px-2 rounded hover:bg-white/[0.06] transition-colors whitespace-nowrap shrink-0"
                      >
                        Clear text
                      </button>
                    )}
                  </div>

                  <textarea
                    ref={textareaRef}
                    id="context-input"
                    value={message}
                    onChange={handleTextChange}
                    onPaste={handlePaste}
                    onKeyDown={handleKeyDown}
                    onFocus={() => setIsInputFocused(true)}
                    onBlur={() => setIsInputFocused(false)}
                    maxLength={MAX_MESSAGE_CHARS}
                    placeholder={
                      currentTool
                        ? currentTool.placeholder
                        : activeTab === "scenario"
                        ? "Example: Matched on Hinge, they love matcha and travel, want a smooth opener that isn't boring..."
                        : "Paste what they texted you here (or attach a screenshot below)..."
                    }
                    rows={3}
                    className="w-full min-h-[92px] sm:min-h-[116px] bg-[#121212] border border-white/[0.08] focus:border-[#1DB954]/70 rounded-xl p-3.5 sm:p-4 text-base text-white placeholder:text-white/30 resize-y outline-none transition-colors leading-relaxed appearance-none"
                  />

                  {message.length >= MAX_MESSAGE_CHARS && (
                    <p className="text-xs text-amber-300">
                      {MAX_MESSAGE_CHARS.toLocaleString()} character limit reached. Longer text is cut off.
                    </p>
                  )}

                  {/* Screenshot & Paste Action Row */}
                  <div className="flex flex-wrap items-center justify-between gap-2.5">
                    <input
                      type="file"
                      ref={fileInputRef}
                      onChange={handleImageUpload}
                      accept="image/*"
                      className="hidden"
                    />

                    <div className="flex flex-wrap items-center gap-2">
                      {!image && !message.trim() && (
                        <button
                          type="button"
                          onClick={handlePasteButton}
                          className="px-3 py-2 min-h-[40px] rounded-lg bg-[#242424] hover:bg-[#2E2E2E] text-xs font-semibold text-[#E5E5E5] transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1DB954]"
                        >
                          <ClipboardPaste className="w-3.5 h-3.5 text-[#1DB954]" />
                          <span>Paste</span>
                        </button>
                      )}

                      {!image ? (
                        <button
                          type="button"
                          onClick={() => fileInputRef.current?.click()}
                          className="px-3 py-2 min-h-[40px] rounded-lg bg-[#242424] hover:bg-[#2E2E2E] text-xs font-semibold text-[#E5E5E5] transition-colors flex items-center gap-2 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1DB954]"
                        >
                          <Upload className="w-4 h-4 text-[#1DB954]" />
                          <span>
                            {activeTab === "scenario"
                              ? "Attach Screenshot"
                              : "Attach Screenshot"}
                          </span>
                        </button>
                      ) : (
                        <div className="flex items-center gap-3 p-2 pr-3 rounded-xl bg-[#242424] border border-white/10">
                          <img
                            src={`data:${imageMimeType};base64,${image}`}
                            className="h-12 w-12 object-cover rounded-lg border border-white/10 shrink-0"
                            alt="Attached conversation screenshot"
                          />
                          <div className="flex flex-col min-w-0">
                            <span className="text-xs font-semibold text-white">
                              Screenshot ready
                            </span>
                            <span className="text-xs text-[#B3B3B3]">
                              Text will be scanned on generate
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={clearImage}
                            className="min-h-[36px] min-w-[36px] rounded-full hover:bg-white/10 text-[#B3B3B3] hover:text-white flex items-center justify-center transition-colors ml-1"
                            title="Remove screenshot"
                          >
                            <X className="w-4 h-4" />
                          </button>
                        </div>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => setIsShort(!isShort)}
                      className={`px-3 py-2 min-h-[40px] rounded-lg text-xs font-semibold transition-colors border whitespace-nowrap shrink-0 ${
                        isShort
                          ? "bg-white text-black border-white"
                          : "bg-transparent border-white/15 text-[#B3B3B3] hover:text-white hover:border-white/30"
                      }`}
                    >
                      Short · {isShort ? "On" : "Off"}
                    </button>
                  </div>

                  {clipboardHint && (
                    <p className="text-xs text-[#1DB954]">{clipboardHint}</p>
                  )}
                </div>

                {/* Vibe Selector (Horizontal Swipe Rail on Mobile, Wrap Grid on >= sm) */}
                <div className="flex flex-col gap-2 pt-2 border-t border-white/[0.06]">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-medium text-[#B3B3B3]">
                      Choose your vibe
                    </span>
                    <span className="text-xs text-[#B3B3B3] truncate">
                      {activeToneObj.label} · {activeToneObj.description}
                    </span>
                  </div>

                  <div className="flex sm:flex-wrap gap-2 overflow-x-auto sm:overflow-visible no-scrollbar snap-x snap-mandatory -mx-1 px-1 py-0.5">
                    {TONES.map((tone) => {
                      const active = selectedTone === tone.id;
                      return (
                        <button
                          key={tone.id}
                          type="button"
                          onClick={() => handleToneSelect(tone.id)}
                          className={`snap-start px-3.5 py-2 min-h-[40px] rounded-full text-xs font-semibold transition-all whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1DB954] ${
                            active
                              ? "bg-[#1DB954] text-black font-bold"
                              : "bg-[#242424] text-[#E5E5E5] hover:bg-[#2F2F2F]"
                          }`}
                        >
                          {tone.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Primary CTA Row */}
                <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                  <span className="text-xs text-[#B3B3B3]">
                    {activeTab === "scenario"
                      ? scenarioIntent === "starter"
                        ? "Generates 5 conversation starters"
                        : "Generates 5 next-move messages"
                      : "Generates 5 tailored replies"}
                  </span>

                  <button
                    type="button"
                    onClick={() => handleGenerate()}
                    disabled={loading || (!message.trim() && !image)}
                    className="w-full sm:w-auto px-7 py-3 min-h-[48px] rounded-full bg-[#1DB954] hover:bg-[#1ED760] disabled:bg-[#2A2A2A] disabled:text-white/35 text-black font-bold text-sm transition-all active:scale-[0.98] flex items-center justify-center gap-2.5 whitespace-nowrap shrink-0 cursor-pointer disabled:cursor-not-allowed"
                  >
                    {loading ? (
                      <>
                        <div className="w-4 h-4 border-2 border-black/30 border-t-black rounded-full animate-spin" />
                        <span>
                          {image && !message.trim()
                            ? "Reading screenshot..."
                            : "Cooking mix..."}
                        </span>
                      </>
                    ) : (
                      <>
                        <Play className="w-4 h-4 fill-current" />
                        <span>
                          {currentTool
                            ? currentTool.ctaLabel
                            : activeTab === "scenario"
                            ? scenarioIntent === "starter"
                              ? "Get Starters"
                              : "Suggest What to Send"
                            : "Cook Best Replies"}
                        </span>
                      </>
                    )}
                  </button>
                </div>
              </section>

              {/* Error Banner */}
              {error && (
                <div
                  ref={errorRef}
                  role="alert"
                  className="p-4 rounded-xl bg-red-500/10 border border-red-500/25 text-red-300 text-sm font-medium text-center flex flex-col items-center gap-3"
                >
                  <span>{error}</span>
                  {error === retryableError && (
                    <button
                      type="button"
                      onClick={() => handleGenerate(undefined, undefined, result?.replies)}
                      className="px-4 py-2 min-h-[40px] rounded-full bg-white text-black text-xs font-bold"
                    >
                      Try again
                    </button>
                  )}
                </div>
              )}
              </div>

              <div
                className={
                  showSplit
                    ? "xl:col-span-7 min-w-0 flex flex-col gap-6"
                    : "min-w-0 flex flex-col gap-6"
                }
              >

              {/* Loading Skeleton (Spotify Tracklist Geometry) */}
              {loading && (
                <section className="flex flex-col gap-4 animate-pulse">
                  <div className="flex items-center gap-3.5 sm:gap-4">
                    <div className="w-12 h-12 sm:w-20 sm:h-20 rounded-xl sm:rounded-lg bg-[#242424] shrink-0" />
                    <div className="flex flex-col gap-2 flex-1 min-w-0">
                      <div className="h-3 w-28 bg-[#242424] rounded" />
                      <div className="h-5 sm:h-6 w-48 sm:w-56 max-w-full bg-[#242424] rounded" />
                      <div className="hidden sm:block h-3 w-72 max-w-full bg-[#242424] rounded" />
                    </div>
                  </div>
                  <div className="flex flex-col gap-3 sm:gap-2">
                    {[1, 2, 3, 4, 5].map((n) => (
                      <div
                        key={n}
                        className="h-28 sm:h-16 rounded-2xl sm:rounded-lg bg-[#181818] border border-white/[0.04]"
                      />
                    ))}
                  </div>
                </section>
              )}

              {/* RESULTS TRACKLIST */}
              <AnimatePresence mode="wait">
                {result && !loading && (
                  <motion.section
                    ref={resultsRef}
                    key="results-mix"
                    initial={{ opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -8 }}
                    transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
                    className="flex flex-col gap-4 sm:gap-5 scroll-mt-4"
                  >
                    {/* Compact Mobile Header -> Full Playlist Cover on Tablet/Desktop */}
                    <div className="flex flex-row items-center sm:items-end gap-3.5 sm:gap-5 pt-1 sm:pt-2">
                      {/* Custom Generative Mix Artwork */}
                      <div
                        className={`w-12 h-12 sm:w-28 sm:h-28 rounded-xl bg-gradient-to-br ${accent.coverBg} border ${accent.coverRing} shrink-0 p-2 sm:p-3 flex flex-col items-center justify-center sm:items-stretch sm:justify-between shadow-lg`}
                      >
                        <div className="hidden sm:flex items-center justify-between text-white/80">
                          <span className="text-[11px] font-bold tracking-wide uppercase">
                            {result.tone}
                          </span>
                          {currentMode === "scenario" ? (
                            <Compass className="w-4 h-4" />
                          ) : (
                            <MessageSquareText className="w-4 h-4" />
                          )}
                        </div>
                        <div className="sm:hidden text-white">
                          {currentMode === "scenario" ? (
                            <Compass className="w-5 h-5" />
                          ) : (
                            <MessageSquareText className="w-5 h-5" />
                          )}
                        </div>
                        <div className="hidden sm:block">
                          <p className="font-display font-bold text-sm text-white leading-tight">
                            {accent.label}
                          </p>
                          <p className="text-[11px] text-white/75 mt-0.5 tabular-nums">
                            {result.replies.length} tracks
                          </p>
                        </div>
                      </div>

                      <div className="flex flex-col gap-1 min-w-0 flex-1">
                        <p className="text-xs font-medium text-[#B3B3B3]">
                          {currentMode === "scenario"
                            ? scenarioIntent === "starter"
                              ? "Conversation Starters"
                              : "What to Send Now"
                            : "Reply Mix"}{" "}
                          · <span className="capitalize">{result.tone}</span> ·{" "}
                          <span className="tabular-nums">
                            {result.replies.length} options
                          </span>
                        </p>
                        <h2 className="font-display font-bold text-lg sm:text-3xl tracking-tight text-white leading-snug">
                          {result.contextAnalysis || "Ready to send"}
                        </h2>
                        {result.detectedText && (
                          <p className="text-xs text-[#B3B3B3] mt-0.5 line-clamp-2">
                            From screenshot: &ldquo;{result.detectedText}&rdquo;
                          </p>
                        )}
                      </div>
                    </div>

                    {resultMessage !== message.trim() && (
                      <p className="text-xs text-amber-300">
                        These replies are for your earlier message. Generate again to update them.
                      </p>
                    )}

                    {/* Tracklist Action Bar */}
                    <div className="flex flex-wrap items-center justify-between gap-2.5 border-b border-white/10 pb-3">
                      <div className="flex items-center gap-2 sm:gap-3">
                        <button
                          type="button"
                          onClick={() => handleGenerate(undefined, undefined, result.replies)}
                          className="px-4 py-2 min-h-[42px] sm:min-h-[40px] rounded-full bg-[#242424] hover:bg-[#2F2F2F] text-xs font-semibold text-white flex items-center gap-2 transition-colors whitespace-nowrap shrink-0"
                        >
                          <Shuffle className="w-3.5 h-3.5 text-[#1DB954]" />
                          <span>New Mix</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            const nextShort = !isShort;
                            setIsShort(nextShort);
                            handleGenerate(selectedTone, nextShort);
                          }}
                          className="px-4 py-2 min-h-[42px] sm:min-h-[40px] rounded-full bg-transparent hover:bg-white/[0.06] border border-white/15 text-xs font-semibold text-[#E5E5E5] transition-colors whitespace-nowrap shrink-0"
                        >
                          {isShort ? "Expand Length" : "Make Shorter"}
                        </button>
                      </div>

                      <span className="text-xs text-[#B3B3B3]">
                        <span className="sm:hidden">Tap any reply to copy</span>
                        <span className="hidden sm:inline">
                          Click any line to copy
                          <span className="hidden lg:inline"> · Keys 1–5</span>
                        </span>
                      </span>
                    </div>

                    {/* Clean Mobile Cards -> Desktop Spotify Tracklist Rows */}
                    <div className="flex flex-col gap-3 sm:gap-0">
                      {result.replies.map((reply, idx) => {
                        const saved = isLineSaved(reply);
                        const hint = result.strategyLabels?.[idx];
                        const isEditing = editingIndex === idx;
                        return (
                          <div
                            key={`${idx}-${reply.slice(0, 12)}`}
                            className="group flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 sm:gap-4 p-4 sm:px-3 sm:py-3.5 min-h-[64px] rounded-2xl sm:rounded-lg bg-[#181818] sm:bg-transparent border border-white/[0.06] sm:border-0 hover:bg-[#202020] sm:hover:bg-white/[0.07] transition-colors"
                          >
                            <div
                              role={isEditing ? undefined : "button"}
                              tabIndex={isEditing ? -1 : 0}
                              onClick={() => {
                                if (!isEditing) copyToClipboard(reply, idx);
                              }}
                              onKeyDown={(e) => {
                                if (!isEditing && (e.key === "Enter" || e.key === " ")) {
                                  e.preventDefault();
                                  copyToClipboard(reply, idx);
                                }
                              }}
                              className="flex items-start sm:items-center gap-3 sm:gap-4 min-w-0 flex-1 cursor-pointer rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1DB954]"
                            >
                              {/* Track Number -> Copy/Play Swap (Desktop/Tablet) */}
                              <div className="hidden sm:flex w-6 items-center justify-end shrink-0">
                                <span className="text-sm font-mono tabular-nums text-[#B3B3B3] group-hover:hidden">
                                  {String(idx + 1).padStart(2, "0")}
                                </span>
                                <Copy className="w-4 h-4 text-[#1DB954] hidden group-hover:block" />
                              </div>

                              <div className="min-w-0 flex-1">
                                {isEditing ? (
                                  <div
                                    className="flex flex-col gap-2.5"
                                    onClick={(e) => e.stopPropagation()}
                                  >
                                    <textarea
                                      value={editingText}
                                      onChange={(e) => setEditingText(e.target.value)}
                                      onFocus={() => setIsInputFocused(true)}
                                      onBlur={() => setIsInputFocused(false)}
                                      onKeyDown={(e) => {
                                        if (e.key === "Enter" && !e.shiftKey) {
                                          e.preventDefault();
                                          saveEditedReply(e, true);
                                        } else if (e.key === "Escape") {
                                          setEditingIndex(null);
                                          setEditingText("");
                                        }
                                      }}
                                      rows={2}
                                      autoFocus
                                      className="w-full bg-[#121212] border border-[#1DB954]/60 rounded-xl px-3 py-2.5 text-base sm:text-sm text-white outline-none resize-none leading-relaxed"
                                    />
                                    <div className="flex items-center gap-2">
                                      <button
                                        type="button"
                                        onClick={(e) => saveEditedReply(e, true)}
                                        className="px-4 py-2 min-h-[40px] rounded-full bg-[#1DB954] text-black text-xs font-bold"
                                      >
                                        Save &amp; Copy
                                      </button>
                                      <button
                                        type="button"
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          setEditingIndex(null);
                                          setEditingText("");
                                        }}
                                        className="px-4 py-2 min-h-[40px] rounded-full bg-[#242424] text-[#B3B3B3] hover:text-white text-xs font-semibold"
                                      >
                                        Cancel
                                      </button>
                                    </div>
                                  </div>
                                ) : (
                                  <>
                                    <p className="text-[15px] sm:text-base font-medium text-white leading-relaxed break-words">
                                      {reply}
                                    </p>
                                    <p className="text-xs text-[#B3B3B3] mt-1.5 sm:mt-1 tabular-nums">
                                      <span className="sm:hidden font-mono">
                                        {String(idx + 1).padStart(2, "0")} ·{" "}
                                      </span>
                                      {hint ? `${hint} · ` : ""}
                                      {formatWordCount(reply)}
                                    </p>
                                  </>
                                )}
                              </div>
                            </div>

                            {!isEditing && (
                              <div className="flex items-center justify-between sm:justify-end gap-2 sm:gap-1.5 shrink-0 pt-2.5 sm:pt-0 border-t border-white/[0.06] sm:border-0">
                                <div className="flex items-center gap-1 sm:gap-1.5">
                                  <button
                                    type="button"
                                    onClick={(e) => startEditingReply(e, idx, reply)}
                                    className="min-h-[44px] sm:min-h-[38px] min-w-[44px] sm:min-w-[38px] flex items-center justify-center rounded-full text-[#B3B3B3] hover:text-white hover:bg-white/10 transition-colors"
                                    title="Edit line before copying"
                                    aria-label="Edit line"
                                  >
                                    <Pencil className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
                                  </button>

                                  <button
                                    type="button"
                                    onClick={(e) => toggleSaveLine(e, reply, hint)}
                                    className={`min-h-[44px] sm:min-h-[38px] min-w-[44px] sm:min-w-[38px] flex items-center justify-center rounded-full hover:bg-white/10 transition-colors ${
                                      saved
                                        ? "text-[#1DB954]"
                                        : "text-[#B3B3B3] hover:text-white"
                                    }`}
                                    title={saved ? "Remove from saved" : "Save line"}
                                    aria-label={saved ? "Remove from saved" : "Save line"}
                                  >
                                    <Heart
                                      className={`w-4 h-4 ${
                                        saved ? "fill-[#1DB954]" : ""
                                      }`}
                                    />
                                  </button>

                                  {canNativeShare && (
                                    <button
                                      type="button"
                                      onClick={(e) => shareReply(e, reply)}
                                      className="sm:hidden min-h-[44px] min-w-[44px] flex items-center justify-center rounded-full text-[#B3B3B3] hover:text-white hover:bg-white/10 transition-colors"
                                      title="Share message"
                                      aria-label="Share message"
                                    >
                                      <Share2 className="w-4 h-4" />
                                    </button>
                                  )}
                                </div>

                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    copyToClipboard(reply, idx);
                                  }}
                                  className={`min-h-[44px] sm:min-h-[38px] px-5 sm:px-3.5 rounded-full text-xs font-bold sm:font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap ${
                                    copiedIndex === idx
                                      ? "bg-[#1DB954] text-black"
                                      : "bg-[#242424] text-white hover:bg-[#323232]"
                                  }`}
                                >
                                  {copiedIndex === idx ? (
                                    <>
                                      <Check className="w-3.5 h-3.5" />
                                      <span>Copied</span>
                                    </>
                                  ) : (
                                    <>
                                      <Copy className="w-3.5 h-3.5 text-[#B3B3B3]" />
                                      <span>Copy</span>
                                    </>
                                  )}
                                </button>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </motion.section>
                )}
              </AnimatePresence>

              {/* Tool-Specific Copy-Paste Scripts, Tips & Cross-Links (SEO + User Help) */}
              {currentTool && (
                <div className="pt-4 border-t border-white/[0.08] flex flex-col gap-6">
                  {currentTool.sampleScripts.length > 0 && (
                    <section className="flex flex-col gap-3">
                      <div className="flex items-center justify-between gap-2">
                        <h2 className="font-display font-semibold text-base text-white">
                          Copy-Paste Examples
                        </h2>
                        <span className="text-xs text-[#8E8E8E]">Tap any example to copy</span>
                      </div>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        {currentTool.sampleScripts.map((sample, sIdx) => (
                          <button
                            key={sample.situation}
                            type="button"
                            onClick={() => copyToClipboard(sample.line, 100 + sIdx)}
                            className="text-left bg-[#181818] hover:bg-[#222222] rounded-xl p-4 border border-white/[0.06] flex flex-col gap-1.5 transition-colors"
                          >
                            <span className="text-xs text-[#8E8E8E]">{sample.situation}</span>
                            <span className="text-sm font-medium text-white leading-snug">
                              &ldquo;{sample.line}&rdquo;
                            </span>
                          </button>
                        ))}
                      </div>
                    </section>
                  )}

                  {currentTool.avoidTips.length > 0 && (
                    <section className="bg-[#181818] rounded-xl p-4 border border-white/[0.06] flex flex-col gap-2">
                      <h2 className="font-display font-semibold text-sm text-white">
                        What to Avoid
                      </h2>
                      <ul className="flex flex-col gap-1.5 text-xs text-[#B3B3B3] list-disc list-inside">
                        {currentTool.avoidTips.map((tip) => (
                          <li key={tip}>{tip}</li>
                        ))}
                      </ul>
                    </section>
                  )}

                  {currentTool.faqs.length > 0 && (
                    <section className="flex flex-col gap-3">
                      <h2 className="font-display font-semibold text-base text-white">
                        Quick Tips &amp; FAQ
                      </h2>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        {currentTool.faqs.map((faq) => (
                          <div
                            key={faq.question}
                            className="bg-[#181818] rounded-xl p-4 border border-white/[0.06] flex flex-col gap-1.5"
                          >
                            <h3 className="text-sm font-semibold text-white">
                              {faq.question}
                            </h3>
                            <p className="text-xs text-[#B3B3B3] leading-relaxed">
                              {faq.answer}
                            </p>
                          </div>
                        ))}
                      </div>
                    </section>
                  )}

                  {currentTool.relatedSlugs.length > 0 && (
                    <section className="flex flex-col gap-2.5">
                      <h2 className="font-display font-semibold text-sm text-[#B3B3B3]">
                        Related Tools
                      </h2>
                      <div className="flex flex-wrap gap-2">
                        {currentTool.relatedSlugs.map((slug) => {
                          const rel = findToolByPath(slug);
                          if (!rel) return null;
                          return (
                            <a
                              key={rel.slug}
                              href={rel.slug}
                              onClick={(e) => {
                                e.preventDefault();
                                navigateToTool(rel);
                              }}
                              className="px-3 py-1.5 min-h-[36px] rounded-lg bg-[#181818] hover:bg-[#242424] border border-white/[0.06] text-xs font-medium text-[#E5E5E5] flex items-center gap-1 transition-colors"
                            >
                              <span>{rel.navLabel}</span>
                              <ArrowUpRight className="w-3 h-3 text-[#1DB954]" />
                            </a>
                          );
                        })}
                      </div>
                    </section>
                  )}
                </div>
              )}
              </div>
            </div>
          )}

          {/* Secondary Compact Tools Strip + Attribution Footer */}
          <footer className="mt-8 pt-5 border-t border-white/[0.06] flex flex-col gap-5 pb-4">
            <div className="flex flex-wrap items-center justify-center sm:justify-start gap-x-3 gap-y-0 sm:gap-y-2 text-xs text-[#8E8E8E]">
              <span className="font-medium text-[#B3B3B3]">Quick tools:</span>
              {PRIMARY_QUICK_TOOLS.map((tool, idx) => {
                const isActive = currentTool?.slug === tool.slug;
                return (
                  <React.Fragment key={tool.slug}>
                    <a
                      href={tool.slug}
                      onClick={(e) => {
                        e.preventDefault();
                        navigateToTool(tool);
                      }}
                      className={`inline-flex items-center min-h-[40px] sm:min-h-0 transition-colors whitespace-nowrap hover:underline underline-offset-4 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#1DB954] rounded ${
                        isActive
                          ? "text-[#1DB954] font-medium"
                          : "text-[#8E8E8E] hover:text-white"
                      }`}
                    >
                      {tool.navLabel}
                    </a>
                    {idx < PRIMARY_QUICK_TOOLS.length - 1 && (
                      <span aria-hidden="true" className="text-white/15">
                        ·
                      </span>
                    )}
                  </React.Fragment>
                );
              })}
              {currentTool && (
                <>
                  <span aria-hidden="true" className="text-white/15">
                    ·
                  </span>
                  <a
                    href="/"
                    onClick={(e) => {
                      e.preventDefault();
                      navigateToTool(null);
                    }}
                    className="inline-flex items-center min-h-[40px] sm:min-h-0 text-white/70 hover:text-white transition-colors whitespace-nowrap hover:underline underline-offset-4"
                  >
                    Main Studio
                  </a>
                </>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-2 text-xs text-[#8E8E8E] pt-1">
              <div className="flex items-center gap-1.5">
                <span>Made with</span>
                <Heart className="w-3.5 h-3.5 text-[#1DB954] fill-[#1DB954]" aria-label="love" />
                <span>by</span>
                <a
                  href="https://www.kumarharsh.in"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center min-h-[40px] sm:min-h-0 font-semibold text-white/80 hover:text-[#1DB954] transition-colors underline decoration-white/20 underline-offset-4"
                >
                  Harsh
                </a>
              </div>
              <span aria-hidden="true" className="text-white/15">
                ·
              </span>
              <button
                type="button"
                onClick={async () => {
                  const shareUrl = window.location.href;
                  if (canNativeShare) {
                    try {
                      await navigator.share({
                        title: document.title,
                        url: shareUrl,
                      });
                      return;
                    } catch {
                      // Fall back to copy
                    }
                  }
                  const ok = await copyTextSafely(shareUrl);
                  if (ok) {
                    setCopiedBanner("Link copied");
                    setTimeout(() => {
                      setCopiedBanner((prev) => (prev === "Link copied" ? null : prev));
                    }, 2400);
                  }
                }}
                className="inline-flex items-center min-h-[40px] sm:min-h-0 gap-1 text-[#8E8E8E] hover:text-white transition-colors"
              >
                <Share2 className="w-3 h-3" />
                <span>Share</span>
              </button>
            </div>
          </footer>
        </div>
      </main>

      {/* Copied Toast Notification */}
      <AnimatePresence>
        {copiedBanner && (
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 16 }}
            transition={{ duration: 0.16 }}
            className="fixed bottom-20 lg:bottom-6 left-1/2 -translate-x-1/2 z-50 px-4 py-2.5 rounded-full bg-[#1DB954] text-black text-xs font-bold shadow-xl flex items-center gap-2 max-w-[90vw]"
          >
            <Check className="w-4 h-4 shrink-0" />
            <span className="truncate">Copied to clipboard</span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Mobile Bottom Navigation Bar (Unifies labels & hides when keyboard input is active) */}
      <nav
        aria-label="Primary Navigation"
        className={`lg:hidden fixed bottom-0 inset-x-0 z-40 min-h-16 bg-black/95 backdrop-blur-md border-t border-white/10 grid grid-cols-3 items-center px-1 pb-[env(safe-area-inset-bottom)] transition-transform duration-150 ${
          isInputFocused ? "translate-y-full pointer-events-none" : "translate-y-0"
        }`}
      >
        <button
          type="button"
          onClick={() => switchTab("reply")}
          className={`flex flex-col items-center justify-center h-full gap-1 transition-colors ${
            !currentTool && activeTab === "reply" ? "text-[#1DB954]" : "text-[#B3B3B3]"
          }`}
        >
          <MessageSquareText className="w-5 h-5" />
          <span className="text-[11px] font-medium whitespace-nowrap">Reply</span>
        </button>

        <button
          type="button"
          onClick={() => switchTab("scenario")}
          className={`flex flex-col items-center justify-center h-full gap-1 transition-colors ${
            !currentTool && activeTab === "scenario" ? "text-[#1DB954]" : "text-[#B3B3B3]"
          }`}
        >
          <Compass className="w-5 h-5" />
          <span className="text-[10.5px] font-medium whitespace-nowrap">
            Scenario &amp; Starters
          </span>
        </button>

        <button
          type="button"
          onClick={() => switchTab("library")}
          className={`flex flex-col items-center justify-center h-full gap-1 transition-colors ${
            !currentTool && activeTab === "library" ? "text-[#1DB954]" : "text-[#B3B3B3]"
          }`}
        >
          <Library className="w-5 h-5" />
          <span className="text-[11px] font-medium whitespace-nowrap">
            Saved ({savedLines.length})
          </span>
        </button>
      </nav>
    </div>
  );
}
