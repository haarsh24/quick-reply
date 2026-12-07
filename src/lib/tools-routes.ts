import type { AppMode, ScenarioIntent } from "./gemini.js";

export type ToolSlug =
  | "/screenshot-reply-generator"
  | "/hinge-conversation-starters"
  | "/how-to-reply-to-dry-texts"
  | "/double-text-generator"
  | "/polite-work-follow-up"
  | "/how-to-reply-to-wyd"
  | "/how-to-ask-someone-out-over-text"
  | "/how-to-decline-plans-politely"
  | "/what-to-text-your-crush-first";

export interface ToolExample {
  label: string;
  text: string;
  tone?: string;
}

export interface ToolFAQ {
  question: string;
  answer: string;
}

export interface ToolSampleScript {
  situation: string;
  line: string;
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
  isPrimaryQuickTool?: boolean;
  inputLabel: string;
  placeholder: string;
  ctaLabel: string;
  emphasizeScreenshot?: boolean;
  examples: ToolExample[];
  sampleScripts: ToolSampleScript[];
  avoidTips: string[];
  relatedSlugs: ToolSlug[];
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
      "Upload or paste any chat screenshot from iMessage, WhatsApp, Hinge, or Instagram and get 5 human-sounding replies tailored to your vibe.",
    mode: "reply",
    intent: "starter",
    defaultTone: "rizz",
    isPrimaryQuickTool: true,
    inputLabel: "Drop or paste a chat screenshot + optional context note",
    placeholder:
      "Optional: add context like 'we went out once' or 'she said this jokingly'...",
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
    sampleScripts: [
      {
        situation: "Story reply: 'wait where is this spot??'",
        line: "secret spot — i might show you if you ask nicely",
      },
      {
        situation: "Mixed signal: 'maybe we'll see how busy my week gets'",
        line: "zero stress if you're swamped, just let me know when you're actually free",
      },
      {
        situation: "Late reply: 'omg sorry i fell asleep'",
        line: "all good, hope you got good sleep — what's your week looking like?",
      },
      {
        situation: "Playful tease: 'you're trouble lol'",
        line: "only the good kind of trouble, i promise",
      },
    ],
    avoidTips: [
      "Don't reply with a wall of text when their screenshot message is one short line.",
      "Avoid asking 'what did you mean by that?'—match the energy or pivot lightly instead.",
    ],
    relatedSlugs: [
      "/how-to-reply-to-dry-texts",
      "/hinge-conversation-starters",
      "/double-text-generator",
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
    seoTitle: "Hinge Conversation Starters – Prompt Openers | Reply Bro",
    seoDescription:
      "Turn any Hinge prompt, bio, or profile photo into 5 clever, personalized conversation starters that stand out from generic 'hey' texts.",
    mode: "scenario",
    intent: "starter",
    defaultTone: "rizz",
    isPrimaryQuickTool: true,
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
    sampleScripts: [
      {
        situation: "Travel & iced coffee prompt",
        line: "bold claim on the iced matcha — what's the #1 spot in the city right now?",
      },
      {
        situation: "Dog / pet photo",
        line: "honestly swiped right mostly for your dog, when do i get an introduction?",
      },
      {
        situation: "Cooking / pasta green flag",
        line: "homemade pasta and spicy margs is a dangerous combo — what's your signature dish?",
      },
      {
        situation: "Generic profile with great smile",
        line: "okay you look like trouble in the best way — how's your week treating you?",
      },
    ],
    avoidTips: [
      "Skip 'hey how are you' or single-word likes—reference one specific prompt or photo detail.",
      "Keep your opener under 2 sentences so replying feels effortless on their phone.",
    ],
    relatedSlugs: [
      "/what-to-text-your-crush-first",
      "/how-to-ask-someone-out-over-text",
      "/screenshot-reply-generator",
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
          "Yes—you can attach or paste a screenshot of their Hinge prompt directly above and combine it with your preferred tone.",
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
    isPrimaryQuickTool: true,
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
    sampleScripts: [
      {
        situation: "They replied: 'haha'",
        line: "careful not to pull a muscle typing all that out",
      },
      {
        situation: "They replied: 'lol that's crazy'",
        line: "my back hurts a little from carrying this chat, not gonna lie",
      },
      {
        situation: "They replied: 'cool' or 'nice'",
        line: "you're definitely better in person than over text — let's test that theory this week",
      },
      {
        situation: "They replied: 'idk maybe'",
        line: "no pressure either way, let me know when you actually know your week",
      },
    ],
    avoidTips: [
      "Never double down with three follow-up questions after a one-word 'haha' or 'k'.",
      "If they keep giving dry replies twice in a row, pull back playfully or leave space.",
    ],
    relatedSlugs: [
      "/how-to-reply-to-wyd",
      "/double-text-generator",
      "/screenshot-reply-generator",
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
      "Restart a quiet text thread or recover from being left on read with 5 confident, low-pressure double-text lines that never feel needy.",
    mode: "scenario",
    intent: "next_move",
    defaultTone: "casual",
    isPrimaryQuickTool: true,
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
    sampleScripts: [
      {
        situation: "Chat went quiet for 3–5 days",
        line: "looks like life got busy — hit me up when you're free for that drink",
      },
      {
        situation: "Resetting playfully after a pause",
        line: "sending this before i have to send a carrier pigeon lol, how's your week?",
      },
      {
        situation: "Zero-pressure callback",
        line: "walked past that spot we talked about earlier and thought of you — hope your week's solid",
      },
      {
        situation: "Clean ball-in-their-court nudge",
        line: "all good if your schedule's packed right now, drop me a line whenever things calm down",
      },
    ],
    avoidTips: [
      "Never start with 'did you see my text?', 'hello??', or 'guessing you're ignoring me'.",
      "Always bring fresh, light energy or a clean out instead of referencing the silence awkwardly.",
    ],
    relatedSlugs: [
      "/how-to-reply-to-dry-texts",
      "/how-to-ask-someone-out-over-text",
      "/what-to-text-your-crush-first",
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
    seoTitle: "Polite Work Follow-Up Generator – Slack & Email | Reply Bro",
    seoDescription:
      "Generate crisp, polite follow-up messages for managers, recruiters, and clients without sounding passive-aggressive or robotic.",
    mode: "scenario",
    intent: "next_move",
    defaultTone: "corporate",
    isPrimaryQuickTool: true,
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
    sampleScripts: [
      {
        situation: "Recruiter check-in after interview",
        line: "hi! checking in on timeline updates since our conversation last week — still very excited about the team.",
      },
      {
        situation: "Manager approval nudge",
        line: "quick bump on my PTO request for next month so i can lock in travel once approved. thanks!",
      },
      {
        situation: "Client feedback reminder",
        line: "hi! floating the proposal back up so we can stay on track for Friday — happy to tweak anything.",
      },
      {
        situation: "Teammate Slack check-in",
        line: "hey, quick ping on the draft when you have a spare minute — let me know if you need anything from me!",
      },
    ],
    avoidTips: [
      "Skip passive-aggressive clichés like 'Per my last email' or 'Just circling back again'.",
      "Anchor on a clear date or offer two simple yes/no options so they can reply in 10 seconds.",
    ],
    relatedSlugs: [
      "/how-to-decline-plans-politely",
      "/double-text-generator",
      "/screenshot-reply-generator",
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
  {
    slug: "/how-to-reply-to-wyd",
    navLabel: "How to Reply to 'WYD'",
    shortDesc: "Clever & flirty replies when someone texts 'wyd'",
    headline: "How to Reply to 'WYD'",
    subheadline:
      "Turn a low-effort 'wyd' or 'what are you up to' text into banter, plans, or flirty momentum.",
    seoTitle: "How to Reply to 'WYD' – Clever & Flirty Ideas | Reply Bro",
    seoDescription:
      "Never reply 'nm u' again. Get 5 witty, flirty, or casual ways to reply to 'wyd' that keep the conversation fun and moving forward.",
    mode: "reply",
    intent: "next_move",
    defaultTone: "flirty",
    isPrimaryQuickTool: false,
    inputLabel: "Paste the 'wyd' message + any context (crush, friend, late night)",
    placeholder: "Example: 'wyd' or 'wyd tonight?' from someone i've been flirting with...",
    ctaLabel: "Get 'WYD' Replies",
    examples: [
      {
        label: "\"wyd\" (from a crush)",
        text: "wyd",
        tone: "flirty",
      },
      {
        label: "\"wyd tonight\"",
        text: "wyd tonight?",
        tone: "rizz",
      },
      {
        label: "\"wyd\" (casual banter)",
        text: "wyd rn",
        tone: "funny",
      },
    ],
    sampleScripts: [
      {
        situation: "Flirty reply to 'wyd'",
        line: "debating whether to be productive or let you distract me",
      },
      {
        situation: "Smooth pivot to plans",
        line: "about to grab food in an hour — unless you have a better idea",
      },
      {
        situation: "Funny comeback",
        line: "staring at my phone waiting for a more specific question, apparently",
      },
      {
        situation: "Casual & playful",
        line: "surviving the day cleanly, what are you getting into tonight?",
      },
    ],
    avoidTips: [
      "Avoid replying with 'nm u' (nothing much, you?)—it kills momentum immediately.",
      "Give them a playful hook or hint at what you're doing so they have something to riff on.",
    ],
    relatedSlugs: [
      "/how-to-reply-to-dry-texts",
      "/how-to-ask-someone-out-over-text",
      "/screenshot-reply-generator",
    ],
    faqs: [
      {
        question: "What is the best reply to 'wyd' from a crush?",
        answer:
          "Playfully tease them or give a hint of what you're up to—like 'debating whether to behave or hang out with you'—instead of a dead-end 'nothing much'.",
      },
      {
        question: "How do I reply to a late-night 'wyd' text?",
        answer:
          "Keep it light and confident in Rizz or Casual mode, or flip the question back so you stay in control of the plans.",
      },
    ],
  },
  {
    slug: "/how-to-ask-someone-out-over-text",
    navLabel: "Ask Someone Out Over Text",
    shortDesc: "Smooth, confident ways to turn texting into a real date",
    headline: "Ask Someone Out Over Text",
    subheadline:
      "Describe who you're talking to and get low-pressure, confident ways to ask them for coffee, drinks, or a date.",
    seoTitle: "How to Ask Someone Out Over Text – Smooth Ideas | Reply Bro",
    seoDescription:
      "Stop getting stuck in endless texting. Describe your vibe and get 5 natural, confident ways to ask someone out for coffee, drinks, or a date.",
    mode: "scenario",
    intent: "next_move",
    defaultTone: "rizz",
    isPrimaryQuickTool: false,
    inputLabel: "Describe how long you've talked & what vibe/activity fits",
    placeholder:
      "Example: We've been messaging on Instagram for 4 days about tacos and live music, want to ask them out...",
    ctaLabel: "Draft Date Invite",
    examples: [
      {
        label: "IG DMs -> Coffee/drinks",
        text: "We've been bantering on Instagram DMs for a few days and I want to ask them out for drinks or coffee this week.",
        tone: "rizz",
      },
      {
        label: "Hinge match -> First date",
        text: "Matched on Hinge and talked about trying a new taco spot — want to set a date this Thursday or Friday.",
        tone: "flirty",
      },
      {
        label: "Low-pressure casual invite",
        text: "Known this coworker-friend outside work for a bit and want to invite them casually for coffee this weekend.",
        tone: "casual",
      },
    ],
    sampleScripts: [
      {
        situation: "Direct & confident (Rizz)",
        line: "you're way too fun to keep on text — free for a drink Thursday evening?",
      },
      {
        situation: "Smooth topic bridge",
        line: "we keep talking about that spot, we might as well actually test it out together this week",
      },
      {
        situation: "Flirty & playful",
        line: "tell me what evening you're free so i can steal you for coffee or drinks",
      },
      {
        situation: "Zero-pressure option",
        line: "what's your week looking like? down to grab a quick coffee Thursday or Saturday if you're free",
      },
    ],
    avoidTips: [
      "Avoid vague phrasing like 'we should totally hang out sometime'—propose a concrete idea or two days.",
      "Keep it confident and easy to accept or counter-propose without writing a speech.",
    ],
    relatedSlugs: [
      "/hinge-conversation-starters",
      "/what-to-text-your-crush-first",
      "/double-text-generator",
    ],
    faqs: [
      {
        question: "When should you ask someone out over text?",
        answer:
          "Once there is easy banter or shared laughter (usually 5–15 messages on dating apps or a few days of chatting), pivot cleanly while momentum is high.",
      },
      {
        question: "Should I suggest a specific day when asking someone out?",
        answer:
          "Yes—offering a specific day or two options like 'Thursday or Saturday' gets far higher reply rates than 'whenever you're free'.",
      },
    ],
  },
  {
    slug: "/how-to-decline-plans-politely",
    navLabel: "Decline Plans Politely",
    shortDesc: "Say no or raincheck cleanly without awkwardness",
    headline: "How to Decline Plans Politely",
    subheadline:
      "Describe the invite you want to turn down or reschedule and get honest, warm texts with zero guilt.",
    seoTitle: "How to Decline Plans Politely Over Text | Reply Bro",
    seoDescription:
      "Need to say no or take a raincheck? Describe the situation and get 5 polite, natural texts to cancel or reschedule without hurting feelings.",
    mode: "scenario",
    intent: "next_move",
    defaultTone: "casual",
    isPrimaryQuickTool: false,
    inputLabel: "Describe the plans you need to decline or reschedule",
    placeholder:
      "Example: Friend invited me out tonight but my social battery is zero and I want to reschedule politely...",
    ctaLabel: "Draft Polite Decline",
    examples: [
      {
        label: "Low social battery tonight",
        text: "Invited to a group hangout tonight but my social battery is zero and I want to reschedule politely.",
        tone: "casual",
      },
      {
        label: "Declining a second date gently",
        text: "They asked for a second date, they're nice but I didn't feel romantic chemistry and want to decline kindly.",
        tone: "comfort",
      },
      {
        label: "Declining extra work/meeting",
        text: "Coworker asked me to join an extra project meeting Friday afternoon, need to politely decline due to deadlines.",
        tone: "corporate",
      },
    ],
    sampleScripts: [
      {
        situation: "Raincheck with a friend",
        line: "really appreciate the invite, but my battery is completely drained tonight — can we reschedule for next week?",
      },
      {
        situation: "Saying no without over-explaining",
        line: "thanks so much for thinking of me! i can't swing it this weekend, hope you all have the best time",
      },
      {
        situation: "Gentle honesty after a first date",
        line: "had a genuinely nice time meeting you, just didn't feel the romantic spark on my end — wishing you the best!",
      },
      {
        situation: "Polite work decline",
        line: "thanks for looping me in! my bandwidth is locked on Friday's launch, so i'll have to pass on this one",
      },
    ],
    avoidTips: [
      "Don't invent elaborate fake emergencies—simple honesty ('recharging tonight') feels much more genuine.",
      "Only offer a reschedule ('how about next week?') if you actually want to meet up later.",
    ],
    relatedSlugs: [
      "/polite-work-follow-up",
      "/double-text-generator",
      "/screenshot-reply-generator",
    ],
    faqs: [
      {
        question: "How do you cancel plans over text without sounding rude?",
        answer:
          "Give them an early heads-up, thank them for the invite, keep the reason simple, and suggest a new day if you want to reschedule.",
      },
      {
        question: "Should I apologize repeatedly when saying no?",
        answer:
          "One warm 'sorry for the shift' is plenty—over-apologizing makes a normal boundary feel heavier than it is.",
      },
    ],
  },
  {
    slug: "/what-to-text-your-crush-first",
    navLabel: "Text Your Crush First",
    shortDesc: "Natural first texts to break the ice with your crush",
    headline: "What to Text Your Crush First",
    subheadline:
      "Describe how you know them or something they posted and get 5 effortless, non-awkward first texts.",
    seoTitle: "What to Text Your Crush First – Icebreakers | Reply Bro",
    seoDescription:
      "Staring at a blank chat? Describe how you know your crush and get 5 smooth, natural first messages that spark a real conversation.",
    mode: "scenario",
    intent: "starter",
    defaultTone: "rizz",
    isPrimaryQuickTool: false,
    inputLabel: "Describe how you know them or a detail you can reference",
    placeholder:
      "Example: We have a class/gym overlap and they just posted an Instagram story about a coffee shop...",
    ctaLabel: "Get First Text Ideas",
    examples: [
      {
        label: "Replying to their IG story",
        text: "Crush posted a story from a cool coffee shop or concert and I want to break the ice smoothly.",
        tone: "flirty",
      },
      {
        label: "Got their number / IG recently",
        text: "Met someone cool at a friend's hangout over the weekend and got their Instagram, want to text them first.",
        tone: "rizz",
      },
      {
        label: "Class / coworker crush",
        text: "Have a crush on someone from my class/studio and want a casual low-pressure excuse to text them.",
        tone: "casual",
      },
    ],
    sampleScripts: [
      {
        situation: "After meeting at a friend's hangout",
        line: "hey! glad we met Saturday — still recovering or back to normal life?",
      },
      {
        situation: "Story reply icebreaker",
        line: "okay that actually looks too good — where is that spot?",
      },
      {
        situation: "Low-key casual opener",
        line: "random question, you seem like someone with strong music opinions — what's been on repeat lately?",
      },
      {
        situation: "Playful confidence",
        line: "figured i'd finally say hey instead of just thinking about it",
      },
    ],
    avoidTips: [
      "Don't send a bare 'hey' with zero context—give them a small hook they can easily reply to.",
      "Keep your first text relaxed and brief rather than overly formal or rehearsed.",
    ],
    relatedSlugs: [
      "/hinge-conversation-starters",
      "/how-to-ask-someone-out-over-text",
      "/how-to-reply-to-wyd",
    ],
    faqs: [
      {
        question: "What is the best first text to send a crush?",
        answer:
          "Reference a shared moment, an Instagram story, or a light playful question so replying feels completely natural and low-pressure.",
      },
      {
        question: "Is it better to start Casual or Flirty?",
        answer:
          "If you haven't talked much yet, start Casual or Rizz to build easy rapport, then lean into Flirty once they match your energy.",
      },
    ],
  },
];

export const PRIMARY_QUICK_TOOLS = TOOL_ROUTES.filter((t) => t.isPrimaryQuickTool);

export function findToolByPath(pathname: string): ToolConfig | null {
  const normalized = pathname.replace(/\/+$/, "") || "/";
  return TOOL_ROUTES.find((t) => t.slug === normalized) || null;
}
