import express from 'express';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import { createClient } from '@supabase/supabase-js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const app  = express();
const PORT = process.env.PORT || 3001;

const ANTHROPIC_KEY  = process.env.ANTHROPIC_KEY || process.env.CLAUDE_API_KEY || '';
const CLAUDE_MODEL   = process.env.CLAUDE_MODEL  || 'claude-opus-4-5';
const OPENAI_KEY     = process.env.OPENAI_API_KEY || '';
const SITE_URL       = process.env.SITE_URL      || `http://localhost:${PORT}`;

// ── Square ────────────────────────────────────────────────────────────────────
let squareClient = null;
try {
  if (process.env.SQUARE_ACCESS_TOKEN) {
    const { Client, Environment } = await import('square');
    squareClient = new Client({
      accessToken: process.env.SQUARE_ACCESS_TOKEN,
      environment: process.env.SQUARE_ENVIRONMENT === 'production' ? Environment.Production : Environment.Sandbox,
    });
    console.log('✅ Square connected — payments ready');
  }
} catch { /* square not installed or no key */ }

// ── Supabase — persistent storage ─────────────────────────────────────────────
const SUPABASE_URL = process.env.SUPABASE_URL || '';
const SUPABASE_KEY = process.env.SUPABASE_KEY || '';
const supabase = SUPABASE_URL && SUPABASE_KEY
  ? createClient(SUPABASE_URL, SUPABASE_KEY)
  : null;
if (supabase) console.log('✅ Supabase connected — cards and drops are persistent');
else console.log('⚠️  No Supabase — using in-memory storage (data lost on restart)');

// In-memory purchase store: sessionId → { pack_id, pack_name, paid_at }
const purchases = new Map();

// ── Square Webhook — MUST be before express.json() ───────────────────────────
import crypto from 'crypto';
app.post('/api/webhook', express.raw({ type: 'application/json' }), (req, res) => {
  const sigKey = process.env.SQUARE_WEBHOOK_SIGNATURE_KEY;
  if (sigKey) {
    const body = req.body.toString();
    const fullUrl = `${SITE_URL}/api/webhook`;
    const expected = crypto.createHmac('sha256', sigKey).update(fullUrl + body).digest('base64');
    if (req.headers['x-square-hmacsha256-signature'] !== expected) {
      return res.status(403).send('Invalid signature');
    }
  }
  let event;
  try { event = JSON.parse(req.body.toString()); } catch { return res.status(400).send('Bad payload'); }
  if (event.type === 'payment.completed') {
    const payment = event.data?.object?.payment;
    if (payment?.order_id) {
      const ref = payment.reference_id || '';
      purchases.set(payment.order_id, { pack_id: ref, paid: true, paid_at: new Date().toISOString() });
    }
  }
  res.json({ received: true });
});

// ── Global middleware ─────────────────────────────────────────────────────────
app.use(express.json());

