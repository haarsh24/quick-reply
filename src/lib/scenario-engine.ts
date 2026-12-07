import type { ReplyOutput } from './moodreply-engine.js';

export type ScenarioIntent = 'starter' | 'next_move';

interface ScenarioCategory {
  id: string;
  keywords: RegExp;
  readingStarter: (detail: string) => string;
  readingNextMove: (detail: string) => string;
  starters: Record<string, (detail: string, isShort: boolean) => Array<{ text: string; hint: string }>>;
  nextMoves: Record<string, (detail: string, isShort: boolean) => Array<{ text: string; hint: string }>>;
}

const STOP_WORDS = new Set([
  'the', 'and', 'for', 'with', 'that', 'this', 'from', 'have', 'just', 'want',
  'need', 'what', 'send', 'now', 'text', 'message', 'someone', 'person', 'about',
  'she', 'he', 'they', 'her', 'his', 'them', 'their', 'we', 'our', 'you', 'your',
  'like', 'really', 'very', 'some', 'into', 'after', 'before', 'how', 'when',
  'where', 'who', 'been', 'being', 'matched', 'met', 'talk', 'talking', 'convo',
  'conversation', 'start', 'starting', 'opener', 'reply', 'replied', 'scenario',
  'situation', 'say', 'tell', 'ask', 'make', 'sure', 'dont', 'didn', 'haven',
  'know', 'feel', 'good', 'cool', 'nice', 'loves', 'love', 'has', 'had', 'are'
]);

