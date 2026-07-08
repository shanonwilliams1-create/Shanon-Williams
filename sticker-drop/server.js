import express from 'express';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

const __dirname = dirname(fileURLToPath(import.meta.url));
const app  = express();
const PORT = process.env.PORT || 3001;

const ANTHROPIC_KEY  = process.env.ANTHROPIC_KEY || process.env.CLAUDE_API_KEY || '';
const CLAUDE_MODEL   = process.env.CLAUDE_MODEL  || 'claude-opus-4-5';

app.use(express.json());

// ── In-memory rate limiter: 5 free AI stickers per IP per day ────────────────
const ipLimits = new Map(); // ip → { count, date }

function checkRateLimit(ip) {
  const today = new Date().toISOString().slice(0, 10);
  const entry = ipLimits.get(ip) || { count: 0, date: today };
  if (entry.date !== today) { entry.count = 0; entry.date = today; }
  if (entry.count >= 5) return false;
  entry.count += 1;
  ipLimits.set(ip, entry);
  return true;
}

// ── Sticker pack data ─────────────────────────────────────────────────────────
const STICKER_PACKS = [
  {
    id: 'boss-moves', name: 'Boss Moves', emoji: '💼',
    tagline: 'Built for hustlers and professionals',
    color: '#8b5cf6', glow: 'rgba(139,92,246,0.4)',
    stickers: [
      { id: 'boss-1', name: 'Rocket Launch',  emoji: '🚀', prompt: 'cute cartoon rocket ship launching with sparkle stars, sticker art, thick black outline, flat design, white background, no text' },
      { id: 'boss-2', name: 'Gold Trophy',    emoji: '🏆', prompt: 'shiny gold trophy cup with star burst, cute sticker art, thick black outline, flat design, white background, no text' },
      { id: 'boss-3', name: 'Money Bag',      emoji: '💰', prompt: 'fat green money bag with dollar sign coins flying, cute sticker art, thick black outline, flat illustration, white background' },
      { id: 'boss-4', name: 'Crown Boss',     emoji: '👑', prompt: 'golden crown dripping with gems, cute sticker art, thick black outline, glowing gold, flat design, white background' },
      { id: 'boss-5', name: 'Fire Up',        emoji: '🔥', prompt: 'big orange red fire flame, cute sticker art, thick black outline, flat design, white background, no text' },
      { id: 'boss-6', name: 'Power Shake',    emoji: '🤝', prompt: 'two hands handshake business deal, cute sticker art, thick black outline, flat illustration, white background' },
      { id: 'boss-7', name: 'Lightning',      emoji: '⚡', prompt: 'yellow lightning bolt with stars sparks, cute sticker art, thick black outline, flat design, white background' },
      { id: 'boss-8', name: 'Thumbs Up',      emoji: '👍', prompt: 'big thumbs up hand gesture, cute cartoon sticker art, thick black outline, flat illustration, white background' },
    ],
  },
  {
    id: 'teen-fire', name: 'Teen Fire', emoji: '⚡',
    tagline: 'Express yourself — no filter needed',
    color: '#f43f5e', glow: 'rgba(244,63,94,0.4)',
    stickers: [
      { id: 'teen-1', name: 'Cool Shades',  emoji: '😎', prompt: 'cool face wearing sunglasses smirking, kawaii sticker art, thick black outline, flat cartoon, white background' },
      { id: 'teen-2', name: 'Peace Out',    emoji: '✌️', prompt: 'peace sign hand gesture with rainbow, cute sticker art, thick black outline, colorful flat design, white background' },
      { id: 'teen-3', name: 'Star Shot',    emoji: '⭐', prompt: 'shooting star with sparkle glitter trail, cute sticker art, thick black outline, gold, flat design, white background' },
      { id: 'teen-4', name: 'Rainbow Heart',emoji: '🌈', prompt: 'rainbow arc inside a heart shape, cute sticker art, thick black outline, colorful, flat design, white background' },
      { id: 'teen-5', name: 'Magic Wand',   emoji: '✨', prompt: 'magic wand with sparkles and stars, cute sticker art, thick black outline, purple pink, flat design, white background' },
      { id: 'teen-6', name: 'Flex',         emoji: '💪', prompt: 'flexing bicep muscle arm, cute sticker art, thick black outline, flat cartoon, white background, no text' },
      { id: 'teen-7', name: 'Cute Ghost',   emoji: '👻', prompt: 'cute smiling ghost with big eyes, kawaii sticker art, thick black outline, flat design, white background' },
      { id: 'teen-8', name: 'Crystal Ball', emoji: '🔮', prompt: 'purple glowing crystal ball with stars swirling inside, cute sticker art, thick black outline, flat illustration, white background' },
    ],
  },
  {
    id: 'celebration', name: 'Celebration Station', emoji: '🎉',
    tagline: 'Every win deserves a sticker',
    color: '#f59e0b', glow: 'rgba(245,158,11,0.4)',
    stickers: [
      { id: 'cel-1', name: 'Party Blast',   emoji: '🎉', prompt: 'party popper exploding colorful confetti, cute sticker art, thick black outline, flat design, white background' },
      { id: 'cel-2', name: 'Birthday Cake', emoji: '🎂', prompt: 'birthday cake with candles and sparkle stars, cute sticker art, thick black outline, colorful, flat illustration, white background' },
      { id: 'cel-3', name: 'Champagne',     emoji: '🥂', prompt: 'champagne bottle popping cork with sparkle bubbles, cute sticker art, thick black outline, gold, flat design, white background' },
      { id: 'cel-4', name: 'Gift Box',      emoji: '🎁', prompt: 'wrapped gift box with big bow and stars, cute sticker art, thick black outline, red gold, flat illustration, white background' },
      { id: 'cel-5', name: 'Fireworks',     emoji: '🎆', prompt: 'colorful fireworks burst explosion, cute sticker art, thick black outline, flat design, dark blue white background' },
      { id: 'cel-6', name: 'Balloons',      emoji: '🎈', prompt: 'bunch of colorful round balloons floating with string, cute sticker art, thick black outline, flat illustration, white background' },
    ],
  },
  {
    id: 'love-vibes', name: 'Love & Vibes', emoji: '💕',
    tagline: 'Spread the love everywhere',
    color: '#ec4899', glow: 'rgba(236,72,153,0.4)',
    stickers: [
      { id: 'love-1', name: 'Big Heart',   emoji: '❤️', prompt: 'big red shiny heart with sparkle, cute sticker art, thick black outline, flat design, white background' },
      { id: 'love-2', name: 'Heart Eyes',  emoji: '😍', prompt: 'cute round face with big heart eyes smiling, kawaii sticker art, thick black outline, flat cartoon, white background' },
      { id: 'love-3', name: 'Pink Bloom',  emoji: '🌸', prompt: 'pink cherry blossom flower with petals, cute sticker art, thick black outline, flat illustration, white background' },
      { id: 'love-4', name: 'Butterfly',   emoji: '🦋', prompt: 'colorful butterfly with sparkle wings, cute sticker art, thick black outline, blue purple, flat design, white background' },
      { id: 'love-5', name: 'Hug Bear',    emoji: '🐻', prompt: 'cute teddy bear arms out for hug smiling, kawaii sticker art, thick black outline, brown, flat illustration, white background' },
      { id: 'love-6', name: 'Star Love',   emoji: '💫', prompt: 'glowing star with small heart inside, cute sticker art, thick black outline, gold and pink, flat design, white background' },
    ],
  },
  {
    id: 'hustle-sports', name: 'Hustle & Sports', emoji: '🏀',
    tagline: 'For the grind — on and off the court',
    color: '#10b981', glow: 'rgba(16,185,129,0.4)',
    stickers: [
      { id: 'sport-1', name: 'Hoops Fire',   emoji: '🏀', prompt: 'basketball on fire with flames, cute sticker art, thick black outline, orange red, flat design, white background' },
      { id: 'sport-2', name: 'Soccer Star',  emoji: '⚽', prompt: 'soccer ball with star burst, cute sticker art, thick black outline, flat illustration, white background' },
      { id: 'sport-3', name: 'Lift Heavy',   emoji: '🏋️', prompt: 'dumbbell weight with sweat drop and stars, cute sticker art, thick black outline, gray, flat design, white background' },
      { id: 'sport-4', name: 'Speed Run',    emoji: '🏃', prompt: 'running person with speed motion lines, cute sticker art, thick black outline, flat cartoon, white background' },
      { id: 'sport-5', name: 'Gold Medal',   emoji: '🥇', prompt: 'gold number one medal with ribbon, cute sticker art, thick black outline, gold blue, flat design, white background' },
      { id: 'sport-6', name: 'Sneaker Drip', emoji: '👟', prompt: 'colorful cool sneaker shoe with sparkles drip, cute sticker art, thick black outline, flat illustration, white background' },
    ],
  },
  {
    id: 'legal-eagles', name: 'Legal Eagles', emoji: '⚖️',
    tagline: 'For the attorneys who mean business',
    color: '#3b82f6', glow: 'rgba(59,130,246,0.4)',
    stickers: [
      { id: 'law-1', name: 'Justice Scale', emoji: '⚖️', prompt: 'golden scales of justice balanced perfectly, cute sticker art, thick black outline, flat design, white background' },
      { id: 'law-2', name: 'Gavel Bang',    emoji: '🔨', prompt: 'wooden judge gavel with impact stars boom, cute sticker art, thick black outline, flat design, white background' },
      { id: 'law-3', name: 'Law Books',     emoji: '📚', prompt: 'stack of law books with gold lettering, cute sticker art, thick black outline, flat illustration, white background' },
      { id: 'law-4', name: 'Victory Check', emoji: '✅', prompt: 'bold checkmark with star burst victory, cute sticker art, thick black outline, green, flat design, white background' },
      { id: 'law-5', name: 'Shield Strong', emoji: '🛡️', prompt: 'blue shield with gold star emblem, cute sticker art, thick black outline, flat design, white background' },
      { id: 'law-6', name: 'Briefcase',     emoji: '💼', prompt: 'classic leather briefcase with buckle clasp, cute sticker art, thick black outline, brown, flat illustration, white background' },
    ],
  },
  {
    id: 'cute-animals', name: 'Cute Animals', emoji: '🐾',
    tagline: 'Fluffy, cuddly, and too cute to handle',
    color: '#f97316', glow: 'rgba(249,115,22,0.4)',
    stickers: [
      { id: 'ani-1', name: 'Kitty Cat',    emoji: '🐱', prompt: 'kawaii cute cat face with big sparkle eyes, sitting happy, kawaii sticker art, thick black outline, pastel pink, flat design, white background' },
      { id: 'ani-2', name: 'Puppy Love',   emoji: '🐶', prompt: 'adorable puppy dog face with floppy ears and heart eyes, kawaii sticker art, thick black outline, flat illustration, white background' },
      { id: 'ani-3', name: 'Baby Bunny',   emoji: '🐰', prompt: 'cute fluffy baby bunny with pink inner ears, kawaii sticker art, thick black outline, white and pink, flat design, white background' },
      { id: 'ani-4', name: 'Panda Hug',    emoji: '🐼', prompt: 'cute panda bear with round cheeks waving, kawaii sticker art, thick black outline, black and white, flat illustration, white background' },
      { id: 'ani-5', name: 'Baby Fox',     emoji: '🦊', prompt: 'adorable baby fox with big eyes and fluffy tail, kawaii sticker art, thick black outline, orange, flat design, white background' },
      { id: 'ani-6', name: 'Pink Pig',     emoji: '🐷', prompt: 'cute chubby pink pig face with curly tail, kawaii sticker art, thick black outline, pink, flat illustration, white background' },
      { id: 'ani-7', name: 'Frog Squad',   emoji: '🐸', prompt: 'cute smiling frog with big eyes wearing bow, kawaii sticker art, thick black outline, green, flat design, white background' },
      { id: 'ani-8', name: 'Sleepy Bear',  emoji: '🐻', prompt: 'sleepy bear with closed crescent eyes and ZZZ, kawaii sticker art, thick black outline, brown, flat design, white background' },
      { id: 'ani-9', name: 'Dino Cute',    emoji: '🦕', prompt: 'cute pastel green baby dinosaur with stars, kawaii sticker art, thick black outline, flat illustration, white background' },
      { id: 'ani-10', name: 'Koala Chill', emoji: '🐨', prompt: 'cute koala bear hanging on branch relaxed, kawaii sticker art, thick black outline, gray, flat design, white background' },
    ],
  },
  {
    id: 'bugs-insects', name: 'Bug World', emoji: '🦋',
    tagline: 'Creepy-cute bugs that slap different',
    color: '#84cc16', glow: 'rgba(132,204,22,0.4)',
    stickers: [
      { id: 'bug-1', name: 'Flutter Fly',   emoji: '🦋', prompt: 'colorful butterfly with sparkling wings, kawaii sticker art, thick black outline, pastel purple pink, flat design, white background' },
      { id: 'bug-2', name: 'Lady Bug',      emoji: '🐞', prompt: 'cute round ladybug with polka dots waving, kawaii sticker art, thick black outline, red black, flat illustration, white background' },
      { id: 'bug-3', name: 'Honey Bee',     emoji: '🐝', prompt: 'cute bumblebee with striped body and wings smiling, kawaii sticker art, thick black outline, yellow black, flat design, white background' },
      { id: 'bug-4', name: 'Glowworm',      emoji: '🐛', prompt: 'cute glowing caterpillar with sparkle lights, kawaii sticker art, thick black outline, green and yellow, flat illustration, white background' },
      { id: 'bug-5', name: 'Dragonfly',     emoji: '✨', prompt: 'cute dragonfly with iridescent wings and sparkles, kawaii sticker art, thick black outline, blue green, flat design, white background' },
      { id: 'bug-6', name: 'Snail Mail',    emoji: '🐌', prompt: 'cute snail with spiral shell carrying tiny envelope letter, kawaii sticker art, thick black outline, pastel, flat illustration, white background' },
      { id: 'bug-7', name: 'Spider Web',    emoji: '🕷️', prompt: 'cute tiny spider on sparkly web, kawaii sticker art, thick black outline, purple pink, flat design, white background' },
      { id: 'bug-8', name: 'Firefly Night', emoji: '🌙', prompt: 'cute firefly glowing in dark with light tail sparkle, kawaii sticker art, thick black outline, yellow green, flat illustration, white background' },
    ],
  },
  {
    id: 'selfie-moods', name: 'Selfie Moods', emoji: '🤳',
    tagline: 'Your whole personality — in a sticker',
    color: '#e879f9', glow: 'rgba(232,121,249,0.4)',
    stickers: [
      { id: 'self-1', name: 'That Girl',    emoji: '💅', prompt: 'cute girl face painting nails looking confident, kawaii sticker art, thick black outline, trendy fashion, flat design, white background' },
      { id: 'self-2', name: 'Eye Roll',     emoji: '🙄', prompt: 'cute face rolling eyes sassily, kawaii sticker art, thick black outline, flat cartoon, expressive, white background' },
      { id: 'self-3', name: 'Selfie Pose',  emoji: '📸', prompt: 'cute girl taking selfie with phone peace sign, kawaii sticker art, thick black outline, pink, flat illustration, white background' },
      { id: 'self-4', name: 'Bored Face',   emoji: '😑', prompt: 'bored unimpressed cute face with deadpan expression, kawaii sticker art, thick black outline, flat design, white background' },
      { id: 'self-5', name: 'Glow Up',      emoji: '✨', prompt: 'girl face with sparkles glowing beautifully, transformation glow up, kawaii sticker art, thick black outline, gold sparkles, flat design, white background' },
      { id: 'self-6', name: 'Mood 100',     emoji: '💯', prompt: 'cute face with 100 rating perfect mood, kawaii sticker art, thick black outline, pink and gold, flat illustration, white background' },
      { id: 'self-7', name: 'No Thanks',    emoji: '🚫', prompt: 'cute face pushing away with hand NO gesture sassy, kawaii sticker art, thick black outline, flat cartoon, white background' },
      { id: 'self-8', name: 'Crying Laugh', emoji: '😭', prompt: 'face crying laughing tears streaming, kawaii sticker art, thick black outline, expressive funny, flat design, white background' },
    ],
  },
  {
    id: 'flowers-nature', name: 'Flowers & Nature', emoji: '🌺',
    tagline: 'Beautiful, fresh, in bloom',
    color: '#f472b6', glow: 'rgba(244,114,182,0.4)',
    stickers: [
      { id: 'fl-1', name: 'Sunflower',    emoji: '🌻', prompt: 'cheerful sunflower with big petals and smiley face, kawaii sticker art, thick black outline, yellow, flat design, white background' },
      { id: 'fl-2', name: 'Rose Gold',    emoji: '🌹', prompt: 'beautiful rose with sparkle dewdrops, kawaii sticker art, thick black outline, pink red, flat illustration, white background' },
      { id: 'fl-3', name: 'Cherry Bloom', emoji: '🌸', prompt: 'cherry blossom branch with pink flowers petals falling, kawaii sticker art, thick black outline, soft pink, flat design, white background' },
      { id: 'fl-4', name: 'Rainbow Tulip',emoji: '🌷', prompt: 'colorful tulip with rainbow gradient petals, kawaii sticker art, thick black outline, flat illustration, white background' },
      { id: 'fl-5', name: 'Cactus Cute',  emoji: '🌵', prompt: 'cute tiny cactus in pot with flowers on top smiling, kawaii sticker art, thick black outline, green pink, flat design, white background' },
      { id: 'fl-6', name: 'Mushroom Pop', emoji: '🍄', prompt: 'cute mushroom with polka dots and sparkles, kawaii sticker art, thick black outline, red white, flat illustration, white background' },
      { id: 'fl-7', name: 'Moon Flower',  emoji: '🌙', prompt: 'crescent moon with small flowers growing on it, kawaii sticker art, thick black outline, purple and pink, flat design, white background' },
      { id: 'fl-8', name: 'Leaf Vibes',   emoji: '🍃', prompt: 'fresh green leaf with sparkle drops, kawaii sticker art, thick black outline, green, flat illustration, white background' },
    ],
  },
  {
    id: 'zodiac', name: 'Zodiac Signs', emoji: '♈',
    tagline: 'What is your sign? Wear it proudly',
    color: '#818cf8', glow: 'rgba(129,140,248,0.4)',
    stickers: [
      { id: 'zod-1',  name: 'Aries ♈',      emoji: '♈', prompt: 'aries ram zodiac sign with stars and fire, kawaii sticker art, thick black outline, red gold, flat design, white background' },
      { id: 'zod-2',  name: 'Taurus ♉',     emoji: '♉', prompt: 'taurus bull zodiac sign with flowers, kawaii sticker art, thick black outline, green gold, flat design, white background' },
      { id: 'zod-3',  name: 'Gemini ♊',     emoji: '♊', prompt: 'gemini twins zodiac sign with stars, kawaii sticker art, thick black outline, yellow purple, flat design, white background' },
      { id: 'zod-4',  name: 'Cancer ♋',     emoji: '♋', prompt: 'cancer crab zodiac sign with moon, kawaii sticker art, thick black outline, silver blue, flat design, white background' },
      { id: 'zod-5',  name: 'Leo ♌',        emoji: '♌', prompt: 'leo lion zodiac sign with crown sparkles, kawaii sticker art, thick black outline, orange gold, flat design, white background' },
      { id: 'zod-6',  name: 'Virgo ♍',      emoji: '♍', prompt: 'virgo maiden zodiac sign with wheat flowers, kawaii sticker art, thick black outline, green brown, flat design, white background' },
      { id: 'zod-7',  name: 'Libra ♎',      emoji: '♎', prompt: 'libra scales zodiac sign with hearts, kawaii sticker art, thick black outline, pink gold, flat design, white background' },
      { id: 'zod-8',  name: 'Scorpio ♏',    emoji: '♏', prompt: 'scorpio scorpion zodiac sign with stars, kawaii sticker art, thick black outline, dark red purple, flat design, white background' },
      { id: 'zod-9',  name: 'Sagittarius ♐',emoji: '♐', prompt: 'sagittarius archer bow arrow zodiac sign with sparkles, kawaii sticker art, thick black outline, purple orange, flat design, white background' },
      { id: 'zod-10', name: 'Capricorn ♑',  emoji: '♑', prompt: 'capricorn sea goat zodiac sign with stars, kawaii sticker art, thick black outline, brown green, flat design, white background' },
      { id: 'zod-11', name: 'Aquarius ♒',   emoji: '♒', prompt: 'aquarius water bearer zodiac sign with waves stars, kawaii sticker art, thick black outline, blue teal, flat design, white background' },
      { id: 'zod-12', name: 'Pisces ♓',     emoji: '♓', prompt: 'pisces fish pair zodiac sign with bubbles, kawaii sticker art, thick black outline, blue purple, flat design, white background' },
    ],
  },
];