// ── In-memory rate limiter: 5 free AI stickers per IP per day ────────────────
const ipLimits = new Map();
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
      { id: 'boss-1', name: 'Rocket Launch',  emoji: '🚀', prompt: 'sleek chrome rocket ship blasting off trailing roaring orange-gold flame plume with motion speed lines and star sparkles behind it, dramatic low angle view, bold cel-shaded cartoon sticker illustration, crisp 3px black outline, vivid colors, white background, no text' },
      { id: 'boss-2', name: 'Gold Trophy',    emoji: '🏆', prompt: 'gleaming championship trophy with ornate engraved flutes, radiating eight golden victory rays with tiny stars at tips, polished 24-karat metallic finish with warm reflections, bold cel-shaded cartoon sticker, thick black outline, rich amber and gold palette, white background' },
      { id: 'boss-3', name: 'Money Bag',      emoji: '💰', prompt: 'fat bulging money bag with big dollar sign, seams straining, gold coins and green bills bursting out the top with trajectory arcs, playful cartoon energy, bold illustration, thick black outline, vivid emerald green and gold, white background' },
      { id: 'boss-4', name: 'Crown Boss',     emoji: '👑', prompt: 'majestic royal crown with alternating ruby red and sapphire blue gemstones, ornate golden filigree base, gleaming light reflections with small sparkle stars, elevated three-quarter view, bold cartoon illustration, crisp thick black outline, rich gold, white background' },
      { id: 'boss-5', name: 'Fire Up',        emoji: '🔥', prompt: 'roaring bonfire-style flame with bright white-hot center core fading to vivid orange body and crimson red tips, dynamic swirling teardrop shape, wisp tendrils at top, bold cartoon illustration, thick black outline, intense orange red yellow gradient, white background' },
      { id: 'boss-6', name: 'Power Shake',    emoji: '🤝', prompt: 'firm powerful handshake between two confident hands with a starburst explosion of gold energy lines and stars radiating from the grip point, bold cartoon illustration, thick black outline, skin-warm tones with gold accents, white background' },
      { id: 'boss-7', name: 'Lightning',      emoji: '⚡', prompt: 'thick jagged electric lightning bolt in blazing yellow with glowing electric-blue crackling aura around the edges, tiny arc sparks and starbursts at tips, bold cartoon illustration, thick black outline, yellow and electric blue, white background' },
      { id: 'boss-8', name: 'Thumbs Up',      emoji: '👍', prompt: 'chunky expressive thumbs-up hand gesture with rounded knuckles and sleeve cuff, bold approval energy, tiny radiating approval starbursts around thumb, bold cartoon illustration, thick black outline, warm skin tone, white background' },
    ],
  },
  {
    id: 'teen-fire', name: 'Teen Fire', emoji: '⚡',
    tagline: 'Express yourself — no filter needed',
    color: '#f43f5e', glow: 'rgba(244,63,94,0.4)',
    stickers: [
      { id: 'teen-1', name: 'Cool Shades',  emoji: '😎', prompt: 'super confident round face with huge reflective aviator sunglasses tilted at an angle, subtle smirk, streetwear energy, bold kawaii cartoon illustration, thick black outline, warm skin tone with pink blush, white background' },
      { id: 'teen-2', name: 'Peace Out',    emoji: '✌️', prompt: 'expressive hand throwing a wide confident peace sign, rainbow arc exploding behind it with each color band distinct and vivid, bold cartoon illustration, thick black outline, saturated rainbow colors, white background' },
      { id: 'teen-3', name: 'Star Shot',    emoji: '⭐', prompt: 'gleaming five-pointed shooting star blazing across with a long comet tail of glitter sparkles and stardust, dynamic diagonal trajectory, bold cartoon illustration, thick black outline, bright gold and warm yellow with white sparkle accents, white background' },
      { id: 'teen-4', name: 'Rainbow Heart',emoji: '🌈', prompt: 'full rainbow arc with all seven vibrant color bands nested inside a bold chunky heart silhouette, punchy and graphic, bold cartoon illustration, thick black outline, saturated ROYGBIV colors, white background' },
      { id: 'teen-5', name: 'Magic Wand',   emoji: '✨', prompt: 'elegant magic wand with a bright star tip erupting in a burst of sparkle stars and fairy dust trails of various sizes, dynamic wand-wave pose, bold cartoon illustration, thick black outline, deep purple wand with glowing gold and pink sparkles, white background' },
      { id: 'teen-6', name: 'Flex',         emoji: '💪', prompt: 'massive flexed bicep arm with bulging defined muscle, tiny sweat drops and energy lines radiating outward showing serious power, bold cartoon illustration, thick black outline, warm tan skin tone with vibrant energy, white background' },
      { id: 'teen-7', name: 'Cute Ghost',   emoji: '👻', prompt: 'adorable chubby ghost with large glossy sparkle eyes and wide goofy grin, wispy floaty body with rounded base, one tiny arm waving hello, bold kawaii cartoon illustration, thick black outline, pure white ghost with soft blue shadow, white background' },
      { id: 'teen-8', name: 'Crystal Ball', emoji: '🔮', prompt: 'deep purple glowing crystal orb with swirling luminous mist and tiny constellation stars visible inside, subtle surface reflection highlight, bold cartoon illustration, thick black outline, deep indigo purple with cyan and gold glowing inner light, white background' },
    ],
  },
  {
    id: 'celebration', name: 'Celebration Station', emoji: '🎉',
    tagline: 'Every win deserves a sticker',
    color: '#f59e0b', glow: 'rgba(245,158,11,0.4)',
    stickers: [
      { id: 'cel-1', name: 'Party Blast',   emoji: '🎉', prompt: 'party popper cannon exploding with a massive spray of confetti in every color, streamers spiraling outward and tiny star shapes mid-air, dynamic celebration energy, bold cartoon illustration, thick black outline, vivid multicolor confetti, white background' },
      { id: 'cel-2', name: 'Birthday Cake', emoji: '🎂', prompt: 'tall three-layer birthday cake with colorful frosting swirls, six lit candles with bright flames and a halo of sparkle stars circling the top, bold cartoon illustration, thick black outline, pastel pink blue yellow tiers with white frosting, white background' },
      { id: 'cel-3', name: 'Champagne',     emoji: '🥂', prompt: 'champagne bottle with cork rocketing out trailing golden bubbles and a fizzing foam arc, motion lines showing the cork flying upward, bold cartoon illustration, thick black outline, deep green bottle with gold foil label and sparkling yellow bubbles, white background' },
      { id: 'cel-4', name: 'Gift Box',      emoji: '🎁', prompt: 'perfectly wrapped gift box with a huge oversized glossy bow on top, small sparkle stars floating around it, bold cartoon illustration, thick black outline, cherry red box with shiny gold ribbon and bow, white background' },
      { id: 'cel-5', name: 'Fireworks',     emoji: '🎆', prompt: 'four simultaneous firework bursts in red yellow blue and green against a deep midnight blue sky, each burst with multiple radial sparks and glowing ember tails, bold cartoon illustration, thick black outline, vivid saturated firework colors on dark navy, white border' },
      { id: 'cel-6', name: 'Balloons',      emoji: '🎈', prompt: 'bouquet of five round balloons in vivid red yellow blue green and pink, each with a shiny white highlight circle and long curling ribbons twisting below, bold cartoon illustration, thick black outline, bright saturated balloon colors, white background' },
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
      { id: 'zod-1',  name: 'Aries ♈',       emoji: '♈', prompt: 'aries ram zodiac sign with stars and fire, kawaii sticker art, thick black outline, red gold, flat design, white background' },
      { id: 'zod-2',  name: 'Taurus ♉',      emoji: '♉', prompt: 'taurus bull zodiac sign with flowers, kawaii sticker art, thick black outline, green gold, flat design, white background' },
      { id: 'zod-3',  name: 'Gemini ♊',      emoji: '♊', prompt: 'gemini twins zodiac sign with stars, kawaii sticker art, thick black outline, yellow purple, flat design, white background' },
      { id: 'zod-4',  name: 'Cancer ♋',      emoji: '♋', prompt: 'cancer crab zodiac sign with moon, kawaii sticker art, thick black outline, silver blue, flat design, white background' },
      { id: 'zod-5',  name: 'Leo ♌',         emoji: '♌', prompt: 'leo lion zodiac sign with crown sparkles, kawaii sticker art, thick black outline, orange gold, flat design, white background' },
      { id: 'zod-6',  name: 'Virgo ♍',       emoji: '♍', prompt: 'virgo maiden zodiac sign with wheat flowers, kawaii sticker art, thick black outline, green brown, flat design, white background' },
      { id: 'zod-7',  name: 'Libra ♎',       emoji: '♎', prompt: 'libra scales zodiac sign with hearts, kawaii sticker art, thick black outline, pink gold, flat design, white background' },
      { id: 'zod-8',  name: 'Scorpio ♏',     emoji: '♏', prompt: 'scorpio scorpion zodiac sign with stars, kawaii sticker art, thick black outline, dark red purple, flat design, white background' },
      { id: 'zod-9',  name: 'Sagittarius ♐', emoji: '♐', prompt: 'sagittarius archer bow arrow zodiac sign with sparkles, kawaii sticker art, thick black outline, purple orange, flat design, white background' },
      { id: 'zod-10', name: 'Capricorn ♑',   emoji: '♑', prompt: 'capricorn sea goat zodiac sign with stars, kawaii sticker art, thick black outline, brown green, flat design, white background' },
      { id: 'zod-11', name: 'Aquarius ♒',    emoji: '♒', prompt: 'aquarius water bearer zodiac sign with waves stars, kawaii sticker art, thick black outline, blue teal, flat design, white background' },
      { id: 'zod-12', name: 'Pisces ♓',      emoji: '♓', prompt: 'pisces fish pair zodiac sign with bubbles, kawaii sticker art, thick black outline, blue purple, flat design, white background' },
    ],
  },
  {
    id: 'usa-world-cup', name: 'USA 🇺🇸 FIFA 2026', emoji: '⚽',
    tagline: 'Go USA! FIFA World Cup 2026 — host nation pride',
    color: '#dc2626', glow: 'rgba(220,38,38,0.4)',
    stickers: [
      { id: 'usa-1', name: 'Eagle Pride',    emoji: '🦅', prompt: 'american bald eagle with usa flag colors proud strong stars, cute sticker art, thick black outline, red white blue, flat design, white background' },
      { id: 'usa-2', name: 'GOOOAL! USA',   emoji: '⚽', prompt: 'soccer ball flying into goal net explosion USA celebration confetti, cute sticker art, thick black outline, red white blue, flat design, white background' },
      { id: 'usa-3', name: 'Flag Wave',      emoji: '🇺🇸', prompt: 'american flag waving proudly with sparkle stars, cute sticker art, thick black outline, red white blue, flat illustration, white background' },
      { id: 'usa-4', name: 'World Cup',      emoji: '🏆', prompt: 'FIFA world cup trophy gleaming gold with usa stars, cute sticker art, thick black outline, gold, flat design, white background' },
      { id: 'usa-5', name: 'USA Soccer',     emoji: '🏅', prompt: 'soccer player in generic usa colors scoring goal arms raised victory, cute cartoon sticker art, thick black outline, flat design, white background' },
      { id: 'usa-6', name: 'Lady Liberty',   emoji: '🗽', prompt: 'statue of liberty kawaii cute version holding soccer ball torch, sticker art, thick black outline, green gold, flat design, white background' },
      { id: 'usa-7', name: 'Go USA!',        emoji: '📣', prompt: 'GO USA bold text with fireworks stars stripes burst, sticker art, thick black outline, red white blue, flat design, white background' },
      { id: 'usa-8', name: 'Soccer Heart',   emoji: '❤️', prompt: 'heart with usa flag pattern and soccer ball, love america world cup, kawaii sticker art, thick black outline, red white blue, flat design, white background' },
    ],
  },
  {
    id: 'vehicles', name: 'Ride Mode', emoji: '✈️',
    tagline: 'Planes, cars, trucks — no logos, all vibes',
    color: '#0ea5e9', glow: 'rgba(14,165,233,0.4)',
    stickers: [
      { id: 'veh-1', name: 'Jet Blast',    emoji: '✈️', prompt: 'commercial jet airplane flying through clouds speed trail, cute sticker art, thick black outline, blue white, flat design, white background, no brand logos' },
      { id: 'veh-2', name: 'Fighter Jet',  emoji: '🛩️', prompt: 'sleek military fighter jet with afterburner flame trail, cute sticker art, thick black outline, gray blue orange, flat illustration, white background, no logos' },
      { id: 'veh-3', name: 'Speed Car',    emoji: '🏎️', prompt: 'fast sports car with speed lines and flame, cute sticker art, thick black outline, red orange, flat design, white background, no brand logos' },
      { id: 'veh-4', name: 'Big Rig',      emoji: '🚛', prompt: 'big semi truck 18 wheeler chrome grill on highway, cute sticker art, thick black outline, blue silver, flat illustration, white background, no brand logos' },
      { id: 'veh-5', name: 'Pickup Beast', emoji: '🛻', prompt: 'rugged pickup truck off road mud splash monster wheels, cute sticker art, thick black outline, red, flat design, white background, no brand logos' },
      { id: 'veh-6', name: 'Helicopter',   emoji: '🚁', prompt: 'helicopter with spinning rotors and wind lines, cute sticker art, thick black outline, yellow black, flat illustration, white background, no logos' },
      { id: 'veh-7', name: 'Hot Rod',      emoji: '🚗', prompt: 'classic hot rod low rider car with flames custom paint, cute sticker art, thick black outline, red chrome, flat design, white background, no logos' },
      { id: 'veh-8', name: 'Dragster',     emoji: '🔥', prompt: 'dragster race car burnout smoke tires starting line, cute sticker art, thick black outline, yellow black, flat illustration, white background, no logos' },
    ],
  },
  {
    id: 'prank-squad', name: 'Prank Squad', emoji: '😈',
    tagline: 'Harmless pranks for phones, screens & group chats',
    color: '#ef4444', glow: 'rgba(239,68,68,0.4)',
    stickers: [
      { id: 'prk-1',     name: 'Cracked Screen',  emoji: '📱', prompt: 'smartphone with a dramatic spider-web crack radiating from a single impact point, glass shards and fracture lines spreading across the screen, realistic-style cartoon illustration, thick black outline, dark cracked glass with silver frame, white background, no text' },
      { id: 'prk-2',     name: 'Blue Screen',     emoji: '💻', prompt: 'laptop computer showing a vivid blue crash screen with white pixelated error text layout, small sad face icon, cartoon illustration with glitch artifact lines on screen, thick black outline, bright cobalt blue screen, white background' },
      { id: 'prk-3',     name: 'Low Battery',     emoji: '🪫', prompt: 'phone battery bar at critical 1% with glowing red warning aura around it, tiny sweat drop beside the battery, cartoon illustration of battery icon with panic energy lines, thick black outline, bright red and white, white background' },
      { id: 'prk-4',     name: 'Buffering',       emoji: '⏳', prompt: 'spinning loading circle stuck mid-rotation with steam coming off it and an exasperated expression, motion blur on spinning ring, cartoon illustration, thick black outline, gray blue spinner with red frustration steam lines, white background' },
      { id: 'prk-5',     name: 'Fake Virus',      emoji: '🦠', prompt: 'cartoon green spiky virus wearing a bandit mask riding atop a computer screen with a mischievous grin, multiple exclamation marks floating around it, bold cartoon illustration, thick black outline, bright green virus with red alert accents, white background' },
      { id: 'prk-6',     name: 'Storage Full',    emoji: '📦', prompt: 'cardboard box crammed so full that photos documents and app icons are tumbling and spilling out over the sides, overwhelmed expression on the box face, bold cartoon illustration, thick black outline, brown box with colorful digital items, white background' },
      { id: 'prk-7',     name: 'Boss Alert',      emoji: '🚨', prompt: 'police-style red and blue rotating emergency siren with three concentric alarm rings radiating outward, urgent dramatic lighting, bold cartoon illustration, thick black outline, vivid red and blue with white flash glow, white background, no text' },
      { id: 'prk-8',     name: 'Sticky Note',     emoji: '📝', prompt: 'slightly crumpled bright yellow sticky note with a folded corner shadow, three horizontal blue handwriting lines on it, partially peeled bottom corner, bold cartoon illustration, thick black outline, saturated yellow with blue lines and brown shadow, white background' },
      { id: 'prk-9',     name: 'Ghost Caller',    emoji: '👻', prompt: 'mischievous cartoon ghost with glowing green eyes holding up a ringing vibrating phone, smug grin, phone vibration lines radiating outward, bold kawaii illustration, thick black outline, white ghost body with green glow accents and gray phone, white background' },
      { id: 'prk-10',    name: 'Update Loop',     emoji: '🔄', prompt: 'laptop screen showing a spinning update progress circle frozen at 0% with a tiny shrug emoji face, three diagonal motion lines suggesting spinning eternity, pixel-art influenced cartoon illustration, thick black outline, muted gray screen with blue progress circle, white background' },
      { id: 'prk-paint', name: 'Paint Bomb',      emoji: '🎨', prompt: 'round paint bomb with lit fuse exploding outward in a massive starburst of rainbow paint splatter droplets and arcing paint streams, each color band distinct — vivid red crimson green emerald blue cobalt yellow gold and hot pink, maximum chaos energy, bold cartoon illustration, thick black outline, white background' },
      { id: 'prk-pw',    name: 'Gimme Passwords', emoji: '🔐', prompt: 'cartoon sneaky hooded hacker character with big goofy grin holding up a bold sign that reads GIVE ME ALL YOUR PASSWORDS in chunky block letters, glowing green Matrix-style text raining behind them, bold cartoon sticker illustration, thick black outline, dark hoodie with green neon glow accents, white background' },
      { id: 'prk-snake',  name: 'Snake Pit',      emoji: '🐍', prompt: 'massive coiled green python snake with yellow eyes lunging forward with open fanged mouth directly at the viewer, dramatic impact motion lines, bold cartoon illustration, thick black outline, vivid green scales with yellow belly, red open mouth, white background' },
      { id: 'prk-spider', name: 'Spider Release', emoji: '🕷️', prompt: 'massive hairy tarantula spider seen from directly below looking up, eight hairy legs spread wide filling the frame, eight beady red eyes glinting, dramatic upward angle, bold cartoon illustration, thick black outline, dark brown and black fuzzy body, white background' },
    ],
  },
];

