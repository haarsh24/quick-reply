export type AppMode = "reply" | "scenario";
export type ScenarioIntent = "starter" | "next_move";

// Shared with the API so the UI and the server agree on the limits.
export const MAX_MESSAGE_CHARS = 4000;
export const MAX_IMAGE_BASE64_CHARS = 4_000_000;

export interface ReplyResponse {
  tone: string;
  replies: string[];
  strategyLabels?: string[];
  contextAnalysis?: string;
  detectedText?: string;
  mode?: AppMode;
  note?: string;
  engine?: "gemini-ai";
}

export const TONES = [
  { id: "casual",    label: "Casual",    description: "Relaxed & natural" },
  { id: "friendly",  label: "Friendly",  description: "Warm & positive" },
  { id: "rizz",      label: "Rizz",      description: "Smooth & effortless" },
  { id: "flirty",    label: "Flirty",    description: "Playful & charming" },
  { id: "funny",     label: "Funny",     description: "Light humor" },
  { id: "witty",     label: "Witty",     description: "Clever & dry" },
  { id: "comfort",   label: "Comfort",   description: "Empathetic & steady" },
  { id: "corporate", label: "Corporate", description: "Polite & sharp" },
  { id: "roast",     label: "Roast",     description: "Playful teasing" },
];

export const SCENARIO_PRESETS = [
  {
    id: "dating-opener",
    label: "Dating app match",
    intent: "starter" as ScenarioIntent,
    tone: "rizz",
    prompt: "Matched on Hinge, they love matcha, vintage cameras, and golden retrievers.",
  },
  {
    id: "double-text",
    label: "Reconnect / Double text",
    intent: "next_move" as ScenarioIntent,
    tone: "casual",
    prompt: "We talked a lot two weeks ago then the chat went quiet. Want to restart without sounding needy.",
  },
  {
    id: "ask-out",
    label: "Ask them out",
    intent: "next_move" as ScenarioIntent,
    tone: "flirty",
    prompt: "We've been bantering on Instagram DMs for a few days and I want to ask them out for drinks or coffee this week.",
  },
  {
    id: "work-nudge",
    label: "Work follow-up",
    intent: "next_move" as ScenarioIntent,
    tone: "corporate",
    prompt: "Sent an update to my manager on Tuesday about time off and project timelines, still waiting on a reply.",
  },
  {
    id: "friend-checkin",
    label: "Check in on a friend",
    intent: "starter" as ScenarioIntent,
    tone: "comfort",
    prompt: "Close friend has been overwhelmed with work and life lately and I want to check in gently.",
  },
  {
    id: "decline-smooth",
    label: "Decline plans smoothly",
    intent: "next_move" as ScenarioIntent,
    tone: "casual",
    prompt: "Invited to a group hangout tonight but my social battery is zero and I want to reschedule politely.",
  },
];

const GENERIC_ERROR = "Couldn't generate replies. Please try again.";
// Longer than the server's own time budget, so a slow model can fall back to another.
const REQUEST_TIMEOUT_MS = 50_000;

export async function generateReplies(
  message: string,
  tone: string,
  isShort: boolean = false,
  imageData?: { data: string; mimeType: string },
  mode: AppMode = "reply",
  intent: ScenarioIntent = "starter",
  exclude: string[] = []
): Promise<ReplyResponse> {
  if (!message.trim() && !imageData) {
    throw new Error(
      mode === "scenario"
        ? "Describe your scenario first so we can suggest what to send."
        : "Message or screenshot is required to generate replies."
    );
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  let res: Response;
  let data: any;
  try {
    res = await fetch("/api/generate-replies", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ message, tone, isShort, imageData, mode, intent, exclude }),
      signal: controller.signal,
    });
    data = await res.json().catch(() => null);
  } catch {
    if (controller.signal.aborted) throw new Error("That's taking too long. Please try again.");
    throw new Error("Couldn't reach Reply Bro. Check your connection and try again.");
  } finally {
    clearTimeout(timer);
  }

  if (!res.ok) throw new Error(data?.error || GENERIC_ERROR);
  if (!Array.isArray(data?.replies) || data.replies.length === 0) throw new Error(GENERIC_ERROR);
  return data as ReplyResponse;
}