function extractDetailHook(scenario: string): string {
  const cleaned = scenario
    .replace(/[^\w\s'-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  if (!cleaned) return 'that';

  // Look for "about X" or "loves X" or "into X" or "has a X"
  const topicMatch = cleaned.match(/(?:about|loves?|likes?|into|obsessed with|has a|got a|went to|going to|playing|watching)\s+([a-z0-9'-]+(?:\s+[a-z0-9'-]+)?)/i);
  if (topicMatch && topicMatch[1]) {
    const parts = topicMatch[1]
      .trim()
      .toLowerCase()
      .split(/\s+/)
      .filter((w) => w.length > 1 && !STOP_WORDS.has(w));
    if (parts.length > 0) {
      return parts.join(' ');
    }
  }

  const words = cleaned
    .toLowerCase()
    .split(' ')
    .filter((w) => w.length > 3 && !STOP_WORDS.has(w));

  return words[0] || 'this';
}

function shufflePairs<T>(items: T[], count = 5): T[] {
  if (items.length <= count) return items;
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy.slice(0, count);
}

const SCENARIO_CATEGORIES: ScenarioCategory[] = [
  {
    id: 'dating_match',
    keywords: /\b(hinge|tinder|bumble|dating|match|matched|profile|prompt|instagram|ig|dm|slide|story|crush|cute|girl|guy)\b/i,
    readingStarter: (detail) =>
      `Lead with something specific about ${detail} so you immediately stand out from generic "hey" openers.`,
    readingNextMove: (detail) =>
      `Keep momentum playful and low-pressure—pivot from ${detail} toward an easy concrete plan or banter.`,
    starters: {
      rizz: (detail, s) => s ? [
        { text: `okay wait, ${detail} immediately caught my attention`, hint: 'Confident hook' },
        { text: `unfair advantage with the ${detail} energy`, hint: 'Smooth tease' },
        { text: `alright, give me the real story behind ${detail}`, hint: 'Direct curiosity' },
        { text: `we might get along too well over ${detail}`, hint: 'Effortless confidence' },
        { text: `not me actually smiling at ${detail}`, hint: 'Low-key charm' }
      ] : [
        { text: `okay i usually don't open first, but ${detail} made it impossible not to`, hint: 'Selective attention' },
        { text: `tell me the honest story behind ${detail} — i have a feeling it's good`, hint: 'Story invitation' },
        { text: `fair warning: if we start talking about ${detail}, i'm probably going to want to debate it over drinks`, hint: 'Playful future frame' },
        { text: `so are you always this effortlessly interesting or is ${detail} your secret weapon?`, hint: 'Teasing compliment' },
        { text: `i'm going to need a proper rating on your ${detail} taste before we go any further`, hint: 'Banter challenge' }
      ],
      flirty: (detail, s) => s ? [
        { text: `so ${detail} is your whole vibe?`, hint: 'Playful opener' },
        { text: `big fan of ${detail} already`, hint: 'Warm signal' },
        { text: `you seem like fun trouble`, hint: 'Light flirt' },
        { text: `tell me more about ${detail}`, hint: 'Inviting tone' },
        { text: `okay you win today`, hint: 'Charming nod' }
      ] : [
        { text: `not gonna lie, ${detail} might be the best thing i've seen on here all week`, hint: 'Warm flattery' },
        { text: `okay you clearly have taste if you're into ${detail} — what else are you hiding?`, hint: 'Curious tease' },
        { text: `i feel like ${detail} says a lot about you, and i'm very curious to test my theory`, hint: 'Intrigue hook' },
        { text: `should i be impressed by ${detail} or slightly intimidated?`, hint: 'Playful tension' },
        { text: `you had me at ${detail}, honestly`, hint: 'Simple & charming' }
      ],
      casual: (detail, s) => s ? [
        { text: `wait how is ${detail} going`, hint: 'Easy opener' },
        { text: `okay ${detail} is solid`, hint: 'Chill nod' },
        { text: `genuinely curious about ${detail}`, hint: 'Natural question' },
        { text: `respect the ${detail} choice`, hint: 'Low-effort rapport' },
        { text: `how's your week looking?`, hint: 'Relaxed start' }
      ] : [
        { text: `hey, saw ${detail} and had to ask — how did you get into that?`, hint: 'Natural curiosity' },
        { text: `okay i rate ${detail} a solid 10/10, what's the backstory?`, hint: 'Chill icebreaker' },
        { text: `random question, are you actually obsessed with ${detail} or is that just good marketing?`, hint: 'Light banter' },
        { text: `hey! ${detail} caught my eye — how's your week treating you so far?`, hint: 'Easy entry' },
        { text: `alright i need the honest verdict on ${detail}, worth the hype?`, hint: 'Opinion opener' }
      ],
      funny: (detail, s) => s ? [
        { text: `be honest about ${detail} right now`, hint: 'Mock interrogation' },
        { text: `is ${detail} a red or green flag`, hint: 'Playful bit' },
        { text: `important question about ${detail}`, hint: 'Fake urgency' },
        { text: `we need to discuss ${detail}`, hint: 'Dramatic hook' },
        { text: `rate your ${detail} obsession 1-10`, hint: 'Quick game' }
      ] : [
        { text: `quick legal question: is ${detail} a personality trait or just a side quest?`, hint: 'Absurdist bit' },
        { text: `i'm only swiping/messaging because ${detail} looked like it had main character energy`, hint: 'Self-aware joke' },
        { text: `important vibe check before we talk: how committed are we to ${detail}?`, hint: 'Mock seriousness' },
        { text: `my therapist told me to talk to people who are into ${detail}, so here we are`, hint: 'Punchy hook' },
        { text: `two truths and a lie, but one of them has to involve ${detail}`, hint: 'Interactive game' }
      ],
      friendly: (detail, s) => s ? [
        { text: `hey! love the ${detail} vibe`, hint: 'Warm greeting' },
        { text: `how's your day going?`, hint: 'Simple & kind' },
        { text: `so cool you like ${detail}!`, hint: 'Shared enthusiasm' },
        { text: `would love to chat about ${detail}`, hint: 'Open invite' },
        { text: `hope your week is great!`, hint: 'Positive start' }
      ] : [
        { text: `hey! ${detail} caught my eye right away — hope your week is going really well!`, hint: 'Warm opener' },
        { text: `so cool seeing someone else who actually appreciates ${detail}! how did you get into it?`, hint: 'Common ground' },
        { text: `hey there! i was just smiling at ${detail} — what have you been up to lately?`, hint: 'Friendly energy' },
        { text: `love the energy around ${detail}. what's been the highlight of your week so far?`, hint: 'Open-ended ask' },
        { text: `hi! glad we connected — definitely want to hear more about ${detail}`, hint: 'Genuine warmth' }
      ]
    },
    nextMoves: {
      rizz: (detail, s) => s ? [
        { text: `let's settle ${detail} in person`, hint: 'Smooth close' },
        { text: `you free this week for drinks?`, hint: 'Direct ask' },
        { text: `coffee Thursday? i'm buying first`, hint: 'Decisive invite' },
        { text: `we talk too good to stay on text`, hint: 'Confident pivot' },
        { text: `stealing you for an hour soon`, hint: 'Playful lead' }
      ] : [
        { text: `you're way too fun to just keep texting — what's your schedule look like this week?`, hint: 'Phone-to-IRL pivot' },
        { text: `alright, we've got ${detail} figured out, now let's grab a drink Thursday and see if the vibe holds up`, hint: 'Concrete plan' },
        { text: `stop making me laugh over text and come get coffee with me this week`, hint: 'Confident ask' },
        { text: `i'm going to a great spot later this week — you should come with`, hint: 'Low-friction invite' },
        { text: `enough small talk, when are we actually hanging out?`, hint: 'Bold directness' }
      ],
      casual: (detail, s) => s ? [
        { text: `anyway, down to grab coffee soon?`, hint: 'Chill invite' },
        { text: `what are you up to this weekend?`, hint: 'Calendar probe' },
        { text: `we should actually hang out soon`, hint: 'Casual nudge' },
        { text: `still thinking about ${detail} lol`, hint: 'Callback ping' },
        { text: `free this week at all?`, hint: 'Direct check' }
      ] : [
        { text: `by the way, i'm way better in person than over text — down to grab coffee sometime this week?`, hint: 'Relaxed ask' },
        { text: `random thought, what are you getting into this weekend?`, hint: 'Open availability' },
        { text: `we keep talking about ${detail}, might as well actually check it out together sometime`, hint: 'Natural bridge' },
        { text: `hey, how's your week looking? would be cool to meet up for a quick drink`, hint: 'Easy pitch' },
        { text: `not to rush anything, but you free Thursday or Friday evening?`, hint: 'Clear options' }
      ],
      flirty: (detail, s) => s ? [
        { text: `save me a spot this week`, hint: 'Playful hint' },
        { text: `when do i get to see you?`, hint: 'Direct interest' },
        { text: `drinks with me soon, yes?`, hint: 'Charming push' },
        { text: `miss our banter already`, hint: 'Warm tease' },
        { text: `you + me + coffee soon`, hint: 'Clean pitch' }
      ] : [
        { text: `okay i officially want to see if you're this charming in person — free for a drink this week?`, hint: 'Flirty challenge' },
        { text: `i feel like we'd have way too much fun hanging out, what's your week looking like?`, hint: 'Positive tension' },
        { text: `tell me what evening you're free so i can steal you for coffee or drinks`, hint: 'Decisive flirt' },
        { text: `so are we going to keep flirting on here or are you free Friday?`, hint: 'Call-out invite' },
        { text: `just a heads up, i expect you to keep this exact energy when we meet up`, hint: 'Future assumption' }
      ]
    }
  },
  {
    id: 'reconnect_double_text',
    keywords: /\b(ghost|ghosted|ignored|left on read|no reply|haven't talked|havent talked|weeks|months|reconnect|catch up|double text|silent|quiet|distant|ex)\b/i,
    readingStarter: (detail) =>
      `Restart the thread without guilt-tripping or over-explaining. A light, zero-pressure ping works best.`,
    readingNextMove: (detail) =>
      `Avoid "did you see my text?" energy. Drop a fresh hook or give them an effortless out so replying feels easy.`,
    starters: {
      casual: (detail, s) => s ? [
        { text: `randomly thought of you today`, hint: 'Zero-pressure ping' },
        { text: `hey stranger, how's life?`, hint: 'Light check-in' },
        { text: `saw ${detail} and thought of you`, hint: 'Natural trigger' },
        { text: `hope things are good with you`, hint: 'Warm & brief' },
        { text: `long time no talk, everything good?`, hint: 'Chill reset' }
      ] : [
        { text: `random, but something reminded me of ${detail} today — hope you've been doing well`, hint: 'Trigger callback' },
        { text: `hey stranger, realized it's been a minute. how's everything going on your end?`, hint: 'Warm reset' },
        { text: `no agenda at all, just popped into my head today and wanted to say hey`, hint: 'No-pressure ping' },
        { text: `saw something about ${detail} and immediately thought of our last convo — how've you been?`, hint: 'Memory bridge' },
        { text: `hope life's been treating you well lately, felt overdue for a quick catch-up`, hint: 'Easy reconnect' }
      ],
      rizz: (detail, s) => s ? [
        { text: `missed my favorite chaos`, hint: 'Playful ping' },
        { text: `alright, life update time`, hint: 'Confident opener' },
        { text: `you popped into my head`, hint: 'Unbothered honesty' },
        { text: `still alive over there?`, hint: 'Light tease' },
        { text: `we're overdue for a catch-up`, hint: 'Smooth nudge' }
      ] : [
        { text: `figured i'd interrupt whatever you're doing and get a quick life update`, hint: 'Confident warmth' },
        { text: `saw ${detail} today and realized i haven't teased you in way too long`, hint: 'Playful callback' },
        { text: `not me realizing it's been weeks — tell me you're still thriving`, hint: 'Positive energy' },
        { text: `hey, hope you're doing good. grab a coffee with me soon and catch me up`, hint: 'Direct reset' },
        { text: `breaking the silence purely because ${detail} reminded me of you`, hint: 'Smooth honesty' }
      ],
      funny: (detail, s) => s ? [
        { text: `sending a carrier pigeon next`, hint: 'Playful exaggeration' },
        { text: `did you move to mars?`, hint: 'Light joke' },
        { text: `checking if you survived life`, hint: 'Dry humor' },
        { text: `witness protection check-in`, hint: 'Teasing opener' },
        { text: `annual wellness check lol`, hint: 'Zero awkwardness' }
      ] : [
        { text: `sending this before i have to file a missing person report or send a carrier pigeon`, hint: 'Playful nudge' },
        { text: `just checking in to make sure you didn't join a monastery without telling anyone`, hint: 'Absurd check-in' },
        { text: `saw ${detail} and figured that was a strong enough excuse to break the silence`, hint: 'Self-aware icebreaker' },
        { text: `quarterly check-in: still alive, still cool, or fully off the grid?`, hint: 'Breezy humor' },
        { text: `if you're busy surviving adulthood i respect it, just dropping a quick hello`, hint: 'Relatable humor' }
      ],
      comfort: (detail, s) => s ? [
        { text: `thinking of you lately`, hint: 'Gentle care' },
        { text: `no rush to reply, just hey`, hint: 'Zero obligation' },
        { text: `hope you're holding up okay`, hint: 'Soft check-in' },
        { text: `here whenever you're free`, hint: 'Supportive space' },
        { text: `sending good energy your way`, hint: 'Warm presence' }
      ] : [
        { text: `hey, just wanted to check in — no need to write a whole update back, just hope you're okay`, hint: 'Low-demand care' },
        { text: `you crossed my mind today and i wanted to send a little warmth your way`, hint: 'Genuine presence' },
        { text: `i know life gets heavy and busy — just letting you know i'm thinking of you`, hint: 'Understanding tone' },
        { text: `no pressure to catch up right away, just hope your week has been gentle on you`, hint: 'Soft ping' },
        { text: `always here if you feel like talking or grabbing a quiet coffee sometime`, hint: 'Safe invite' }
      ]
    },
    nextMoves: {
      casual: (detail, s) => s ? [
        { text: `all good if busy, talk whenever`, hint: 'Graceful exit' },
        { text: `anyway, hope your week's solid`, hint: 'Clean sign-off' },
        { text: `no rush on replying lol`, hint: 'Pressure release' },
        { text: `resending good vibes for your week`, hint: 'Light bump' },
        { text: `catch you whenever you're free`, hint: 'Cool & unbothered' }
      ] : [
        { text: `looks like life got crazy busy — no worries at all, hit me up whenever things calm down`, hint: 'High-value ease' },
        { text: `forgetting to reply is honestly a human right at this point, hope your week's going well`, hint: 'Zero-resentment bump' },
        { text: `bump in case this got buried under 40 other texts — still down if you are, otherwise next time!`, hint: 'Clear & friendly' },
        { text: `anyway, if you're free sometime next week let me know, otherwise hope you're crushing it`, hint: 'Clean close' },
        { text: `no pressure if timing's off right now — just figured i'd check once more before the weekend`, hint: 'Polite clarity' }
      ],
      rizz: (detail, s) => s ? [
        { text: `bad texter energy, i respect it`, hint: 'Teasing bump' },
        { text: `catch me later this week`, hint: 'Unbothered tone' },
        { text: `all good, stay legendary`, hint: 'Detached cool' },
        { text: `ball's in your court now`, hint: 'Clean boundary' },
        { text: `hit me up when free`, hint: 'Confident exit' }
      ] : [
        { text: `i'll assume you're saving the universe right now — hit me up when you're back on earth`, hint: 'Playful detachment' },
        { text: `zero stress if your week is packed, just let me know when you actually have a free evening`, hint: 'Self-assured ease' },
        { text: `not chasing, just giving you one clean chance to redeem your texting speed`, hint: 'Witty challenge' },
        { text: `looks like timing's a bit hectic — drop me a line when you want to grab that drink`, hint: 'Calm confidence' },
        { text: `all good if you're swamped! catch up whenever you have bandwidth`, hint: 'Zero neediness' }
      ]
    }
  },
  {
    id: 'work_professional',
    keywords: /\b(boss|manager|coworker|colleague|client|interview|recruiter|job|work|meeting|deadline|email|slack|teams|leave|pto|raise|follow up|follow-up|networking|linkedin)\b/i,
    readingStarter: (detail) =>
      `Keep it concise, respectful of their time, and clear on context around ${detail} with a single easy next step.`,
    readingNextMove: (detail) =>
      `Follow up politely without sounding passive-aggressive—anchor on the shared timeline or next action for ${detail}.`,
    starters: {
      corporate: (detail, s) => s ? [
        { text: `quick question regarding ${detail}`, hint: 'Crisp opener' },
        { text: `reaching out about ${detail}`, hint: 'Direct subject' },
        { text: `do you have 5 mins today?`, hint: 'Time-boxed ask' },
        { text: `wanted to align on ${detail}`, hint: 'Proactive check' },
        { text: `sharing a quick note on ${detail}`, hint: 'Clean intro' }
      ] : [
        { text: `hi, hope your week is off to a good start. wanted to quickly connect regarding ${detail} when you have a moment.`, hint: 'Polite & brief' },
        { text: `quick note on ${detail} — would love your quick take before we lock in the next step.`, hint: 'Action-focused' },
        { text: `hi! reaching out to see if you have 10 minutes this week to align on ${detail}.`, hint: 'Clear time ask' },
        { text: `wanted to put ${detail} on your radar early so we have plenty of runway.`, hint: 'Proactive framing' },
        { text: `hello, hope things are going smoothly. had a quick question about ${detail} whenever you're free.`, hint: 'Respectful intro' }
      ],
      friendly: (detail, s) => s ? [
        { text: `hey! quick question on ${detail}`, hint: 'Approachable' },
        { text: `hope your day's going smoothly!`, hint: 'Warm start' },
        { text: `got a quick second for ${detail}?`, hint: 'Light ask' },
        { text: `checking in on ${detail}!`, hint: 'Friendly nudge' },
        { text: `wanted to say hi and ask`, hint: 'Warm opener' }
      ] : [
        { text: `hey! hope your day is going well — had a quick question about ${detail} whenever you have a spare minute.`, hint: 'Warm colleague' },
        { text: `hi! really appreciated your thoughts earlier, wanted to chat briefly about ${detail} when it's convenient.`, hint: 'Appreciative' },
        { text: `hope you're having a great week! wanted to touch base quickly on ${detail}.`, hint: 'Friendly tone' },
        { text: `hey there, no rush at all, just wanted to get your input on ${detail} when you get a chance.`, hint: 'Low-pressure ask' },
        { text: `hi! would love to connect briefly on ${detail} — let me know what works best for you.`, hint: 'Flexible & warm' }
      ]
    },
    nextMoves: {
      corporate: (detail, s) => s ? [
        { text: `bumping this up for visibility`, hint: 'Standard nudge' },
        { text: `any update on ${detail}?`, hint: 'Direct check' },
        { text: `circling back on my last note`, hint: 'Clean follow-up' },
        { text: `still targeting Friday for ${detail}?`, hint: 'Date anchor' },
        { text: `happy to adjust if needed`, hint: 'Flexible follow-up' }
      ] : [
        { text: `hi, just following up on my earlier note about ${detail} to make sure it didn't get buried. let me know what works best on your end.`, hint: 'Polite bump' },
        { text: `quick check-in on ${detail} — are we still aiming for this week, or would next week make more sense?`, hint: 'Two-option close' },
        { text: `wanted to gently bump ${detail} up in your inbox so we can keep things moving smoothly.`, hint: 'Frictionless nudge' },
        { text: `following up on ${detail}. happy to handle the next draft myself if that saves you time today.`, hint: 'Helpful unblock' },
        { text: `just checking in on ${detail} — let me know if you need any extra context from me before deciding.`, hint: 'Supportive clarity' }
      ],
      casual: (detail, s) => s ? [
        { text: `quick bump on ${detail}`, hint: 'Short nudge' },
        { text: `still good for ${detail}?`, hint: 'Simple check' },
        { text: `just checking in on this`, hint: 'Easy ping' },
        { text: `let me know when you can`, hint: 'Chill follow-up' },
        { text: `any thoughts on ${detail}?`, hint: 'Light ask' }
      ] : [
        { text: `hey, just bumping ${detail} in case your inbox was chaotic this week — let me know when you get a chance to look`, hint: 'Human & relaxed' },
        { text: `quick check-in on ${detail} — no rush, just want to plan around it`, hint: 'Practical bump' },
        { text: `hey! circling back on ${detail}, still looking good on your end?`, hint: 'Easy check' },
        { text: `just floating ${detail} back to the top for you — let me know if anything changed`, hint: 'Light reminder' },
        { text: `checking in quickly on ${detail}, happy to tweak the timing if your week got busy`, hint: 'Flexible note' }
      ]
    }
  },
  {
    id: 'boundary_decline_apology',
    keywords: /\b(decline|say no|cancel|busy|sorry|apologize|apology|boundary|raincheck|reschedule|upset|mad|awkward|fight|argument)\b/i,
    readingStarter: (detail) =>
      `Be honest, warm, and clear without over-apologizing or inventing flimsy excuses.`,
    readingNextMove: (detail) =>
      `Own your side cleanly, state what works for you right now, and leave the door open if you want to reschedule.`,
    starters: {
      comfort: (detail, s) => s ? [
        { text: `hey, wanted to be honest`, hint: 'Gentle opening' },
        { text: `thank you for being patient`, hint: 'Soft start' },
        { text: `can we talk for a minute?`, hint: 'Careful check' },
        { text: `really appreciate you understanding`, hint: 'Warm clarity' },
        { text: `i care about this, so`, hint: 'Sincere tone' }
      ] : [
        { text: `hey, i wanted to be upfront with you because i really value our connection`, hint: 'Respectful honesty' },
        { text: `i've been thinking about ${detail} and wanted to check in gently with you`, hint: 'Caring opener' },
        { text: `hey, i want to clear the air cleanly whenever you have a calm moment`, hint: 'Peaceful invite' },
        { text: `thank you for being patient with me — i want to be transparent about where i'm at`, hint: 'Grounded sincerity' },
        { text: `i care about how you feel about ${detail}, so i didn't want to leave things unsaid`, hint: 'Thoughtful lead' }
      ],
      casual: (detail, s) => s ? [
        { text: `gotta take a raincheck today`, hint: 'Clean decline' },
        { text: `my bad on ${detail}`, hint: 'Direct own-up' },
        { text: `can we push to next week?`, hint: 'Easy reschedule' },
        { text: `swamped today, raincheck?`, hint: 'Honest brevity' },
        { text: `super sorry, gotta reschedule`, hint: 'Friendly exit' }
      ] : [
        { text: `hey, really appreciate the invite, but my battery is completely drained — can we take a raincheck for next week?`, hint: 'Honest boundary' },
        { text: `my bad for leaving ${detail} hanging, week completely got away from me`, hint: 'Clean accountability' },
        { text: `i'm not going to be able to make it work this time, definitely down to reschedule soon though`, hint: 'Firm & warm' },
        { text: `hey, wanted to give you an early heads up so i don't leave you hanging — gotta pass on this one`, hint: 'Respectful notice' },
        { text: `super sorry for the late change, something came up — can we aim for next weekend instead?`, hint: 'Concrete alternative' }
      ]
    },
    nextMoves: {
      casual: (detail, s) => s ? [
        { text: `next week works much better`, hint: 'Clear alternative' },
        { text: `sorry again for the shift`, hint: 'Warm close' },
        { text: `still owe you coffee soon`, hint: 'Goodwill gesture' },
        { text: `appreciate you being cool`, hint: 'Grateful nod' },
        { text: `let's lock in another day`, hint: 'Forward focus' }
      ] : [
        { text: `thanks for being so understanding about it — definitely owe you a coffee next week`, hint: 'Grateful pivot' },
        { text: `totally my fault on the timing, let me know what day next week looks good for you`, hint: 'Own & reschedule' },
        { text: `i really appreciate you rolling with the change, excited to properly catch up soon`, hint: 'Warm wrap-up' },
        { text: `just wanted to make sure we're good — happy to make it up to you soon`, hint: 'Reassurance' },
        { text: `let's put something solid on the calendar next week so it actually happens`, hint: 'Commitment' }
      ],
      comfort: (detail, s) => s ? [
        { text: `really appreciate your grace`, hint: 'Warm gratitude' },
        { text: `take whatever time you need`, hint: 'Respectful space' },
        { text: `here when you're ready`, hint: 'Steady presence' },
        { text: `i'm truly sorry about that`, hint: 'Clear apology' },
        { text: `value you a lot`, hint: 'Reassuring close' }
      ] : [
        { text: `i'm genuinely sorry for how ${detail} landed — take whatever space you need, i'm here when you're ready to talk`, hint: 'Accountable care' },
        { text: `thank you for telling me honestly how you felt, i hear you completely`, hint: 'Validation' },
        { text: `i didn't handle ${detail} as thoughtfully as i should have, and i want to do better`, hint: 'Sincere repair' },
        { text: `no rush at all on your end, just wanted you to know i care and i'm listening`, hint: 'Gentle support' },
        { text: `let's take a beat and revisit this calmly when we're both feeling grounded`, hint: 'De-escalation' }
      ]
    }
  }
];

function buildGenericPairs(
  detail: string,
  intent: ScenarioIntent,
  tone: string,
  isShort: boolean
): Array<{ text: string; hint: string }> {
  const normalized = tone.toLowerCase().trim();

  if (intent === 'starter') {
    const map: Record<string, Array<{ text: string; hint: string }>> = {
      casual: isShort ? [
        { text: `hey, quick thought on ${detail}`, hint: 'Easy opener' },
        { text: `how's your week looking?`, hint: 'Relaxed start' },
        { text: `saw ${detail} and thought of you`, hint: 'Natural bridge' },
        { text: `what's the move today?`, hint: 'Light energy' },
        { text: `got a sec to chat?`, hint: 'Low-key ping' }
      ] : [
        { text: `hey! random thought about ${detail} popped into my head — how's your day going?`, hint: 'Natural entry' },
        { text: `not to interrupt your day, just realized we haven't talked about ${detail} yet`, hint: 'Chill icebreaker' },
        { text: `quick question for you on ${detail} — what's your honest take?`, hint: 'Opinion hook' },
        { text: `hey, hope your week's going smoothly! meant to ask you about ${detail}`, hint: 'Easy greeting' },
        { text: `okay i need your input on ${detail} real quick`, hint: 'Engaging ask' }
      ],
      rizz: isShort ? [
        { text: `you crossed my mind today`, hint: 'Smooth opener' },
        { text: `alright, spill on ${detail}`, hint: 'Playful push' },
        { text: `been thinking about ${detail}`, hint: 'Confident hook' },
        { text: `tell me everything about ${detail}`, hint: 'Focused interest' },
        { text: `okay i'm intrigued`, hint: 'Cool curiosity' }
      ] : [
        { text: `i don't usually reach out out of nowhere, but ${detail} gave me a pretty good excuse`, hint: 'Selective attention' },
        { text: `okay give me the unfiltered version on ${detail} — i know there's a story there`, hint: 'Confident probe' },
        { text: `so are we pretending ${detail} isn't interesting or are you actually going to tell me about it?`, hint: 'Playful challenge' },
        { text: `figured i'd start your day right and check in on how ${detail} is going`, hint: 'Charismatic lead' },
        { text: `you seem like the exact person with strong opinions on ${detail}, let's hear it`, hint: 'Smart flattery' }
      ],
      flirty: isShort ? [
        { text: `couldn't stop thinking of ${detail}`, hint: 'Warm hint' },
        { text: `hey trouble, how's ${detail}?`, hint: 'Playful vibe' },
        { text: `you + ${detail} = interesting`, hint: 'Light tease' },
        { text: `give me a reason to smile`, hint: 'Flirty invite' },
        { text: `tell me your secret on ${detail}`, hint: 'Soft intrigue' }
      ] : [
        { text: `not gonna lie, ${detail} definitely got my attention — tell me more`, hint: 'Direct charm' },
        { text: `i have a feeling you're way more interesting than you're letting on with ${detail}`, hint: 'Playful intrigue' },
        { text: `hey, just wanted an excuse to talk to you today — how's ${detail} going?`, hint: 'Honest flirt' },
        { text: `okay i'm officially curious about ${detail}, impress me`, hint: 'Teasing challenge' },
        { text: `you've been on my mind a bit, figured i'd finally say hey`, hint: 'Warm directness' }
      ],
      funny: isShort ? [
        { text: `urgent update needed on ${detail}`, hint: 'Mock urgency' },
        { text: `we need a debrief on ${detail}`, hint: 'Comedic framing' },
        { text: `scale 1-10 how chaotic is ${detail}`, hint: 'Quick joke' },
        { text: `explain ${detail} in 3 words`, hint: 'Fun prompt' },
        { text: `breaking news about ${detail}`, hint: 'Playful bit' }
      ] : [
        { text: `important question before i start my day: how much chaos is ${detail} causing right now?`, hint: 'Dramatic opener' },
        { text: `my lawyer advised me to ask you about ${detail} before jumping to conclusions`, hint: 'Absurd bit' },
        { text: `give me the dramatic movie-trailer summary of ${detail}`, hint: 'Creative prompt' },
        { text: `i'm legally required to check in on ${detail} — how bad or good is it?`, hint: 'Light comedy' },
        { text: `okay don't lie, is ${detail} actually going great or are we winging it?`, hint: 'Relatable humor' }
      ],
      witty: isShort ? [
        { text: `curious theory about ${detail}`, hint: 'Sharp hook' },
        { text: `hot take on ${detail}?`, hint: 'Clever prompt' },
        { text: `unfiltered verdict on ${detail}`, hint: 'Dry ask' },
        { text: `let's settle ${detail} once`, hint: 'Playful debate' },
        { text: `rate ${detail} honestly`, hint: 'Crisp opener' }
      ] : [
        { text: `i have a slightly controversial theory about ${detail} and need a smart second opinion`, hint: 'Intellectual hook' },
        { text: `be brutally honest: is ${detail} actually worth the hype or just clever PR?`, hint: 'Sharp question' },
        { text: `between us, what's the one detail about ${detail} nobody admits out loud?`, hint: 'Insider prompt' },
        { text: `curious where you land on ${detail} — underrated or wildly overrated?`, hint: 'Clean debate' },
        { text: `tell me your honest verdict on ${detail} without the polite filter`, hint: 'Dry wit' }
      ],
      friendly: isShort ? [
        { text: `hey! hope your week's awesome!`, hint: 'Warm opener' },
        { text: `thinking of ${detail} today!`, hint: 'Friendly share' },
        { text: `how's everything going with ${detail}?`, hint: 'Kind interest' },
        { text: `hope you're having a great day!`, hint: 'Positive start' },
        { text: `would love to catch up!`, hint: 'Open invite' }
      ] : [
        { text: `hey! hope you're having a really good week so far — how's ${detail} going?`, hint: 'Warm check-in' },
        { text: `hi! just wanted to say hey and hear how things are going with ${detail}`, hint: 'Friendly energy' },
        { text: `thought of you today when ${detail} came up! how have you been lately?`, hint: 'Thoughtful bridge' },
        { text: `hope today's treating you well! would love to catch up properly sometime soon`, hint: 'Genuine warmth' },
        { text: `hey there! sending good energy your way — what's been the best part of your week?`, hint: 'Upbeat opener' }
      ],
      corporate: isShort ? [
        { text: `quick note regarding ${detail}`, hint: 'Clean subject' },
        { text: `connecting briefly on ${detail}`, hint: 'Direct intro' },
        { text: `do you have a moment today?`, hint: 'Polite ask' },
        { text: `wanted to align on ${detail}`, hint: 'Structured lead' },
        { text: `quick question on ${detail}`, hint: 'Crisp opener' }
      ] : [
        { text: `hi, hope your week is going well. wanted to reach out briefly regarding ${detail}.`, hint: 'Professional intro' },
        { text: `quick note on ${detail} — do you have a few minutes this week to share your thoughts?`, hint: 'Time-respectful' },
        { text: `hello! reaching out to get aligned on ${detail} before we finalize next steps.`, hint: 'Clear objective' },
        { text: `wanted to connect quickly regarding ${detail} — let me know what timing works best on your calendar.`, hint: 'Collaborative' },
        { text: `hi, sharing a quick question about ${detail} whenever you have a spare moment today.`, hint: 'Low-friction ask' }
      ],
      comfort: isShort ? [
        { text: `hey, just checking on you`, hint: 'Gentle ping' },
        { text: `no rush to reply today`, hint: 'Zero pressure' },
        { text: `thinking of you right now`, hint: 'Quiet care' },
        { text: `how's your heart holding up?`, hint: 'Deep check-in' },
        { text: `here if you need anything`, hint: 'Steady support' }
      ] : [
        { text: `hey, no pressure to write back fast — just wanted to check in and see how you're feeling around ${detail}`, hint: 'Soft check-in' },
        { text: `thinking of you today with everything going on around ${detail}. i'm right here if you want to vent`, hint: 'Safe presence' },
        { text: `just sending a quiet check-in your way — take all the time you need, i'm in your corner`, hint: 'Supportive space' },
        { text: `wanted to remind you that you don't have to carry ${detail} alone — call or text whenever`, hint: 'Steady care' },
        { text: `how are you actually doing beneath everything with ${detail} today?`, hint: 'Empathetic opener' }
      ],
      roast: isShort ? [
        { text: `we need to address ${detail}`, hint: 'Teasing opener' },
        { text: `bold move with ${detail} lol`, hint: 'Light jab' },
        { text: `who approved ${detail}?!`, hint: 'Playful roast' },
        { text: `explaining ${detail} when?`, hint: 'Mock call-out' },
        { text: `not ${detail} again lol`, hint: 'Friendly banter' }
      ] : [
        { text: `before i say good morning, someone needs to hold you accountable for ${detail}`, hint: 'Playful call-out' },
        { text: `i'm genuinely amazed nobody stopped you on ${detail} — please explain`, hint: 'Friendly roast' },
        { text: `woke up today and realized you still haven't given me a valid defense for ${detail}`, hint: 'Teasing hook' },
        { text: `only messaging you because ${detail} was way too funny to ignore`, hint: 'Banter entry' },
        { text: `rate your confidence level on ${detail} because i respect the audacity`, hint: 'Light teasing' }
      ]
    };
    return map[normalized] || map.casual;
  }

  // intent === 'next_move'
  const nextMap: Record<string, Array<{ text: string; hint: string }>> = {
    casual: isShort ? [
      { text: `so what are we thinking next?`, hint: 'Natural forward step' },
      { text: `still down for ${detail}?`, hint: 'Easy check' },
      { text: `let's make a plan soon`, hint: 'Simple pivot' },
      { text: `keep me posted on ${detail}`, hint: 'Chill follow-up' },
      { text: `free later this week?`, hint: 'Direct nudge' }
    ] : [
      { text: `anyway, what does your week look like? would be great to figure out ${detail} in person`, hint: 'Concrete pivot' },
      { text: `just wanted to follow up on ${detail} — let me know what makes the most sense on your end`, hint: 'Easy clarity' },
      { text: `quick ping on ${detail}, no rush at all, just wanted to keep it on the radar`, hint: 'Low-pressure nudge' },
      { text: `so what's the move from here on ${detail}? i'm pretty flexible this week`, hint: 'Collaborative step' },
      { text: `figured i'd check back in on ${detail} before the week gets away from both of us`, hint: 'Practical ping' }
    ],
    rizz: isShort ? [
      { text: `let's lock something in`, hint: 'Decisive move' },
      { text: `you free Thursday evening?`, hint: 'Specific ask' },
      { text: `save a night this week`, hint: 'Smooth plan' },
      { text: `let's take this offline`, hint: 'IRL transition' },
      { text: `ball's with you now`, hint: 'Cool confidence' }
    ] : [
      { text: `enough back and forth — tell me which evening you're free this week and let's make it happen`, hint: 'Direct leadership' },
      { text: `you've got me curious enough now, let's grab coffee or a drink and sort out ${detail}`, hint: 'Smooth escalation' },
      { text: `i'm free Thursday or Saturday night — pick one and i'll handle the rest`, hint: 'Effortless plan' },
      { text: `let's stop talking about ${detail} over text and actually do something about it this week`, hint: 'Bold pivot' },
      { text: `drop me a text when your schedule clears, i've got an idea for ${detail}`, hint: 'Intriguing close' }
    ],
    flirty: isShort ? [
      { text: `when am i seeing you?`, hint: 'Playful ask' },
      { text: `let's meet up this week`, hint: 'Warm pitch' },
      { text: `don't keep me waiting`, hint: 'Light tease' },
      { text: `drinks soon, yes?`, hint: 'Charming nudge' },
      { text: `thinking about ${detail} + you`, hint: 'Sweet tension' }
    ] : [
      { text: `so when do i actually get to steal you away from your phone for a couple hours?`, hint: 'Flirty invite' },
      { text: `i'm going to need a proper follow-up on ${detail} — preferably in person over drinks`, hint: 'Smooth hint' },
      { text: `you're dangerous over text, i can only imagine how fun ${detail} is in person`, hint: 'Playful tension' },
      { text: `let me know what night you're free this week, i've got a good spot in mind`, hint: 'Confident invite' },
      { text: `fair warning: i'm holding you to ${detail} next time i see you`, hint: 'Future hook' }
    ],
    funny: isShort ? [
      { text: `waiting on your executive decision`, hint: 'Mock corporate' },
      { text: `schedule update or ghost?`, hint: 'Playful callout' },
      { text: `next move is yours captain`, hint: 'Light humor' },
      { text: `plotting ${detail} part two`, hint: 'Fun framing' },
      { text: `need a yes/no by sunset`, hint: 'Fake deadline' }
    ] : [
      { text: `my calendar and i are waiting patiently for your executive ruling on ${detail}`, hint: 'Comedic nudge' },
      { text: `sending one friendly reminder before i assume ${detail} was abducted by aliens`, hint: 'Absurd follow-up' },
      { text: `alright, we've stalled on ${detail} long enough — give me a day before i pick for us`, hint: 'Playful takeover' },
      { text: `quick status check: are we making ${detail} happen or just admiring the concept?`, hint: 'Self-aware tease' },
      { text: `not to sound dramatic, but the fate of my weekend depends on your answer to ${detail}`, hint: 'Light exaggeration' }
    ],
    witty: isShort ? [
      { text: `your move on ${detail}`, hint: 'Crisp handoff' },
      { text: `let's commit to a plan`, hint: 'Clean clarity' },
      { text: `verdict on ${detail}?`, hint: 'Short follow-up' },
      { text: `still in on ${detail}?`, hint: 'Direct ping' },
      { text: `time to lock it in`, hint: 'Action cue' }
    ] : [
      { text: `we've thoroughly theorized ${detail} — shall we test it in reality this week?`, hint: 'Dry invitation' },
      { text: `consider this a gentle nudge to turn ${detail} from an idea into an actual plan`, hint: 'Clever clarity' },
      { text: `before ${detail} becomes purely hypothetical, what day actually works for you?`, hint: 'Sharp ask' },
      { text: `leaving the next move in your capable hands — let me know what works`, hint: 'Cool handoff' },
      { text: `one quick text now saves us three days of scheduling gymnastics later`, hint: 'Practical wit' }
    ],
    friendly: isShort ? [
      { text: `let me know what works!`, hint: 'Warm flexibility' },
      { text: `excited to figure this out!`, hint: 'Positive momentum' },
      { text: `free anytime this week!`, hint: 'Open invite' },
      { text: `just checking back in!`, hint: 'Friendly ping' },
      { text: `would love to catch up!`, hint: 'Kind ask' }
    ] : [
      { text: `just checking back in on ${detail}! let me know what day feels easiest for you`, hint: 'Warm nudge' },
      { text: `really looking forward to ${detail} — no rush, just drop me a note when your schedule's set`, hint: 'Supportive ease' },
      { text: `hey! wanted to circle back on ${detail} before the weekend fills up`, hint: 'Helpful check' },
      { text: `always flexible on my end, so just tell me what works best for you around ${detail}`, hint: 'Accommodating' },
      { text: `would love to make ${detail} happen soon! keep me posted whenever you get a chance`, hint: 'Positive close' }
    ],
    corporate: isShort ? [
      { text: `following up on ${detail}`, hint: 'Standard bump' },
      { text: `confirming next steps`, hint: 'Action close' },
      { text: `available Thursday if helpful`, hint: 'Concrete slot' },
      { text: `happy to share a draft`, hint: 'Helpful step' },
      { text: `let's lock a time`, hint: 'Direct alignment' }
    ] : [
      { text: `circling back on ${detail} to keep our timeline on track — let me know if you need anything else from me`, hint: 'Proactive bump' },
      { text: `happy to propose two times this week to finalize ${detail}. would Tuesday or Thursday afternoon work?`, hint: 'Clear scheduling' },
      { text: `just checking in on ${detail} — let me know your preferred next step so i can move it forward`, hint: 'Owner mindset' },
      { text: `quick follow-up on ${detail}. no immediate rush, just aiming to lock this in by end of week`, hint: 'Polite deadline' },
      { text: `wanted to bump ${detail} to the top of your queue — happy to jump on a quick 10-min call if easier`, hint: 'Friction reducer' }
    ],
    comfort: isShort ? [
      { text: `no rush at all on me`, hint: 'Gentle reassurance' },
      { text: `here whenever you're up`, hint: 'Patient support' },
      { text: `take your time with ${detail}`, hint: 'Low pressure' },
      { text: `sending calm energy today`, hint: 'Warm check-in' },
      { text: `we can go at your pace`, hint: 'Safe boundary' }
    ] : [
      { text: `zero pressure to rush ${detail} — take care of what you need first and let me know when you're ready`, hint: 'Patient care' },
      { text: `just checking in softly on ${detail}. if today feels too full, we can easily push it to next week`, hint: 'Pressure release' },
      { text: `wanted to reassure you there's no stress on my end about ${detail} — go at your own pace`, hint: 'Grounded support' },
      { text: `still here in your corner whenever you feel up to talking through ${detail}`, hint: 'Steady presence' },
      { text: `whenever you have the headspace for ${detail}, let me know — until then, take it easy`, hint: 'Kind exit' }
    ],
    roast: isShort ? [
      { text: `still waiting on your move`, hint: 'Playful jab' },
      { text: `don't flake on ${detail} lol`, hint: 'Teasing boundary' },
      { text: `clock is ticking bro`, hint: 'Mock urgency' },
      { text: `decision making 0/10`, hint: 'Friendly banter' },
      { text: `text back faster lol`, hint: 'Light roast' }
    ] : [
      { text: `i'm going to need an answer on ${detail} faster than your usual three-business-days turnaround`, hint: 'Speed tease' },
      { text: `stop pretending your calendar is that busy and pick a day for ${detail}`, hint: 'Friendly call-out' },
      { text: `if you overthink ${detail} any harder you're going to pull a muscle — let's just lock it in`, hint: 'Playful push' },
      { text: `gentle reminder that reading a message in your head doesn't actually count as replying`, hint: 'Classic banter' },
      { text: `giving you until tonight to pick a time before i unilaterally schedule ${detail} for 6am`, hint: 'Comedic threat' }
    ]
  };

  return nextMap[normalized] || nextMap.casual;
}

export function generateScenarioSuggestions(
  scenario: string,
  intent: ScenarioIntent = 'starter',
  tone: string = 'rizz',
  isShort: boolean = false
): ReplyOutput {
  const cleaned = scenario.trim();
  const detail = extractDetailHook(cleaned);
  const normalizedTone = tone.toLowerCase().trim();

  const category = SCENARIO_CATEGORIES.find((c) => c.keywords.test(cleaned));

  let pairs: Array<{ text: string; hint: string }> | undefined;
  let contextAnalysis: string;

  if (category) {
    contextAnalysis =
      intent === 'starter'
        ? category.readingStarter(detail)
        : category.readingNextMove(detail);

    const toneDict = intent === 'starter' ? category.starters : category.nextMoves;
    const fn = toneDict[normalizedTone];
    if (fn) {
      pairs = fn(detail, isShort);
    }
  } else {
    contextAnalysis =
      intent === 'starter'
        ? `Open naturally around "${detail}" with zero stiffness so they immediately have something easy to respond to.`
        : `Acknowledge the current moment around "${detail}" and give them a clear, low-friction next move.`;
  }

  if (!pairs) {
    pairs = buildGenericPairs(detail, intent, normalizedTone, isShort);
  }

  const chosen = shufflePairs(pairs, 5);

  return {
    tone: normalizedTone,
    contextAnalysis,
    replies: chosen.map((p) => p.text),
    strategyLabels: chosen.map((p) => p.hint),
    mode: 'scenario',
    engine: 'contextual-nlp',
  };
}