// ── Sports packs ($0.99 one-time) ────────────────────────────────────────────
const SPORTS_PACKS = [
  {
    id: 'football', name: 'Football Pack', emoji: '🏈',
    price: 0.99, badge: 'NFL READY',
    tagline: 'Fire gridiron stickers — touchdowns, helmets, pure energy',
    color: '#ef4444', glow: 'rgba(239,68,68,0.4)',
    stickers: [
      { id: 'fb-1',  name: 'Touchdown!',   emoji: '🏈', prompt: 'football player scoring touchdown arms raised explosion fire effects, cartoon sticker art, thick black outline, flat design, white background' },
      { id: 'fb-2',  name: 'Gold Helmet',  emoji: '⛑️', prompt: 'shiny gold football helmet with visor reflection, cartoon sticker art, thick black outline, flat illustration, white background' },
      { id: 'fb-3',  name: 'Spiral Pass',  emoji: '🏈', prompt: 'football spiraling through air with motion lines, cartoon sticker art, thick black outline, brown gold, flat design, white background' },
      { id: 'fb-4',  name: 'End Zone',     emoji: '🎯', prompt: 'colorful end zone football field with stars, cartoon sticker art, thick black outline, flat illustration, white background' },
      { id: 'fb-5',  name: 'Blitz!',       emoji: '⚡', prompt: 'football player blitz rush with speed lines action pose, cartoon sticker art, thick black outline, flat design, white background' },
      { id: 'fb-6',  name: 'Goalposts',    emoji: '🥅', prompt: 'football goalposts with ball flying through stars crowd energy, cartoon sticker art, thick black outline, flat illustration, white background' },
      { id: 'fb-7',  name: 'First Down',   emoji: '📏', prompt: 'yellow first down marker stick with fireworks celebration, cartoon sticker art, thick black outline, flat design, white background' },
      { id: 'fb-8',  name: 'Sack!',        emoji: '💥', prompt: 'quarterback getting sacked with impact explosion pow effect, cartoon sticker art, thick black outline, flat design, white background' },
      { id: 'fb-9',  name: 'Crowd Wild',   emoji: '📣', prompt: 'cheering stadium crowd with foam fingers and flags, cartoon sticker art, thick black outline, colorful, flat illustration, white background' },
      { id: 'fb-10', name: 'Championship', emoji: '🏆', prompt: 'lombardi trophy football championship cup gleaming, cartoon sticker art, thick black outline, gold silver, flat design, white background' },
      { id: 'fb-11', name: 'Red Zone',     emoji: '🔴', prompt: 'red zone football field goal line dramatic lighting, cartoon sticker art, thick black outline, flat design, white background' },
      { id: 'fb-12', name: 'MVP',          emoji: '⭐', prompt: 'MVP text with star burst and football, cartoon sticker art, thick black outline, gold, flat design, white background' },
    ],
  },
  {
    id: 'basketball', name: 'Basketball Pack', emoji: '🏀',
    price: 0.99, badge: 'NBA READY',
    tagline: 'Slam dunk stickers — hoops, dunks, pure court heat',
    color: '#f97316', glow: 'rgba(249,115,22,0.4)',
    stickers: [
      { id: 'bb-1',  name: 'Slam Dunk',     emoji: '🏀', prompt: 'basketball player slam dunking with fire energy, cartoon sticker art, thick black outline, flat design, white background' },
      { id: 'bb-2',  name: 'Three Pointer', emoji: '3️⃣', prompt: '3-pointer basketball shot arc with star trail, cartoon sticker art, thick black outline, orange, flat design, white background' },
      { id: 'bb-3',  name: 'On Fire',       emoji: '🔥', prompt: 'basketball on fire with flames trail, cartoon sticker art, thick black outline, orange red, flat illustration, white background' },
      { id: 'bb-4',  name: 'Nothing But Net',emoji: '🕸️', prompt: 'basketball swishing through net perfectly, cartoon sticker art, thick black outline, flat design, white background' },
      { id: 'bb-5',  name: 'Crossover',     emoji: '⚡', prompt: 'basketball player crossover dribble with speed effect, cartoon sticker art, thick black outline, flat illustration, white background' },
      { id: 'bb-6',  name: 'Championship',  emoji: '🏆', prompt: 'NBA style championship trophy gleaming, cartoon sticker art, thick black outline, gold, flat design, white background' },
      { id: 'bb-7',  name: 'Air',           emoji: '👟', prompt: 'iconic basketball sneaker floating in air, cartoon sticker art, thick black outline, colorful, flat design, white background' },
      { id: 'bb-8',  name: 'Buzzer',        emoji: '⏰', prompt: 'buzzer shot clock at zero with explosion game winning moment, cartoon sticker art, thick black outline, flat illustration, white background' },
      { id: 'bb-9',  name: 'MVP Crown',     emoji: '👑', prompt: 'MVP crown with basketball and star burst, cartoon sticker art, thick black outline, gold purple, flat design, white background' },
      { id: 'bb-10', name: 'Court Heat',    emoji: '🌡️', prompt: 'thermometer maxed out hot with basketball court is heating up, cartoon sticker art, thick black outline, red orange, flat design, white background' },
      { id: 'bb-11', name: 'Assist',        emoji: '🤜', prompt: 'basketball assist hand pass perfect angle, cartoon sticker art, thick black outline, flat design, white background' },
      { id: 'bb-12', name: 'Full Court',    emoji: '🏟️', prompt: 'basketball court full view from above with center circle, cartoon sticker art, thick black outline, flat illustration, white background' },
    ],
  },
  {
    id: 'baseball', name: 'Baseball Pack', emoji: '⚾',
    price: 0.99, badge: 'MLB READY',
    tagline: "Home run stickers — America's pastime in sticker form",
    color: '#3b82f6', glow: 'rgba(59,130,246,0.4)',
    stickers: [
      { id: 'bas-1',  name: 'Home Run!',   emoji: '⚾', prompt: 'baseball flying over fence home run with fireworks, cartoon sticker art, thick black outline, flat design, white background' },
      { id: 'bas-2',  name: 'Strike Out',  emoji: '💥', prompt: 'baseball bat swinging and missing with whoosh effect, cartoon sticker art, thick black outline, flat illustration, white background' },
      { id: 'bas-3',  name: 'Pitcher Up',  emoji: '🤾', prompt: 'baseball pitcher in wind up pose with motion lines, cartoon sticker art, thick black outline, flat design, white background' },
      { id: 'bas-4',  name: 'Grand Slam',  emoji: '🌟', prompt: 'grand slam celebration four bases runners scoring with fireworks, cartoon sticker art, thick black outline, flat illustration, white background' },
      { id: 'bas-5',  name: 'Curveball',   emoji: '🌀', prompt: 'baseball with spin curve trail spiral effect, cartoon sticker art, thick black outline, flat design, white background' },
      { id: 'bas-6',  name: 'World Series',emoji: '🏆', prompt: 'world series trophy gleaming gold baseball on top, cartoon sticker art, thick black outline, flat design, white background' },
      { id: 'bas-7',  name: 'Gear Up',     emoji: '🎒', prompt: 'baseball cap and glove and bat crossed classic equipment, cartoon sticker art, thick black outline, flat illustration, white background' },
      { id: 'bas-8',  name: 'The Diamond', emoji: '💎', prompt: 'baseball diamond field from above with bases glowing, cartoon sticker art, thick black outline, green, flat design, white background' },
      { id: 'bas-9',  name: 'Walk Off',    emoji: '🚶', prompt: 'walk off home run player rounding bases celebrating, cartoon sticker art, thick black outline, flat illustration, white background' },
      { id: 'bas-10', name: 'Hot Dog!',    emoji: '🌭', prompt: 'baseball stadium hot dog with mustard flying ballpark classic, cartoon sticker art, thick black outline, flat design, white background' },
      { id: 'bas-11', name: 'Steal!',      emoji: '💨', prompt: 'base runner sliding stealing second base dirt flying, cartoon sticker art, thick black outline, flat illustration, white background' },
      { id: 'bas-12', name: 'Perfect',     emoji: '✅', prompt: 'perfect game scoreboard zeros with celebration trophy, cartoon sticker art, thick black outline, flat design, white background' },
    ],
  },
  {
    id: 'hockey', name: 'Hockey Pack', emoji: '🏒',
    price: 0.99, badge: 'NHL READY',
    tagline: 'Ice cold stickers — goals, saves, pure puck action',
    color: '#0ea5e9', glow: 'rgba(14,165,233,0.4)',
    stickers: [
      { id: 'hk-1',  name: 'GOAL!',        emoji: '🏒', prompt: 'hockey puck going into net with explosion GOAL, cartoon sticker art, thick black outline, flat design, white background' },
      { id: 'hk-2',  name: 'Slapshot',     emoji: '💥', prompt: 'hockey player slapshot with ice spray, cartoon sticker art, thick black outline, flat illustration, white background' },
      { id: 'hk-3',  name: 'Ice Cold',     emoji: '🧊', prompt: 'hockey puck on ice with frost effects, cartoon sticker art, thick black outline, blue white, flat design, white background' },
      { id: 'hk-4',  name: 'The Cup',      emoji: '🏆', prompt: 'stanley cup hockey trophy gleaming, cartoon sticker art, thick black outline, silver gold, flat design, white background' },
      { id: 'hk-5',  name: 'Big Save',     emoji: '🥅', prompt: 'goalie making epic diving save, cartoon sticker art, thick black outline, flat illustration, white background' },
      { id: 'hk-6',  name: 'Gloves Off',   emoji: '🥊', prompt: 'hockey gloves dropped on ice fight time, cartoon sticker art, thick black outline, flat design, white background' },
      { id: 'hk-7',  name: 'Power Play',   emoji: '⚡', prompt: 'power play lightning bolt with hockey stick, cartoon sticker art, thick black outline, yellow, flat illustration, white background' },
      { id: 'hk-8',  name: 'Hat Trick',    emoji: '🎩', prompt: 'three hats thrown on ice hat trick celebration, cartoon sticker art, thick black outline, flat design, white background' },
      { id: 'hk-9',  name: 'Breakaway',    emoji: '🏃', prompt: 'hockey player on breakaway skating fast alone speed lines, cartoon sticker art, thick black outline, flat illustration, white background' },
      { id: 'hk-10', name: 'Penalty Box',  emoji: '📦', prompt: 'hockey player in penalty box looking sad, cartoon sticker art, thick black outline, flat design, white background' },
      { id: 'hk-11', name: 'Zamboni',      emoji: '🚗', prompt: 'zamboni ice resurfacing machine cute cartoon, cartoon sticker art, thick black outline, flat illustration, white background' },
      { id: 'hk-12', name: 'Overtime',     emoji: '⏰', prompt: 'overtime period extra time hockey dramatic clock, cartoon sticker art, thick black outline, flat design, white background' },
    ],
  },
  {
    id: 'soccer', name: 'Soccer Pack', emoji: '⚽',
    price: 0.99, badge: 'MLS READY',
    tagline: 'World-class stickers — goals, headers, global fever',
    color: '#22c55e', glow: 'rgba(34,197,94,0.4)',
    stickers: [
      { id: 'soc-1',  name: 'Golazo!',      emoji: '⚽', prompt: 'soccer ball hitting top corner net GOLAZO explosion, cartoon sticker art, thick black outline, flat design, white background' },
      { id: 'soc-2',  name: 'Header',       emoji: '👤', prompt: 'soccer player heading ball with impact sweat, cartoon sticker art, thick black outline, flat illustration, white background' },
      { id: 'soc-3',  name: 'Free Kick',    emoji: '🎯', prompt: 'soccer ball curving around wall free kick banana curve, cartoon sticker art, thick black outline, flat design, white background' },
      { id: 'soc-4',  name: 'World Cup',    emoji: '🌍', prompt: 'world cup trophy gleaming gold soccer ball on top, cartoon sticker art, thick black outline, gold, flat design, white background' },
      { id: 'soc-5',  name: 'Penalty',      emoji: '🥅', prompt: 'soccer penalty kick goalkeeper diving to save, cartoon sticker art, thick black outline, flat illustration, white background' },
      { id: 'soc-6',  name: 'Bicycle Kick', emoji: '🚲', prompt: 'soccer player bicycle kick overhead scissors kick, cartoon sticker art, thick black outline, flat illustration, white background' },
      { id: 'soc-7',  name: 'Red Card',     emoji: '🟥', prompt: 'referee showing red card dramatic, cartoon sticker art, thick black outline, red, flat design, white background' },
      { id: 'soc-8',  name: 'Offside!',     emoji: '🚩', prompt: 'linesman raising offside flag call, cartoon sticker art, thick black outline, flat illustration, white background' },
      { id: 'soc-9',  name: 'Nutmeg',       emoji: '🌰', prompt: 'soccer ball going through legs nutmeg skill, cartoon sticker art, thick black outline, flat design, white background' },
      { id: 'soc-10', name: 'Kit Up',       emoji: '👕', prompt: 'soccer jersey and shorts full kit colorful, cartoon sticker art, thick black outline, flat design, white background' },
      { id: 'soc-11', name: 'Cleats',       emoji: '👟', prompt: 'soccer cleats with mud and grass athletic, cartoon sticker art, thick black outline, flat illustration, white background' },
      { id: 'soc-12', name: 'Vamos!',       emoji: '🎉', prompt: 'vamos celebration soccer fans with scarves and confetti, cartoon sticker art, thick black outline, colorful, flat design, white background' },
    ],
  },
  {
    id: 'college', name: 'College Pack', emoji: '🎓',
    price: 0.99, badge: 'NCAA READY',
    tagline: 'Game day energy and campus pride — all the spirit',
    color: '#a855f7', glow: 'rgba(168,85,247,0.4)',
    stickers: [
      { id: 'col-1',  name: 'Game Day',    emoji: '🏟️', prompt: 'packed college stadium game day energy and crowd noise, cartoon sticker art, thick black outline, flat design, white background' },
      { id: 'col-2',  name: 'Tailgate',    emoji: '🍖', prompt: 'college tailgate party grill and flags, cartoon sticker art, thick black outline, flat illustration, white background' },
      { id: 'col-3',  name: 'Letterman',   emoji: '🅰️', prompt: 'varsity letterman jacket letter A with stars, cartoon sticker art, thick black outline, maroon gold, flat design, white background' },
      { id: 'col-4',  name: 'Cheer!',      emoji: '📣', prompt: 'cheerleader with pompoms jumping school spirit, cartoon sticker art, thick black outline, flat illustration, white background' },
      { id: 'col-5',  name: 'March On',    emoji: '🎺', prompt: 'marching band trumpet player in uniform, cartoon sticker art, thick black outline, flat design, white background' },
      { id: 'col-6',  name: 'Heisman',     emoji: '🏆', prompt: 'heisman trophy pose stiff arm running, cartoon sticker art, thick black outline, bronze gold, flat design, white background' },
      { id: 'col-7',  name: 'Bowl Game',   emoji: '🎳', prompt: 'bowl game trophy with confetti celebration, cartoon sticker art, thick black outline, flat illustration, white background' },
      { id: 'col-8',  name: 'Rivalry',     emoji: '⚔️', prompt: 'two college team mascots facing off rivals, cartoon sticker art, thick black outline, flat design, white background' },
      { id: 'col-9',  name: 'Dorm Life',   emoji: '🛏️', prompt: 'messy college dorm room with textbooks and pizza cute cartoon, thick black outline, flat design, white background' },
      { id: 'col-10', name: 'Finals',      emoji: '📚', prompt: 'college student stressed with pile of books coffee energy drinks, cute cartoon, thick black outline, flat illustration, white background' },
      { id: 'col-11', name: 'Graduation',  emoji: '🎓', prompt: 'graduation cap with diploma and confetti celebration, cartoon sticker art, thick black outline, flat illustration, white background' },
      { id: 'col-12', name: 'Alma Mater',  emoji: '🏛️', prompt: 'classic university building with campus pride, cartoon sticker art, thick black outline, flat design, white background' },
    ],
  },
  {
    id: 'no-filter', name: 'No Filter 🔞', emoji: '🖕',
    price: 0.99, badge: '🔞 ADULTS ONLY',
    tagline: 'Say exactly what you mean — no censors, no apologies',
    color: '#dc2626', glow: 'rgba(220,38,38,0.4)',
    stickers: [
      { id: 'nf-1',  name: 'Middle Finger',   emoji: '🖕', prompt: 'expressive cartoon hand with one bold middle finger extended high, confident bad-attitude pose, energy lines radiating outward, bold cartoon illustration, very thick black outline, warm skin tone hand on white background' },
      { id: 'nf-2',  name: 'Fuck Off',        emoji: '😤', prompt: 'extremely furious cartoon face with bright red cheeks, six thick steam jets blasting from nostrils, crossed angry eyebrows knitted together, clenched cartoon teeth, bold expressive cartoon illustration, thick black outline, red face with orange steam, white background' },
      { id: 'nf-3',  name: 'You Suck',        emoji: '👎', prompt: 'chunky cartoon thumbs-down hand with attitude, wrist slightly twisted for maximum disdain, tiny downward energy arrows around the thumb, bold cartoon illustration, thick black outline, warm skin tone with bold red-toned shadows, white background' },
      { id: 'nf-4',  name: 'Kiss My Ass',     emoji: '🍑', prompt: 'cartoon peach shaped like a cheeky butt with a confident smirking face, one eye winked, butt wiggle motion lines to the side, bold funny cartoon illustration, thick black outline, vibrant peachy orange-pink with green leaf stem, white background' },
      { id: 'nf-5',  name: 'Go To Hell',      emoji: '🔥', prompt: 'menacing cartoon demon devil head with curled horns, sharp fangs, flaming fire halo and blazing hellfire backdrop, pure unbothered evil grin, bold cartoon illustration, thick black outline, deep red and orange inferno tones, white background' },
      { id: 'nf-6',  name: 'Not My Problem',  emoji: '🤷', prompt: 'cartoon character with both shoulders fully shrugged up to ears, palms turned outward, completely unbothered dead-eye expression, bold expressive cartoon illustration, thick black outline, casual streetwear aesthetic, warm tones, white background' },
      { id: 'nf-7',  name: 'Shut Up',         emoji: '🤐', prompt: 'cartoon face with a prominent zipper actually zipped across the mouth sealing it shut, eyebrows raised in a forced awkward smile, bold cartoon illustration, thick black outline, yellow-beige face with silver zipper, white background' },
      { id: 'nf-8',  name: 'Bite Me',         emoji: '😬', prompt: 'cartoon mouth wide open showing a full row of sharp pointed chomping teeth, slight snarl pulling back the lips, drool drop at corner, bold cartoon illustration, thick black outline, pink gums and white teeth with bright red tongue, white background' },
      { id: 'nf-9',  name: 'Eye Roll',        emoji: '🙄', prompt: 'cartoon face caught mid eye-roll with pupils showing only whites and rolled-back irises, exaggerated sassy head-tilt, limp wrist energy, bold expressive cartoon illustration, thick black outline, trendy aesthetic with warm skin tone, white background' },
      { id: 'nf-10', name: 'Piss Off',        emoji: '😠', prompt: 'absolute maximum-rage cartoon face — beet red skin, smoke literally steaming off the head, veins bulging on forehead, eyebrows fused in fury, teeth bared, bold cartoon illustration, thick black outline, vivid scarlet red with orange and yellow steam, white background' },
      { id: 'nf-11', name: 'Whatever',        emoji: '✌️', prompt: 'cartoon hand forming a W shape with fingers spread and attitude dripping, slight dismissive wrist flick implied by the pose, energy lines suggesting the gesture being thrown outward, bold cartoon illustration, thick black outline, warm skin tone, white background' },
      { id: 'nf-12', name: 'Eat Shit',        emoji: '💩', prompt: 'cartoon poop character with evil horns sprouting from its head, sharp pointed fangs in a wicked grin, little devil tail curling behind it, standing with menacing hands-on-hips posture, bold cartoon illustration, thick black outline, rich chocolate brown with red devil accents, white background' },
    ],
  },
];

