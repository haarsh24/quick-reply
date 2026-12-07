import type { AppMode, ScenarioIntent } from "./gemini";

export type ToolSlug =
  | "/screenshot-reply-generator"
  | "/hinge-conversation-starters"
  | "/how-to-reply-to-dry-texts"
  | "/double-text-generator"
  | "/polite-work-follow-up";

export interface ToolExample {
  label: string;
  text: string;
  tone?: string;
}

export interface ToolFAQ {
  question: string;
  answer: string;
}

export interface ToolConfig {
  slug: ToolSlug;
  navLabel: string;
  shortDesc: string;
  headline: string;
  subheadline: string;
  seoTitle: string;
  seoDescription: string;
  mode: AppMode;
  intent: ScenarioIntent;
  defaultTone: string;
  defaultShort?: boolean;
  inputLabel: string;
  placeholder: string;
  ctaLabel: string;
  emphasizeScreenshot?: boolean;
  examples: ToolExample[];
  faqs: ToolFAQ[];
}

export const TOOL_ROUTES: ToolConfig[] = [
  {
    slug: "/screenshot-reply-generator",
    navLabel: "Screenshot Reply Generator",
    shortDesc: "Upload any chat screenshot for instant replies",
    headline: "Screenshot Reply Generator",
    subheadline:
      "Upload or paste a screenshot from iMessage, WhatsApp, Instagram, or dating apps to get 5 natural replies.",
    seoTitle: "Screenshot Reply Generator – AI Chat Reader | Reply Bro",
    seoDescription:
      "Upload or paste any chat screenshot and get 5 human-sounding replies tailored to the conversation and your chosen vibe.",
    mode: "reply",
    intent: "starter",
    defaultTone: "rizz",
    inputLabel: "Drop or paste a chat screenshot + optional context note",
    placeholder: "Optional: add context like 'we went out once' or 'she said this jokingly'...",
    ctaLabel: "Generate Screenshot Replies",
    emphasizeScreenshot: true,
    examples: [
      {
        label: "Sample: Mixed-signal text",
        text: "They texted: 'haha maybe we'll see how busy my week gets'",
        tone: "rizz",
      },
      {
        label: "Sample: Late night DM",
        text: "They replied to my story: 'wait where is this spot??'",
        tone: "flirty",
      },
      {
        label: "Sample: Awkward group chat",
        text: "Friend said: 'bro you actually left the party at 9pm?'",
        tone: "funny",
      },
    ],
    faqs: [
      {
        question: "How does the Screenshot Reply Generator work?",
        answer:
          "Attach or paste any conversation screenshot. The app reads the text in the image, analyzes the subtext, and generates 5 ready-to-send replies matching your selected tone.",
      },
      {
        question: "Which messaging apps are supported?",
        answer:
          "It works with screenshots from iMessage, WhatsApp, Instagram DMs, Hinge, Tinder, Bumble, Slack, and SMS.",
      },
    ],
  },
  {
    slug: "/hinge-conversation-starters",
    navLabel: "Hinge Conversation Starters",
    shortDesc: "Stand-out openers for Hinge prompts and photos",
    headline: "Hinge Conversation Starters",
    subheadline:
      "Describe their Hinge prompt, photo, or bio details to get clever, low-effort openers that actually get replies.",
    seoTitle: "Hinge Conversation Starters – Custom Prompt Openers | Reply Bro",
    seoDescription:
      "Turn any Hinge prompt or profile photo into 5 clever, personalized conversation starters that stand out from generic 'hey' messages.",
    mode: "scenario",
    intent: "starter",
    defaultTone: "rizz",
    inputLabel: "Describe their Hinge prompt, bio, or photo detail",
    placeholder:
      "Example: Their prompt says 'green flag: making homemade pasta' and they have a photo hiking with a dog...",
    ctaLabel: "Get Hinge Openers",
    examples: [
      {
        label: "Prompt: Homemade pasta / cooking",
        text: "Matched on Hinge, their prompt says green flags include making pasta from scratch and spicy margaritas.",
        tone: "flirty",
      },
      {
        label: "Prompt: Travel & coffee obsession",
        text: "Hinge profile says they judge cities by their iced matcha and always carry a film camera.",
        tone: "rizz",
      },
      {
        label: "Prompt: Debate / hot take",
        text: "Their Hinge prompt asks 'what is your most controversial food opinion?' and they love sushi.",
        tone: "funny",
      },
    ],
    faqs: [
      {
        question: "What makes a good Hinge conversation starter?",
        answer:
          "Reference one specific detail from their prompt or photo with light curiosity or playful banter, and keep it to one or two easy-to-answer lines.",
      },
      {
        question: "Can I upload a screenshot of their Hinge profile?",
        answer:
          "Yes—you can attach or paste a screenshot of their Hinge prompt directly below and combine it with your preferred tone.",
      },
    ],
  },
  {
    slug: "/how-to-reply-to-dry-texts",
    navLabel: "Dry Text Reply Helper",
    shortDesc: "Turn 'haha', 'lol', or 'k' back into a real chat",
    headline: "Dry Text Reply Generator",
    subheadline:
      "Paste a dry one-word reply like 'haha', 'lol', or 'cool' and get playful lines that revive the conversation.",
    seoTitle: "How to Reply to Dry Texts – Smart Comebacks | Reply Bro",
    seoDescription:
      "Stuck on 'haha', 'lol', or 'k'? Paste any dry text to get 5 witty, rizz, or casual replies that spark momentum without overtrying.",
    mode: "reply",
    intent: "next_move",
    defaultTone: "witty",
    inputLabel: "Paste the dry text you received",
    placeholder: "Example: 'haha yeah', 'lol crazy', 'cool', or 'idk maybe'...",
    ctaLabel: "Revive This Chat",
    examples: [
      {
        label: "\"haha\"",
        text: "haha",
        tone: "witty",
      },
      {
        label: "\"lol that's crazy\"",
        text: "lol that's crazy",
        tone: "funny",
      },
      {
        label: "\"idk maybe\"",
        text: "idk maybe we'll see",
        tone: "rizz",
      },
    ],
    faqs: [
      {
        question: "How should you reply to a dry text like 'haha' or 'lol'?",
        answer:
          "Avoid writing a long paragraph back. Match the energy with a light tease, pivot to a playful question, or leave space so you don't carry the whole chat alone.",
      },
      {
        question: "When should I switch tones?",
        answer:
          "Use Witty or Funny to playfully call out a low-effort text, or Rizz for an unbothered pivot toward making plans.",
      },
    ],
  },
  {
    slug: "/double-text-generator",
    navLabel: "Double Text Generator",
    shortDesc: "Restart quiet threads without sounding needy",
    headline: "Double Text Generator",
    subheadline:
      "Describe how long the chat has been quiet and get smooth, zero-pressure messages to restart the conversation.",
    seoTitle: "Double Text Generator – Smooth Follow-Up Texts | Reply Bro",
    seoDescription:
      "Restart a quiet text thread or recover from being left on read with 5 confident, low-pressure double-text lines.",
    mode: "scenario",
    intent: "next_move",
    defaultTone: "casual",
    inputLabel: "Describe the conversation pause or what you last talked about",
    placeholder:
      "Example: We were talking about trying a taco spot 5 days ago, then they stopped replying...",
    ctaLabel: "Get Double Texts",
    examples: [
      {
        label: "Quiet after talking about plans",
        text: "We talked about grabbing coffee this week 4 days ago and they stopped replying.",
        tone: "casual",
      },
      {
        label: "Left on read after a good date",
        text: "Had a great first date on Saturday, sent a text Sunday, haven't heard back in 3 days.",
        tone: "rizz",
      },
      {
        label: "Haven't texted a crush in weeks",
        text: "We haven't talked in two weeks since things got busy and I want to break the ice playfully.",
        tone: "funny",
      },
    ],
    faqs: [
      {
        question: "How do you double text without sounding needy?",
        answer:
          "Never ask 'did you see my last text?' Instead, bring fresh energy—share a quick callback, a light joke, or an easy low-pressure check-in.",
      },
      {
        question: "How long should I wait before sending a double text?",
        answer:
          "Usually 2 to 5 days gives people natural breathing room before sending a casual reset.",
      },
    ],
  },
  {
    slug: "/polite-work-follow-up",
    navLabel: "Polite Work Follow-Up",
    shortDesc: "Crisp reminders for bosses, clients, and recruiters",
    headline: "Polite Work Follow-Up",
    subheadline:
      "Describe what you're waiting on and get clear, human follow-ups for Slack, Teams, or email without sounding pushy.",
    seoTitle: "Polite Work Follow-Up Generator – Emails & Slack | Reply Bro",
    seoDescription:
      "Generate crisp, polite follow-up messages for managers, recruiters, and clients without sounding passive-aggressive.",
    mode: "scenario",
    intent: "next_move",
    defaultTone: "corporate",
    inputLabel: "Describe who you are messaging and what you need an update on",
    placeholder:
      "Example: Sent my PTO request to my manager on Tuesday and need approval before booking flights...",
    ctaLabel: "Draft Work Follow-Up",
    examples: [
      {
        label: "Manager PTO / time-off nudge",
        text: "Sent my leave request to my manager on Tuesday and still waiting on confirmation.",
        tone: "corporate",
      },
      {
        label: "Post-interview recruiter check-in",
        text: "Finished my final round interview 5 business days ago and want to follow up politely with the recruiter.",
        tone: "corporate",
      },
      {
        label: "Client feedback reminder",
        text: "Shared the project proposal with a client last week and need their sign-off to hit Friday's deadline.",
        tone: "friendly",
      },
    ],
    faqs: [
      {
        question: "How do I follow up at work without saying 'just circling back'?",
        answer:
          "Anchor on a clear deadline, offer two simple options, or make it easy for them to reply with a quick yes/no.",
      },
      {
        question: "Can I make the message friendlier for Slack?",
        answer:
          "Yes—switch the vibe to Friendly for warm coworker chats, or Corporate for concise client and executive messages.",
      },
    ],
  },
];

export function findToolByPath(pathname: string): ToolConfig | null {
  const normalized = pathname.replace(/\/+$/, "") || "/";
  return TOOL_ROUTES.find((t) => t.slug === normalized) || null;
}
