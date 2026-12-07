import { generateMoodReplies } from "./moodreply-engine";
import { generateScenarioSuggestions, type ScenarioIntent } from "./scenario-engine";

export type AppMode = "reply" | "scenario";
export type { ScenarioIntent };

export interface ReplyResponse {
  tone: string;
  replies: string[];
  strategyLabels?: string[];
  contextAnalysis?: string;
  detectedText?: string;
  mode?: AppMode;
  note?: string;
  engine?: "gemini-ai" | "contextual-nlp" | "ocr-nlp";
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

export async function generateReplies(
  message: string,
  tone: string,
  isShort: boolean = false,
  imageData?: { data: string; mimeType: string },
  mode: AppMode = "reply",
  intent: ScenarioIntent = "starter"
): Promise<ReplyResponse> {
  if (!message.trim() && !imageData) {
    throw new Error(
      mode === "scenario"
        ? "Describe your scenario first so we can suggest what to send."
        : "Message or screenshot is required to generate replies."
    );
  }

  try {
    const res = await fetch("/api/generate-replies", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ message, tone, isShort, imageData, mode, intent }),
    });

    if (res.ok) {
      const data = await res.json();
      if (data.replies && Array.isArray(data.replies) && data.replies.length > 0) {
        return data as ReplyResponse;
      }
    }
  } catch {
    // Fallback to local engine if network fails
  }

  if (mode === "scenario") {
    return generateScenarioSuggestions(message.trim(), intent, tone, isShort);
  }

  const fallbackInput = message.trim() || (imageData ? "conversation screenshot" : "hey");
  return generateMoodReplies(fallbackInput, tone, isShort);
}