function stickerUrl(s) {
  const seed = s.id.split('').reduce((a, c) => a + c.charCodeAt(0), 42);
  return `https://image.pollinations.ai/prompt/${encodeURIComponent(s.prompt)}?width=512&height=512&nologo=true&enhance=true&seed=${seed}`;
}

// ── API: Get free packs ───────────────────────────────────────────────────────
app.get('/api/packs', (_req, res) => {
  const packs = STICKER_PACKS.map(pack => ({
    ...pack,
    stickers: pack.stickers.map(s => ({ ...s, image_url: stickerUrl(s) })),
  }));
  res.json({ packs });
});

// ── API: Get sports packs ─────────────────────────────────────────────────────
app.get('/api/sports-packs', (_req, res) => {
  const packs = SPORTS_PACKS.map(pack => ({
    ...pack,
    stickers: pack.stickers.map(s => ({ ...s, image_url: stickerUrl(s) })),
  }));
  res.json({ packs });
});

// ── API: Create Square checkout ───────────────────────────────────────────────
app.post('/api/checkout', async (req, res) => {
  if (!squareClient) {
    return res.status(503).json({ error: 'Payments launching soon — everything is free during beta!' });
  }
  const { pack_id } = req.body;

  // Digital business card monthly subscription
  if (pack_id === 'biz_monthly') {
    try {
      const { result } = await squareClient.checkoutApi.createPaymentLink({
        idempotencyKey: `biz_monthly-${Date.now()}`,
        order: {
          locationId: process.env.SQUARE_LOCATION_ID,
          lineItems: [{
            name: 'StickerDrop — Digital Business Card (Monthly)',
            quantity: '1',
            note: 'Unlimited digital business cards for 30 days',
            basePriceMoney: { amount: BigInt(99), currency: 'USD' },
          }],
          referenceId: 'biz_monthly',
        },
        checkoutOptions: {
          redirectUrl: `${SITE_URL}/success?pack=biz_monthly`,
          merchantSupportEmail: process.env.SUPPORT_EMAIL || '',
        },
      });
      return res.json({ url: result.paymentLink.url });
    } catch (err) {
      console.error('Checkout error:', err);
      return res.status(500).json({ error: 'Could not create checkout — please try again.' });
    }
  }

  const pack = SPORTS_PACKS.find(p => p.id === pack_id);
  if (!pack) return res.status(404).json({ error: 'Pack not found' });

  try {
    const { result } = await squareClient.checkoutApi.createPaymentLink({
      idempotencyKey: `${pack_id}-${Date.now()}`,
      order: {
        locationId: process.env.SQUARE_LOCATION_ID,
        lineItems: [{
          name: `StickerDrop — ${pack.name}`,
          quantity: '1',
          note: pack.tagline,
          basePriceMoney: { amount: BigInt(Math.round(pack.price * 100)), currency: 'USD' },
        }],
        referenceId: pack_id,
      },
      checkoutOptions: {
        redirectUrl: `${SITE_URL}/success?pack=${pack_id}`,
        merchantSupportEmail: process.env.SUPPORT_EMAIL || '',
      },
    });
    res.json({ url: result.paymentLink.url });
  } catch (err) {
    console.error('Checkout error:', err);
    res.status(500).json({ error: 'Could not create checkout — please try again.' });
  }
});