// ── API: Get all packs ────────────────────────────────────────────────────────
app.get('/api/packs', (_req, res) => {
  const packs = STICKER_PACKS.map(pack => ({
    ...pack,
    stickers: pack.stickers.map(s => {
      const seed = s.id.split('').reduce((a, c) => a + c.charCodeAt(0), 42);
      return {
        ...s,
        image_url: `https://image.pollinations.ai/prompt/${encodeURIComponent(s.prompt)}?width=512&height=512&nologo=true&enhance=true&seed=${seed}`,
      };
    }),
  }));
  res.json({ packs });
});

// ── API: AI custom sticker generation ────────────────────────────────────────
app.post('/api/generate', async (req, res) => {
  const ip = req.headers['x-forwarded-for']?.split(',')[0]?.trim() || req.socket.remoteAddress || 'unknown';
  if (!checkRateLimit(ip)) {
    return res.status(429).json({ error: 'Free limit reached (5/day). Subscribe for unlimited.' });
  }
  const { description, style = 'cartoon' } = req.body;
  if (!description?.trim()) return res.status(400).json({ error: 'description required' });

  const styleHints = {
    cartoon:   'cute cartoon sticker art, thick black outline, flat design',
    kawaii:    'kawaii cute chibi style, big eyes, thick black outline, flat design',
    graffiti:  'graffiti street art style, bold colors, thick outline, urban',
    pixel:     'pixel art style, 8-bit retro, chunky pixels, flat design',
    realistic: 'semi-realistic illustrated sticker, detailed, thick black outline',
    logo:      'clean minimalist logo sticker, bold simple shapes, flat design',
  };
  const styleTag = styleHints[style] || styleHints.cartoon;

  let finalPrompt = `${description}, ${styleTag}, white background, no text, no watermark`;
  let name = description.slice(0, 25);
  let emoji = '✨';

  if (ANTHROPIC_KEY) {
    try {
      const aiRes = await fetch('https://api.anthropic.com/v1/messages', {
        method: 'POST',
        headers: {
          'x-api-key': ANTHROPIC_KEY,
          'anthropic-version': '2023-06-01',
          'content-type': 'application/json',
        },
        body: JSON.stringify({
          model: CLAUDE_MODEL, max_tokens: 200,
          messages: [{
            role: 'user',
            content: `You write image prompts for AI sticker art. User wants: "${description}" in style: ${style}. Write a vivid, detailed sticker prompt. Always include: ${styleTag}, white background, no text, no watermark. Return ONLY valid JSON: {"prompt":"...","name":"short 1-3 word name","emoji":"single emoji"}`,
          }],
        }),
      });
      const aiData = await aiRes.json();
      const parsed = JSON.parse(aiData.content[0].text.replace(/```json\n?|```/g, '').trim());
      finalPrompt = `${parsed.prompt}, ${styleTag}, white background, no text, no watermark`;
      name  = parsed.name  || name;
      emoji = parsed.emoji || emoji;
    } catch { /* use defaults */ }
  }

  const seed = Date.now() % 99999;
  const image_url = `https://image.pollinations.ai/prompt/${encodeURIComponent(finalPrompt)}?width=512&height=512&nologo=true&enhance=true&seed=${seed}`;

  res.json({ sticker: { image_url, name, emoji, prompt: finalPrompt } });
});

