// Brantvale Jax agent catalog — the data-driven list of analysis agents.
//
// These 46 rows are SEEDED into the jax_agents table once (ON CONFLICT DO
// NOTHING), so the owner can enable/disable, edit anchor questions, or add new
// agents from the database without a code change. Editing this file does NOT
// overwrite rows that already exist; it only supplies the first-time defaults.
//
// Each agent: slug (stable id), title, group, focus, and anchor questions (its
// backbone — the agent asks its own beyond these). At run time every agent
// gives an answer with a confidence, searches the real published literature
// (OpenAlex, Crossref, PubMed, arXiv, Wikipedia, Google Books, Open Library),
// attaches the actual matching sources, and marks it Confirmed / Disputed /
// Missing. Children are never analyzed.

export const AGENT_CATALOG = [
  // ── Running today ──
  { slug: 'behavior', title: 'Behavioral patterns', grp: 'live', focus: 'What people do, and the patterns in it.',
    anchors: ['What is this person actually doing, step by step?', 'What repeats from their earlier clips?', "What's new or out of pattern today?", 'What leads to what — trigger to action?'] },
  { slug: 'sentiment', title: 'Emotional / sentiment signals', grp: 'live', focus: 'Mood, tone, valence — never a diagnosis.',
    anchors: ['Overall mood, and how strong?', 'Where does the feeling shift, and on what?', 'Do face, voice and body agree, or conflict?', "What's the moment that set the tone?"] },
  { slug: 'groups', title: 'Group vs. individual dynamics', grp: 'live', focus: 'How one person differs alone vs. with others.',
    anchors: ['Do they act differently alone vs. with others?', 'Who are they most themselves around?', 'What changes in a group?', 'Who do they adjust themselves to?'] },
  { slug: 'language', title: 'Topic & language', grp: 'live', focus: "What's talked about, and how it's said.",
    anchors: ["What's being talked about?", 'What words or phrases do they favor?', 'How formal or casual?', 'What topics do they avoid or drop?'] },
  { slug: 'anomalies', title: 'Anomalies & unknowns', grp: 'live', focus: "Anything that doesn't fit — the odd stuff.",
    anchors: ["What doesn't fit the usual pattern?", "What can't be explained from this clip?", "What's surprising or rare?", 'What would you need to see to understand it?'] },

  // ── Face & eyes ──
  { slug: 'blinking-eye-movement', title: 'Blinking & eye movement', grp: 'face_eyes', focus: 'Rate, bursts, where the eyes dart.',
    anchors: ['Blink rate, and where it spikes?', 'Long holds or rapid bursts?', 'Where do the eyes dart, and when?', 'Does blinking change with topic or mood?'] },
  { slug: 'gaze-eye-contact', title: 'Gaze & eye contact', grp: 'face_eyes', focus: 'Where they look, who at, for how long.',
    anchors: ['Where do they look most?', 'Who do they look at, who do they avoid?', 'How long is eye contact held?', 'When do they look away, and around what?'] },
  { slug: 'micro-expressions', title: 'Micro-expressions', grp: 'face_eyes', focus: 'The fleeting looks that cross a face.',
    anchors: ['Any expressions that flash and vanish?', 'Do they match the words, or contradict them?', 'What triggers them?', 'Which emotion leaks through?'] },
  { slug: 'tears-flushing-stress', title: 'Tears, flushing & visible stress', grp: 'face_eyes', focus: 'Physical signs the body shows.',
    anchors: ['Any tears, flushing, sweating?', 'When do they appear?', "What's happening right before?", 'Do they try to hide it?'] },
  { slug: 'smiling-real-vs-social', title: 'Smiling — real vs. social', grp: 'face_eyes', focus: 'Genuine vs. put-on, and when each shows.',
    anchors: ['Real smile (the eyes) or social (mouth only)?', 'When do they smile, and at what?', 'Does the smile match the moment?', 'Who are they smiling for?'] },

  // ── Body ──
  { slug: 'posture', title: 'Posture & how they hold themselves', grp: 'body', focus: 'Open, closed, leaning in or away.',
    anchors: ['Open or closed posture?', 'Leaning in or pulling away?', "Does posture change with who's there?", 'When do they straighten or slump?'] },
  { slug: 'hands-thinking-talking', title: 'Hands while thinking & talking', grp: 'body', focus: 'Gestures, what the hands do.',
    anchors: ['What do the hands do while talking?', 'Any gestures that repeat?', 'Do hands move more on certain topics?', 'Still hands or busy hands?'] },
  { slug: 'fidgeting-self-touch', title: 'Fidgeting & self-touch', grp: 'body', focus: 'Restlessness, soothing movements.',
    anchors: ['Any fidgeting, and with what?', 'Self-touch — face, hair, arms?', 'When does it increase?', 'What does it seem to track with?'] },
  { slug: 'stillness-vs-restlessness', title: 'Stillness vs. restlessness', grp: 'body', focus: 'When they go still, when they can’t.',
    anchors: ['When do they go completely still?', "When can't they sit still?", 'What flips them between the two?', 'Is the stillness focus, or freeze?'] },
  { slug: 'gait-movement', title: 'Gait & moving through a room', grp: 'body', focus: 'How they walk and carry themselves.',
    anchors: ['How do they move through the space?', 'Fast, slow, direct, wandering?', 'How do they carry their weight?', 'Does movement change with mood?'] },
  { slug: 'personal-space-distance', title: 'Personal space & distance', grp: 'body', focus: 'How close people stand or sit.',
    anchors: ['How close do they stand or sit to others?', 'Who do they get close to, who do they keep back from?', 'Do they move in or back off during talk?', 'Does distance change with the topic?'] },

  // ── Voice (draws on the voice-fingerprint layer: per-word pitch, frequency, loudness, vowel shape, and a cymatic/spectrogram image) ──
  { slug: 'pitch-tone-shifts', title: 'Pitch & tone shifts', grp: 'voice', focus: 'How the voice rises and falls. Uses the voice fingerprint.',
    anchors: ["What's the pitch range, high to low, across this clip?", 'Where does pitch jump or drop sharply, and on what word?', 'Do sentences rise at the end (questioning) or fall (certain)?', 'How does pitch change when the subject changes?'] },
  { slug: 'loudness-energy', title: 'Loudness & energy', grp: 'voice', focus: 'Volume and the push behind it. Uses the voice fingerprint.',
    anchors: ['How loud overall, and where does it spike or drop?', 'Does energy build or fade across the clip?', 'Which words are pushed the hardest?', 'Does loudness match the mood, or cut against it?'] },
  { slug: 'pace-rhythm', title: 'Pace & rhythm of speech', grp: 'voice', focus: 'Fast, slow, steady, breaking up. Uses the voice fingerprint.',
    anchors: ['Words per minute, and where it speeds up or slows?', 'Is the rhythm steady or broken?', 'Where does the pace change, and around what?', 'Rushed or unhurried overall?'] },
  { slug: 'pauses-hesitation', title: 'Pauses & hesitation', grp: 'voice', focus: 'The silences, and what sits in them. Uses the voice fingerprint.',
    anchors: ['Where are the pauses, and how long?', 'What comes right before and after each one?', 'Thinking, for effect, or avoidance?', 'Do pauses grow when the topic gets harder?'] },
  { slug: 'filler-words-false-starts', title: 'Filler words & false starts', grp: 'voice', focus: '"Um," restarts, trailing off.',
    anchors: ['How many fillers, and where do they land?', 'Where do sentences restart or trail off?', 'Do fillers cluster on certain topics?', "More or fewer than this person's usual?"] },
  { slug: 'laughter', title: 'Laughter — kind & timing', grp: 'voice', focus: 'What kind of laugh, and when. Uses the voice fingerprint.',
    anchors: ['What kind of laugh — real, nervous, polite?', 'What set it off?', "Who laughs along, who doesn't?", 'Where does laughter cover tension?'] },

  // ── Mood & how it spreads ──
  { slug: 'mood-of-moment', title: 'Mood of the moment', grp: 'mood', focus: 'The overall feel of the scene.',
    anchors: ["What's the overall feel — calm, tense, lively, heavy?", "What's driving it?", 'Is everyone in the same mood?', 'How does it change across the clip?'] },
  { slug: 'who-sets-mood', title: 'Who sets the mood', grp: 'mood', focus: 'The person the room takes its cue from.',
    anchors: ['Whose mood does the room seem to follow?', 'What do they do to set it?', 'Does it shift when they arrive or leave?', 'Is it intentional, or just their presence?'] },
  { slug: 'mood-contagion', title: 'Who follows whose mood', grp: 'mood', focus: 'How feeling spreads person to person.',
    anchors: ["Does one person's feeling spread to others?", 'Who catches it first?', 'Who resists it?', 'How fast does it move?'] },
  { slug: 'recovery-time', title: 'Recovery time', grp: 'mood', focus: 'How long to bounce back after something goes wrong.',
    anchors: ['After something goes wrong, how long to settle?', 'Who recovers fastest, who slowest?', 'What helps them bounce back?', 'Do they fully recover, or carry it?'] },
  { slug: 'tension-smoothing', title: 'How tension gets smoothed over', grp: 'mood', focus: 'Who eases it, and how.',
    anchors: ['Who eases the tension, and how?', 'A joke, a touch, a change of subject?', 'Does it actually work?', 'Who causes it vs. who calms it?'] },

  // ── Interaction & relationships ──
  { slug: 'who-starts-conversations', title: 'Who starts conversations', grp: 'interaction', focus: 'Who opens, who waits.',
    anchors: ['Who opens the talk?', 'Do they jump in or wait?', 'What do they open with?', 'Same person each time?'] },
  { slug: 'who-ends-conversations', title: 'Who ends conversations', grp: 'interaction', focus: 'Who closes them, and how.',
    anchors: ['Who closes the talk, and how?', 'Abrupt, or wound down gently?', 'Who gets the last word?', 'Does anyone get cut off?'] },
  { slug: 'interruptions-turn-taking', title: 'Interruptions & turn-taking', grp: 'interaction', focus: 'Who cuts in, who yields the floor.',
    anchors: ['Who interrupts whom?', 'Who yields the floor?', 'Is turn-taking even, or lopsided?', 'Who talks most, who least?'] },
  { slug: 'who-serves-helps', title: 'Who serves / helps whom', grp: 'interaction', focus: 'Small acts of care and who does them.',
    anchors: ['Small acts of care — who does them?', 'Who gets served or helped?', 'Is it mutual, or one-way?', 'Noticed, or taken for granted?'] },
  { slug: 'deference', title: 'Deference & who yields', grp: 'interaction', focus: 'Who gives way, who holds ground.',
    anchors: ['Who gives way in a disagreement?', 'Who holds their ground?', 'Whose word tends to close it?', 'Does it shift by topic?'] },
  { slug: 'affection-warmth', title: 'Affection & warmth', grp: 'interaction', focus: 'Signs of closeness and care.',
    anchors: ['Any signs of warmth or affection?', 'Who shows it, who receives it?', 'Words, touch, or looks?', 'Is it returned?'] },
  { slug: 'conflict-disagreement', title: 'Conflict & disagreement (adults)', grp: 'interaction', focus: 'How adults clash — no alerts, just noted.',
    anchors: ['Any disagreement, and over what? (adults only)', 'Handled heated, or calm?', 'Who escalates, who de-escalates?', 'Resolved, or just dropped?'] },
  { slug: 'closeness', title: 'Closeness between people', grp: 'interaction', focus: "Who's close to whom, how it shows.",
    anchors: ['Who seems closest to whom?', 'How does the closeness show?', 'Any distance or coolness?', "Does it match what you'd expect?"] },

  // ── Micro-moments ──
  { slug: 'hesitation', title: 'Hesitation before acting', grp: 'micro', focus: 'The pause right before a choice.',
    anchors: ['Any pause right before a choice?', 'How long, and before what?', 'Does it resolve, or stall?', 'What might be behind it?'] },
  { slug: 'started-not-finished', title: 'Started-but-not-finished', grp: 'micro', focus: 'Things begun and left undone.',
    anchors: ['Anything begun and left undone?', 'What got dropped, and when?', 'Interrupted, or abandoned?', 'Picked back up later?'] },
  { slug: 'say-vs-do', title: 'Say vs. do', grp: 'micro', focus: "Where words and actions don't match.",
    anchors: ['Where do words and actions not match?', "What they say they'll do vs. what they do?", 'Which wins — the words, or the body?', 'Aware of the gap, or not?'] },
  { slug: 'moments-between', title: 'The moments between things', grp: 'micro', focus: 'Transitions, the in-between.',
    anchors: ['What happens in the transitions?', 'How do they shift from one thing to the next?', 'Smooth, or jarring?', 'What shows in the in-between?'] },
  { slug: 'attention-distraction', title: 'Attention & distraction', grp: 'micro', focus: 'What pulls focus, and away.',
    anchors: ['What holds their attention?', 'What pulls it away?', 'How long can they stay on one thing?', 'What do they keep glancing at?'] },

  // ── Daily life ──
  { slug: 'meals-eating', title: 'Meals & eating behavior', grp: 'daily', focus: 'How people eat, share, stop.',
    anchors: ['How do they eat — fast, slow, picky?', 'Do they share, offer, or hold back?', 'Talk while eating, or focus on the food?', 'Finish, or leave it?'] },
  { slug: 'rituals-routines', title: 'Daily rituals & routines', grp: 'daily', focus: 'The repeated patterns of a day.',
    anchors: ['What repeats day to day?', 'The order they do things in?', 'What never changes?', 'What breaks the routine?'] },
  { slug: 'room-effect-mood', title: "The room's effect on mood", grp: 'daily', focus: 'Space, light, clutter and how it lands.',
    anchors: ['Does the space change how they feel?', 'Light, clutter, noise, size?', 'Where do they seem most at ease?', 'Does changing the room shift the mood?'] },
  { slug: 'weather-environment', title: "Weather & environment's effect", grp: 'daily', focus: 'How outside conditions change the room.',
    anchors: ["Does the weather outside change the room's mood?", 'More energy on bright days, less on gray?', 'Do storms, heat or cold show up in behavior?', 'Any seasonal patterns over time?'] },
  { slug: 'what-makes-laugh', title: 'What makes them laugh', grp: 'daily', focus: 'The triggers for real laughter.',
    anchors: ['What actually makes them laugh?', 'Who can get a laugh out of them?', 'What kind of humor lands?', 'What never does?'] },

  // ── Mindset & balance ──
  { slug: 'positive-negative-balance', title: 'Positive vs. negative balance', grp: 'mindset', focus: 'Every positive and negative — thoughts, acts, suggestions — counted and weighed on one scale.',
    anchors: ['Count the positives and negatives — thoughts, acts, suggestions — nothing left out, right down the middle.', 'Where does it land on the scale, positive to negative?', 'Does the balance track with their mood, confidence and swagger?', 'Over time, is this person trending more positive or more negative?', 'What flips them from one side to the other?'] },
];

export const AGENT_GROUPS = {
  live: 'Running today',
  face_eyes: 'Face & eyes',
  body: 'Body',
  voice: 'Voice',
  mood: 'Mood & how it spreads',
  interaction: 'Interaction & relationships',
  micro: 'Micro-moments',
  daily: 'Daily life',
  mindset: 'Mindset & balance',
};