// ── API: Verify purchase ──────────────────────────────────────────────────────
app.get('/api/verify-purchase', async (req, res) => {
  if (!squareClient) return res.status(503).json({ error: 'Payments not configured' });
  const { order_id } = req.query;
  if (!order_id) return res.status(400).json({ error: 'Missing order_id' });

  if (purchases.has(order_id)) return res.json(purchases.get(order_id));

  try {
    const { result } = await squareClient.ordersApi.retrieveOrder(order_id);
    const order = result.order;
    if (order?.state === 'COMPLETED') {
      const pack_id = order.referenceId || '';
      if (pack_id === 'biz_monthly') {
        const result2 = {
          paid: true, pack_id: 'biz_monthly',
          pack_name: 'Digital Business Card — Monthly',
          paid_at: new Date().toISOString(),
          expires_at: Date.now() + 30 * 24 * 60 * 60 * 1000,
        };
        purchases.set(order_id, result2);
        return res.json(result2);
      }
      const pack    = SPORTS_PACKS.find(p => p.id === pack_id);
      const result2 = {
        paid: true, pack_id,
        pack_name: pack?.name || pack_id,
        paid_at: new Date().toISOString(),
        stickers: (pack?.stickers || []).map(s => ({ ...s, image_url: stickerUrl(s) })),
      };
      purchases.set(order_id, result2);
      return res.json(result2);
    }
    res.json({ paid: false });
  } catch (err) {
    console.error('Verify error:', err);
    res.status(500).json({ error: 'Could not verify purchase' });
  }
});