// ── Disappearing sticker drops ───────────────────────────────────────────────
// In-memory store: dropId → { sticker_url, name, emoji, pack_id, expires_at, view_count, self_destruct, destroyed }
const drops = new Map();

function randomId(len = 10) {
  const chars = 'abcdefghijkmnpqrstuvwxyz23456789';
  return Array.from({ length: len }, () => chars[Math.floor(Math.random() * chars.length)]).join('');
}

// Clean up expired drops every 10 minutes
setInterval(() => {
  const now = Date.now();
  for (const [id, drop] of drops) {
    if (drop.expires_at && drop.expires_at < now) drops.delete(id);
  }
}, 10 * 60 * 1000);

// Create a drop link
app.post('/api/drop', (req, res) => {
  const { sticker_url, name, emoji, pack_id, ttl = '24h', self_destruct = false } = req.body;
  if (!sticker_url) return res.status(400).json({ error: 'sticker_url required' });

  const ttlMap = { '1h': 3600, '24h': 86400, '7d': 604800, 'poof': 1 };
  const seconds = ttlMap[ttl] || 86400;
  const expires_at = Date.now() + seconds * 1000;

  const id = randomId();
  drops.set(id, {
    sticker_url, name: name || 'Sticker', emoji: emoji || '✨', pack_id,
    expires_at,
    self_destruct: ttl === 'poof' || self_destruct,
    destroyed: false,
    view_count: 0,
    created_at: Date.now(),
    ttl,
  });

  res.json({ id, url: `/drop/${id}`, expires_at, ttl });
});