// ── AI custom sticker generation ──────────────────────────────────────────────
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
    realistic: 'photorealistic sticker, ultra detailed, professional product photo quality, die-cut white border, isolated on pure white background',
    logo:      'clean minimalist logo sticker, bold simple shapes, flat design',
  };
  const styleTag = styleHints[style] || styleHints.cartoon;
  let finalPrompt = `${description}, ${styleTag}, white background, no text, no watermark`;
  let name = description.slice(0, 25);
  let emoji = '✨';

  // Enhance prompt with Claude if available
  if (ANTHROPIC_KEY) {
    try {
      const aiRes = await fetch('https://api.anthropic.com/v1/messages', {
        method: 'POST',
        headers: { 'x-api-key': ANTHROPIC_KEY, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' },
        body: JSON.stringify({
          model: CLAUDE_MODEL, max_tokens: 200,
          messages: [{ role: 'user', content: `You write image prompts for AI sticker art. User wants: "${description}" in style: ${style}. Write a vivid, detailed sticker prompt. Always include: ${styleTag}, white background, no text, no watermark. Return ONLY valid JSON: {"prompt":"...","name":"short 1-3 word name","emoji":"single emoji"}` }],
        }),
      });
      const aiData = await aiRes.json();
      const parsed = JSON.parse(aiData.content[0].text.replace(/```json\n?|```/g, '').trim());
      finalPrompt = `${parsed.prompt}, ${styleTag}, white background, no text, no watermark`;
      name  = parsed.name  || name;
      emoji = parsed.emoji || emoji;
    } catch { /* use defaults */ }
  }

  // Use DALL-E 3 for high quality (especially realistic style)
  if (OPENAI_KEY && (style === 'realistic' || style === 'logo')) {
    try {
      const dalle = await fetch('https://api.openai.com/v1/images/generations', {
        method: 'POST',
        headers: { Authorization: `Bearer ${OPENAI_KEY}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: 'dall-e-3',
          prompt: finalPrompt,
          n: 1,
          size: '1024x1024',
          quality: 'standard',
          style: style === 'realistic' ? 'natural' : 'vivid',
        }),
      });
      const dalleData = await dalle.json();
      if (dalleData.data?.[0]?.url) {
        return res.json({ sticker: { image_url: dalleData.data[0].url, name, emoji, prompt: finalPrompt, engine: 'dalle3' } });
      }
    } catch { /* fall through to Pollinations */ }
  }

  // Default: Pollinations (free)
  const seed = Date.now() % 99999;
  const image_url = `https://image.pollinations.ai/prompt/${encodeURIComponent(finalPrompt)}?width=512&height=512&nologo=true&enhance=true&seed=${seed}`;
  res.json({ sticker: { image_url, name, emoji, prompt: finalPrompt, engine: 'pollinations' } });
});

// ── Memory sticker — photo → AI vision → sticker art ─────────────────────────
app.post('/api/memory-sticker', async (req, res) => {
  const ip = req.headers['x-forwarded-for']?.split(',')[0]?.trim() || req.socket.remoteAddress || 'unknown';
  if (!checkRateLimit(ip)) {
    return res.status(429).json({ error: 'Free limit reached (5/day). Subscribe for unlimited.' });
  }

  const { image_base64, mime_type = 'image/jpeg', style = 'cartoon', caption = '' } = req.body;
  if (!image_base64) return res.status(400).json({ error: 'image_base64 required' });

  const styleHints = {
    cartoon:    'cute cartoon sticker art, thick black outline, bold colors, flat design, fun and expressive',
    kawaii:     'kawaii chibi cute style, big eyes, pastel colors, thick black outline, adorable',
    watercolor: 'soft watercolor painting sticker, dreamy colors, gentle washes, artistic and warm',
    anime:      'anime manga art style, expressive big eyes, clean bold lines, vibrant colors',
    sketch:     'charming hand-drawn pencil sketch sticker, imperfect lines, black and white with color pops',
    realistic:  'photorealistic sticker art, ultra detailed, vibrant, professional quality, die-cut white border',
  };
  const styleTag = styleHints[style] || styleHints.cartoon;
  let stickerPrompt = `${caption || 'friends making memories'}, ${styleTag}, white background, no text, no watermark`;
  let name = caption.slice(0, 20) || 'Memory';
  let emoji = '📸';

  // Step 1: Claude Vision reads the photo and writes a sticker prompt
  if (ANTHROPIC_KEY) {
    try {
      const visionRes = await fetch('https://api.anthropic.com/v1/messages', {
        method: 'POST',
        headers: { 'x-api-key': ANTHROPIC_KEY, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' },
        body: JSON.stringify({
          model: CLAUDE_MODEL, max_tokens: 300,
          messages: [{
            role: 'user',
            content: [
              { type: 'image', source: { type: 'base64', media_type: mime_type, data: image_base64 } },
              { type: 'text', text: `Turn this photo into a sticker art prompt.${caption ? ` Caption: "${caption}".` : ''} Describe the people (clothing colors, hair, expressions, poses), the setting, and fun memorable details. Style: ${styleTag}. Make it joyful. Return ONLY valid JSON: {"prompt":"...","name":"2-3 word sticker name","emoji":"single emoji"}` },
            ],
          }],
        }),
      });
      const vData = await visionRes.json();
      const parsed = JSON.parse(vData.content[0].text.replace(/```json\n?|```/g, '').trim());
      stickerPrompt = `${parsed.prompt}, ${styleTag}, white background, no text, no watermark`;
      name  = parsed.name  || name;
      emoji = parsed.emoji || emoji;
    } catch { /* use caption fallback */ }
  }

  // Step 2: Generate with DALL-E 3 if available, else Pollinations
  if (OPENAI_KEY) {
    try {
      const dalle = await fetch('https://api.openai.com/v1/images/generations', {
        method: 'POST',
        headers: { Authorization: `Bearer ${OPENAI_KEY}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ model: 'dall-e-3', prompt: stickerPrompt, n: 1, size: '1024x1024', quality: 'standard' }),
      });
      const dData = await dalle.json();
      if (dData.data?.[0]?.url) {
        return res.json({ sticker: { image_url: dData.data[0].url, name, emoji, prompt: stickerPrompt, engine: 'dalle3' } });
      }
    } catch { /* fall through */ }
  }

  const seed = Date.now() % 99999;
  const image_url = `https://image.pollinations.ai/prompt/${encodeURIComponent(stickerPrompt)}?width=512&height=512&nologo=true&enhance=true&seed=${seed}`;
  res.json({ sticker: { image_url, name, emoji, prompt: stickerPrompt, engine: 'pollinations' } });
});

// ── Disappearing drops ────────────────────────────────────────────────────────
const drops = new Map();

function randomId(len = 10) {
  const chars = 'abcdefghijkmnpqrstuvwxyz23456789';
  return Array.from({ length: len }, () => chars[Math.floor(Math.random() * chars.length)]).join('');
}

setInterval(async () => {
  const now = Date.now();
  for (const [id, drop] of drops) {
    if (drop.expires_at && drop.expires_at < now) drops.delete(id);
  }
  if (supabase) {
    try { await supabase.from('drops').delete().lt('expires_at', now); } catch { /* ignore */ }
  }
}, 10 * 60 * 1000);

app.post('/api/drop', async (req, res) => {
  const { sticker_url, name, emoji, pack_id, ttl = '24h', self_destruct = false, card_id = null } = req.body;
  if (!sticker_url) return res.status(400).json({ error: 'sticker_url required' });
  const ttlMap = { '1h': 3600, '24h': 86400, '7d': 604800, 'poof': 1 };
  const seconds = ttlMap[ttl] || 86400;
  const id = randomId();
  const drop = {
    id, sticker_url, name: name || 'Sticker', emoji: emoji || '✨', pack_id: pack_id || null,
    card_id: card_id || null,
    expires_at: Date.now() + seconds * 1000,
    self_destruct: ttl === 'poof' || self_destruct,
    destroyed: false, view_count: 0, created_at: Date.now(), ttl,
  };
  if (supabase) {
    try { await supabase.from('drops').insert(drop); }
    catch { drops.set(id, drop); }
  } else {
    drops.set(id, drop);
  }
  res.json({ id, url: `/drop/${id}`, expires_at: drop.expires_at, ttl });
});

app.get('/api/drop/:id', async (req, res) => {
  let drop = null;
  const now = Date.now();
  if (supabase) {
    try {
      const { data } = await supabase.from('drops').select('*').eq('id', req.params.id).single();
      drop = data;
    } catch { drop = drops.get(req.params.id) || null; }
  } else {
    drop = drops.get(req.params.id) || null;
  }
  if (!drop) return res.json({ status: 'vanished', reason: 'not_found' });
  if (drop.expires_at && drop.expires_at < now) {
    if (supabase) { try { await supabase.from('drops').delete().eq('id', req.params.id); } catch {} }
    else drops.delete(req.params.id);
    return res.json({ status: 'vanished', reason: 'expired' });
  }
  if (drop.destroyed) return res.json({ status: 'vanished', reason: 'opened' });
  const newCount = (drop.view_count || 0) + 1;
  const destroyed = drop.self_destruct && newCount >= 1;
  if (supabase) {
    try { await supabase.from('drops').update({ view_count: newCount, destroyed }).eq('id', req.params.id); } catch {}
  } else {
    drop.view_count = newCount;
    drop.destroyed = destroyed;
    drops.set(req.params.id, drop);
  }
  res.json({ status: 'alive', sticker_url: drop.sticker_url, name: drop.name, emoji: drop.emoji, pack_id: drop.pack_id, card_id: drop.card_id || null, expires_at: drop.expires_at, ttl: drop.ttl, self_destruct: drop.self_destruct, destroyed, view_count: newCount });
});

// ── Image proxy (for canvas download — avoids CORS on Pollinations) ───────────
app.get('/api/img', async (req, res) => {
  const { url } = req.query;
  if (!url) return res.status(400).send('Missing url');
  try {
    const parsed = new URL(url);
    if (!parsed.hostname.endsWith('pollinations.ai')) return res.status(403).send('Disallowed host');
    const r = await fetch(url);
    if (!r.ok) return res.status(502).send('Image fetch failed');
    res.set('Content-Type', r.headers.get('content-type') || 'image/png');
    res.set('Cache-Control', 'public, max-age=86400');
    const buf = await r.arrayBuffer();
    res.send(Buffer.from(buf));
  } catch (err) {
    res.status(502).send('Could not fetch image');
  }
});

// ── Digital business cards ────────────────────────────────────────────────────
const bizCards = new Map();
const cardViewLog = new Map(); // cardId → [{ts,ip,device,ref}]

app.post('/api/biz-card', async (req, res) => {
  const { name, title, company, bio, email, phone, website, color, sticker_url, payment, social } = req.body;
  if (!name?.trim()) return res.status(400).json({ error: 'name required' });
  const id = randomId(12);
  const card = {
    id, name, title: title || null, company: company || null, bio: bio || null,
    email: email || null, phone: phone || null, website: website || null,
    color: color || '#7c3aed',
    sticker_url: sticker_url || null,
    payment: payment || {},
    social: social || {},
    created_at: Date.now(),
  };
  if (supabase) {
    try { await supabase.from('biz_cards').insert(card); }
    catch { bizCards.set(id, card); }
  } else {
    bizCards.set(id, card);
  }
  res.json({ id, url: `/card/${id}` });
});

app.get('/api/biz-card/:id', async (req, res) => {
  let card = null;
  if (supabase) {
    try {
      const { data } = await supabase.from('biz_cards').select('*').eq('id', req.params.id).single();
      card = data;
    } catch { card = bizCards.get(req.params.id) || null; }
  } else {
    card = bizCards.get(req.params.id) || null;
  }
  if (!card) return res.status(404).json({ error: 'Card not found' });
  res.json(card);
});

// ── Card view analytics ───────────────────────────────────────────────────────
app.post('/api/biz-card/:id/view', async (req, res) => {
  const { id } = req.params;
  const ip     = (req.headers['x-forwarded-for']?.split(',')[0]?.trim() || req.socket.remoteAddress || '').slice(0, 45);
  const ua     = (req.headers['user-agent'] || '').slice(0, 300);
  const ref    = (req.body?.referrer || req.headers.referer || '').slice(0, 500);
  const device = /Mobile|Android|iPhone|iPad/i.test(ua) ? 'mobile' : 'desktop';
  const view   = { card_id: id, ts: Date.now(), ip, ua, ref, device };
  if (supabase) {
    try { await supabase.from('card_views').insert(view); } catch {}
  }
  if (!cardViewLog.has(id)) cardViewLog.set(id, []);
  cardViewLog.get(id).push(view);
  res.json({ ok: true });
});

app.get('/api/biz-card/:id/stats', async (req, res) => {
  let views = [];
  if (supabase) {
    try {
      const { data } = await supabase.from('card_views').select('ts,device,ref').eq('card_id', req.params.id).order('ts', { ascending: false }).limit(500);
      views = data || [];
    } catch { views = cardViewLog.get(req.params.id) || []; }
  } else {
    views = cardViewLog.get(req.params.id) || [];
  }
  const now = Date.now();
  const byDay = {};
  for (let i = 6; i >= 0; i--) byDay[new Date(now - i * 86400000).toISOString().slice(0, 10)] = 0;
  const refCounts = {};
  for (const v of views) {
    const key = new Date(v.ts).toISOString().slice(0, 10);
    if (key in byDay) byDay[key]++;
    if (v.ref) { try { const h = new URL(v.ref).hostname.replace('www.',''); refCounts[h] = (refCounts[h]||0)+1; } catch {} }
  }
  const mobile = views.filter(v => v.device === 'mobile').length;
  res.json({
    total: views.length, mobile, desktop: views.length - mobile, byDay,
    referrers: Object.entries(refCounts).sort(([,a],[,b])=>b-a).slice(0,5).map(([host,count])=>({host,count})),
    lastViewed: views[0]?.ts || null,
  });
});

// ── DB setup helper page ──────────────────────────────────────────────────────
const SETUP_SQL = `CREATE TABLE IF NOT EXISTS biz_cards (id TEXT PRIMARY KEY, name TEXT NOT NULL, title TEXT, company TEXT, bio TEXT, email TEXT, phone TEXT, website TEXT, color TEXT DEFAULT '#7c3aed', sticker_url TEXT, payment JSONB DEFAULT '{}', social JSONB DEFAULT '{}', created_at BIGINT DEFAULT EXTRACT(EPOCH FROM NOW())::BIGINT * 1000);

CREATE TABLE IF NOT EXISTS drops (id TEXT PRIMARY KEY, sticker_url TEXT NOT NULL, name TEXT DEFAULT 'Sticker', emoji TEXT DEFAULT '✨', pack_id TEXT, ttl TEXT DEFAULT '24h', expires_at BIGINT, self_destruct BOOLEAN DEFAULT FALSE, destroyed BOOLEAN DEFAULT FALSE, view_count INTEGER DEFAULT 0, created_at BIGINT DEFAULT EXTRACT(EPOCH FROM NOW())::BIGINT * 1000);

CREATE TABLE IF NOT EXISTS card_views (id BIGSERIAL PRIMARY KEY, card_id TEXT NOT NULL, ts BIGINT NOT NULL, ip TEXT, ua TEXT, ref TEXT, device TEXT DEFAULT 'unknown');

CREATE INDEX IF NOT EXISTS card_views_card_id_idx ON card_views(card_id);

ALTER TABLE biz_cards DISABLE ROW LEVEL SECURITY;
ALTER TABLE drops DISABLE ROW LEVEL SECURITY;
ALTER TABLE card_views DISABLE ROW LEVEL SECURITY;`;

app.get('/setup', (_req, res) => {
  res.send(`<!DOCTYPE html><html><head><meta charset="utf-8"><title>StickerDrop DB Setup</title>
<style>body{font-family:sans-serif;max-width:800px;margin:40px auto;padding:20px;background:#0f0f0f;color:#fff}
h1{color:#7c3aed}pre{background:#1a1a2e;padding:20px;border-radius:8px;white-space:pre-wrap;word-break:break-all;border:1px solid #7c3aed;font-size:13px}
button{background:#7c3aed;color:#fff;border:none;padding:14px 28px;border-radius:8px;font-size:16px;cursor:pointer;margin-top:16px;width:100%}
button:hover{background:#6d28d9}#msg{margin-top:12px;color:#4ade80;font-size:14px;display:none}</style></head>
<body><h1>StickerDrop — Database Setup</h1>
<p>Copy the SQL below and paste it into your <strong>Supabase SQL Editor</strong>, then click Run.</p>
<pre id="sql">${SETUP_SQL.replace(/</g,'&lt;')}</pre>
<button onclick="copy()">📋 Copy SQL to Clipboard</button>
<p id="msg">✅ Copied! Now paste into Supabase SQL Editor and click Run.</p>
<script>function copy(){navigator.clipboard.writeText(document.getElementById('sql').innerText).then(()=>{document.getElementById('msg').style.display='block'})}
</script></body></html>`);
});

// ── Banner GIF Generator ──────────────────────────────────────────────────────
// Generates a seamless scrolling marquee GIF for social media comments
app.post('/api/banner/generate', async (req, res) => {
  try {
    const {
      message = 'Check this out!',
      bg_color    = '#1e1b4b',
      text_color  = '#ffffff',
      accent_color = '#7c3aed',
      font_size   = 32,
      emoji       = '🔥',
      speed       = 'normal',
    } = req.body;
    if (!message.trim()) return res.status(400).json({ error: 'Message required' });

    const { mkdir, rm } = await import('fs/promises');
    const { tmpdir } = await import('os');
    const { join } = await import('path');
    const { execFile } = await import('child_process');
    const { promisify } = await import('util');
    const execFileP = promisify(execFile);

    const ffmpegPaths = ['ffmpeg', '/usr/bin/ffmpeg', '/run/current-system/sw/bin/ffmpeg'].filter(Boolean);
    let ffBin = 'ffmpeg';
    for (const p of ffmpegPaths) {
      try { const { accessSync } = await import('fs'); accessSync(p); ffBin = p; break; } catch {}
    }

    let pw, chromium;
    try { pw = await import('playwright-core'); chromium = pw.chromium; }
    catch { return res.status(503).json({ error: 'Browser not available' }); }

    const CHROMIUM_PATHS = [
      process.env.CHROMIUM_PATH,
      '/usr/bin/chromium-browser', '/usr/bin/chromium',
      '/usr/bin/google-chrome', '/opt/pw-browsers/chromium',
    ].filter(Boolean);
    let executablePath;
    for (const p of CHROMIUM_PATHS) {
      try { const { accessSync } = await import('fs'); accessSync(p); executablePath = p; break; } catch {}
    }

    const fz = Math.max(20, Math.min(60, parseInt(font_size) || 32));
    const W = 600, H = 110;
    const numFrames = speed === 'fast' ? 40 : speed === 'slow' ? 80 : 60;
    const fps = 15;
    const displayText = (emoji ? emoji + ' ' : '') + message.trim();

    const html = `<!DOCTYPE html><html><head><meta charset="utf-8">
<style>
*{margin:0;padding:0;box-sizing:border-box}
body{width:${W}px;height:${H}px;overflow:hidden;background:${bg_color.replace(/[^#a-fA-F0-9]/g,'')}}
.track{display:inline-flex;align-items:center;height:${H}px;white-space:nowrap;will-change:transform}
.word{font-family:-apple-system,system-ui,sans-serif;font-size:${fz}px;font-weight:800;
  color:${text_color.replace(/[^#a-fA-F0-9]/g,'')};letter-spacing:-0.5px;padding:0 48px}
.dot{width:8px;height:8px;border-radius:50%;background:${accent_color.replace(/[^#a-fA-F0-9]/g,'')};flex-shrink:0}
</style></head><body>
<div id="track" class="track">
  <span id="copy1" class="word">${displayText.replace(/</g,'&lt;').replace(/>/g,'&gt;')}</span>
  <span class="dot"></span>
  <span class="word">${displayText.replace(/</g,'&lt;').replace(/>/g,'&gt;')}</span>
  <span class="dot"></span>
  <span class="word">${displayText.replace(/</g,'&lt;').replace(/>/g,'&gt;')}</span>
  <span class="dot"></span>
</div></body></html>`;

    const jobId = `sd_banner_${Date.now()}`;
    const jobDir = join(tmpdir(), 'sd-banners', jobId);
    await mkdir(jobDir, { recursive: true });

    const browser = await chromium.launch({
      headless: true,
      args: ['--no-sandbox','--disable-setuid-sandbox','--disable-dev-shm-usage'],
      ...(executablePath ? { executablePath } : {}),
    });

    const frameFiles = [];
    try {
      const page = await browser.newPage();
      await page.setViewportSize({ width: W, height: H });
      await page.setContent(html, { waitUntil: 'domcontentloaded' });
      await page.waitForTimeout(200);

      const oneWidth = await page.evaluate(() => {
        const el = document.getElementById('copy1');
        return el ? el.getBoundingClientRect().width : 250;
      });
      const cycleWidth = oneWidth + 8 + 48;

      for (let i = 0; i < numFrames; i++) {
        const offset = (cycleWidth * i / numFrames);
        await page.evaluate(off => { document.getElementById('track').style.transform = `translateX(-${off}px)`; }, offset);
        const fp = join(jobDir, `frame_${String(i).padStart(3,'0')}.png`);
        await page.screenshot({ path: fp, clip: { x:0, y:0, width:W, height:H } });
        frameFiles.push(fp);
      }
    } finally { await browser.close(); }

    const palettePath = join(jobDir, 'palette.png');
    const gifPath     = join(jobDir, 'banner.gif');
    await execFileP(ffBin, ['-y','-framerate',String(fps),'-i',join(jobDir,'frame_%03d.png'),'-vf','palettegen=max_colors=256',palettePath], { timeout: 60000 });
    await execFileP(ffBin, ['-y','-framerate',String(fps),'-i',join(jobDir,'frame_%03d.png'),'-i',palettePath,'-lavfi','paletteuse=dither=bayer','-loop','0',gifPath], { timeout: 60000 });

    for (const f of frameFiles) { rm(f).catch(()=>{}); }
    rm(palettePath).catch(()=>{});

    // Return the GIF as binary response
    const { createReadStream, statSync } = await import('fs');
    const size = statSync(gifPath).size;
    res.setHeader('Content-Type', 'image/gif');
    res.setHeader('Content-Disposition', `attachment; filename="sticker-drop-banner.gif"`);
    res.setHeader('Content-Length', size);
    createReadStream(gifPath).pipe(res);

    // Clean up after sending
    res.on('finish', () => { rm(gifPath).catch(()=>{}); rm(jobDir, { recursive:true }).catch(()=>{}); });
  } catch (e) {
    console.error('[sd/banner]', e);
    res.status(500).json({ error: e.message });
  }
});

// ── Health + static ───────────────────────────────────────────────────────────
app.get('/health', (_req, res) => res.json({ status: 'ok', service: 'sticker-drop' }));
app.use(express.static(join(__dirname, 'dist')));
app.get('*', (_req, res) => res.sendFile(join(__dirname, 'dist', 'index.html')));

app.listen(PORT, () => console.log(`StickerDrop on port ${PORT}`));