// View a drop
app.get('/api/drop/:id', (req, res) => {
  const drop = drops.get(req.params.id);
  if (!drop) return res.json({ status: 'vanished', reason: 'not_found' });

  const now = Date.now();
  if (drop.expires_at && drop.expires_at < now) {
    drops.delete(req.params.id);
    return res.json({ status: 'vanished', reason: 'expired' });
  }
  if (drop.destroyed) return res.json({ status: 'vanished', reason: 'opened' });

  drop.view_count += 1;

  // Self-destruct after first view
  if (drop.self_destruct && drop.view_count >= 1) drop.destroyed = true;

  res.json({
    status: 'alive',
    sticker_url: drop.sticker_url,
    name: drop.name,
    emoji: drop.emoji,
    pack_id: drop.pack_id,
    expires_at: drop.expires_at,
    ttl: drop.ttl,
    self_destruct: drop.self_destruct,
    destroyed: drop.destroyed,
    view_count: drop.view_count,
  });
});

// ── Health check ──────────────────────────────────────────────────────────────
app.get('/health', (_req, res) => res.json({ status: 'ok', service: 'sticker-drop' }));

// ── Serve built frontend ──────────────────────────────────────────────────────
app.use(express.static(join(__dirname, 'dist')));
app.get('*', (_req, res) => res.sendFile(join(__dirname, 'dist', 'index.html')));

app.listen(PORT, () => console.log(`StickerDrop on port ${PORT}`));
