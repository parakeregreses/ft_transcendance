import { PrismaClient, Role } from '@prisma/client';
import type { User } from '@prisma/client';
import { faker } from '@faker-js/faker';
import bcrypt from 'bcryptjs';
import crypto from 'crypto';

const prisma = new PrismaClient();

// seed settings (see docs/SeederGuide.md)
// fixed seed so every run gives the same data, change or remove it for fresh random data
faker.seed(42);

const NOW = new Date();
const TIMELINE_DAYS = 90; // how far back the fake history goes
const TIMELINE_START = new Date(NOW.getTime() - TIMELINE_DAYS * 24 * 60 * 60 * 1000);

/** @brief hashes a plain password with bcrypt */
async function getHashedPassword(plainPassword: string): Promise<string> {
  const saltRounds = 10;
  return await bcrypt.hash(plainPassword, saltRounds);
}

/**
 * @brief picks a random date between two dates
 * @details if the range is empty, returns a date one second after from
 * @param from lower bound
 * @param to upper bound, defaults to now
 * @return the random date
 */
function randomDateBetween(from: Date, to: Date = NOW): Date {
  const fromMs = from.getTime();
  const toMs = to.getTime();
  if (fromMs >= toMs) {
    return new Date(fromMs + 1000);
  }
  return faker.date.between({ from, to });
}

interface ProfileDefinition {
  username: string;
  name: string;
  bio: string;
  role: Role;
}

// user profiles
const BASIC_ENGLISH_PROFILES: ProfileDefinition[] = [
  // main test accounts
  { username: 'alice', name: 'Alice Smith', bio: 'Digital painter, pixel artist & canvas explorer 🎨', role: Role.ADMIN },
  { username: 'bob', name: 'Bob Johnson', bio: 'Generative code artist & 3D explorer 🚀', role: Role.MODERATOR },
  { username: 'charlie', name: 'Charlie Brown', bio: 'Minimalist illustrator and UI designer ✨', role: Role.USER },
  { username: 'diana', name: 'Diana Prince', bio: 'Fantasy concept artist & worldbuilder 🖌️', role: Role.USER },
  { username: 'eve', name: 'Eve Adams', bio: 'Cyberpunk, synthwave & neon lighting enthusiast ⚡', role: Role.USER },

  // filler artist accounts
  { username: 'james', name: 'James Miller', bio: 'Traditional oil landscape painter and plein air sketcher 🌲', role: Role.USER },
  { username: 'mary', name: 'Mary Davis', bio: 'Botanical watercolorist and floral pattern designer 🌸', role: Role.USER },
  { username: 'john', name: 'John Wilson', bio: 'Street photographer and digital color grading enthusiast 📷', role: Role.USER },
  { username: 'patricia', name: 'Patricia Moore', bio: 'Abstract expressionist playing with texture and form 🎭', role: Role.USER },
  { username: 'robert', name: 'Robert Taylor', bio: 'Retro 80s synthwave illustrator and poster maker 🌆', role: Role.USER },
  { username: 'jennifer', name: 'Jennifer Anderson', bio: '2D animator and fantasy character designer ✨', role: Role.USER },
  { username: 'michael', name: 'Michael Thomas', bio: 'Architectural illustrator and geometric perfectionist 📐', role: Role.USER },
  { username: 'linda', name: 'Linda Jackson', bio: 'Gouache painter capturing cozy countryside evenings 🏡', role: Role.USER },
  { username: 'william', name: 'William White', bio: 'Game environment concept artist and matte painter 🎮', role: Role.USER },
  { username: 'elizabeth', name: 'Elizabeth Harris', bio: 'Classical portraitist and figurative art student 🎨', role: Role.USER },
  { username: 'david', name: 'David Martin', bio: '3D hard-surface modeler and procedural texture maker ⚙️', role: Role.USER },
  { username: 'barbara', name: 'Barbara Thompson', bio: 'Ink wash and oriental brush calligraphy explorer ✒️', role: Role.USER },
  { username: 'richard', name: 'Richard Garcia', bio: 'Urban muralist and digital graffiti visionary 🏙️', role: Role.USER },
  { username: 'susan', name: 'Susan Martinez', bio: 'Impressionist pastel artist chasing morning light 🌅', role: Role.USER },
  { username: 'joseph', name: 'Joseph Robinson', bio: 'Surrealist collage creator and visual poet 🌌', role: Role.USER },
  { username: 'jessica', name: 'Jessica Clark', bio: 'Mythical creature designer and children book artist 🐉', role: Role.USER },
  { username: 'thomas', name: 'Thomas Rodriguez', bio: 'Sci-fi mecha and starship concept artist 🛸', role: Role.USER },
  { username: 'sarah', name: 'Sarah Lewis', bio: 'Vintage typography and retro advertising collector 📜', role: Role.USER },
  { username: 'charles', name: 'Charles Lee', bio: 'Cinematic art director and cinematic lighting lover 🎬', role: Role.USER },
  { username: 'karen', name: 'Karen Walker', bio: 'Stained glass artisan and kaleidoscope visualizer 🔮', role: Role.USER },
  { username: 'christopher', name: 'Christopher Hall', bio: 'Chiptune musician & 16-bit pixel art creator 🕹️', role: Role.USER },
  { username: 'nancy', name: 'Nancy Allen', bio: 'Whimsical watercolorist and picture book author 📚', role: Role.USER },
  { username: 'daniel', name: 'Daniel Young', bio: 'Tech-noir and cyberpunk aesthetic crafter ⚡', role: Role.USER },
  { username: 'lisa', name: 'Lisa Hernandez', bio: 'Minimalist line art and modern fashion illustrator 👗', role: Role.USER },
  { username: 'matthew', name: 'Matthew King', bio: 'Voxel artist building tiny isometric dioramas 🧱', role: Role.USER },
  { username: 'betty', name: 'Betty Wright', bio: 'Floral oil studies and still life composer 🌻', role: Role.USER },
  { username: 'anthony', name: 'Anthony Lopez', bio: 'Low-poly game world creator and VR sculptor 🕶️', role: Role.USER },
  { username: 'margaret', name: 'Margaret Hill', bio: 'Fine art printmaker and linocut enthusiast 🖼️', role: Role.USER },
  { username: 'mark', name: 'Mark Scott', bio: 'Dark fantasy and medieval folklore illustrator ⚔️', role: Role.USER },
  { username: 'sandra', name: 'Sandra Green', bio: 'Large-scale vibrant acrylic abstracts on linen 🎨', role: Role.USER },
  { username: 'ashley', name: 'Ashley Adams', bio: 'Dynamic comic book inker and cover artist 💥', role: Role.USER },
  { username: 'steven', name: 'Steven Baker', bio: 'Algorithmic fractal and mathematics visualizer ♾️', role: Role.USER },
  { username: 'emily', name: 'Emily Gonzalez', bio: 'Deep space nebulae and cosmic fantasy illustrator 🌠', role: Role.USER },
  { username: 'andrew', name: 'Andrew Nelson', bio: 'Detailed isometric metropolis and map drawer 🗺️', role: Role.USER },
  { username: 'donna', name: 'Donna Carter', bio: 'Ceramics texture artist and clay rendering enthusiast 🏺', role: Role.USER },
];

const AVATAR_OPTIONS = [
  '/img/profile1.png',
  '/img/profile2.png',
  '/img/profile_picture.png',
  '/default-avatar.png',
  '/img/smiley.png',
  '/img/flower.png',
  '/img/heart.png',
  '/img/sun.png',
  '/img/sad.png',
  '/img/yellow_star.png',
  '/img/white_flower.png',
];

const ART_IMAGES = [
  '/img/flower.png',
  '/img/heart.png',
  '/img/inbox.png',
  '/img/profile1.png',
  '/img/profile2.png',
  '/img/profile_picture.png',
  '/img/sad.png',
  '/img/search.png',
  '/img/smiley.png',
  '/img/star.png',
  '/img/sun.png',
  '/img/white_flower.png',
  '/img/yellow_star.png',
];

const ART_TITLES = [
  'Neon Sunset Boulevard', 'Pixel Meadow Morning', 'Celestial Nebula Drift', 'Geometric Harmony #4',
  'Orbiting Chrome Spheres', 'Zen Monolith in Snow', 'Pastel Dreams of Spring', "Dragon's Peak Summit",
  'Chronicles of Eldoria', 'Mechanical Heart Rhythm', 'Whispering Pines Sanctuary', 'Midnight Rain in Tokyo',
  'Cosmic Lighthouse Horizon', 'Ancient Temple of Sol', 'Cyberpunk Alley Reflection', 'Autumn Leaves on River',
  'Desert Dunes Under Stars', 'Low-Poly Forest Twilight', 'Vibrant Coral Reef Depth', 'Golden Hour Cathedral',
  'Floating Sky Islands', 'Retro Arcade Memories', 'Emerald Glade Whispers', 'Prismatic Crystal Shards',
  'Silent Mountain Lake', 'Futuristic Metropolis Dusk', 'Abstract Wave Resonance', 'Winter Frost on Glass',
  'Sunflowers in Gouache', 'Steampunk Airship Odyssey', 'Sakura Blossom Pathway', 'Velvet Twilight Sky',
  'Glitch Matrix Symphony', 'Forgotten Ruins Overgrowth', 'Deep Ocean Luminescence', 'Copper Clockwork Falcon',
  'Solitude on Mars Base', 'Neon Cybernetic Lotus', 'Enchanted Mushroom Grove', 'Starlight Over Highlands',
  'Monochrome City Shadows', 'Vibrant Synesthesia #9', 'Morning Dew on Lilies', 'Bioluminescent Canopy',
  'Radiant Prism Gateway', 'Ironclad Fortress Gates', 'Lakeside Cabin at Dawn', 'Electric Jellyfish Dance',
  'Nordic Fjord Reflections', 'Wanderer in the Dunes', 'Labyrinth of Neon Signs', 'Golden Wheat Fields',
  'Crystal Caverns of Navor', 'Symphony in Emerald Minor', 'Astral Projection Study', 'Steam & Brass Locomotive',
  'Quiet Alleyway in Florence', 'Cosmic Dust Voyager', 'Serenity in Negative Space', 'Titan of the Deep Trenches',
  'Vaporwave Shopping Mall', 'Autumn Hearth Warmth', 'The Alchemist Laboratory', 'Floating Lantern Festival',
  'Digital Rain Horizon', 'Gargoyle of Notre Dame', 'Twilight Over Venice Canals', 'Cybernetic Hummingbird',
  'Oasis in the Red Sands', 'Monolith on the Edge of Space', 'Morning Mist on Cobblestones', 'The Starlit Library',
  'Clockwork Planetarium', 'Bonsai Tree of Light', 'Shadows of Mount Fuji', 'Subterranean Crystal City',
  'Echoes of the Neon Grid', 'Sunken Galleon Secrets', 'Whale of the Stratosphere', 'Valley of Wind Turbines',
  'The Glass Observatory', 'Crimson Sky Over Dunes', 'Moonlit Bamboo Forest', 'The Iron Foundry at Dusk',
  'Aurora Borealis Reverie', 'Cyber Street Vendor', 'Solitary Oak at Twilight', 'The Clockmaker Desk',
  'Luminescent Coral Garden', 'Ancient Library of Alexandria', 'Canyon of Echoing Winds', 'Pixel Beach Sunset',
  'The Great Cloud Migration', 'Gears of Eternity', 'The Hidden Waterfall Shrine', 'Neon Reflections on Chrome',
  'The Starcatcher Tower', 'Quiet Winter Streetlamp', 'Kaleidoscope of Autumn', 'Endless Horizon'
];

const ART_DESCRIPTIONS = [
  'A vibrant exploration of color harmony, contrasting bold twilight shadows with glowing neon lights.',
  'Soft gradients and natural textures coming together to evoke peaceful morning tranquility.',
  'An experimental digital canvas study exploring mathematical balance, negative space, and depth.',
  'Intricate lighting techniques applied to natural landscapes, inspired by early impressionist plein air masters.',
  'A cinematic concept illustration highlighting atmospheric haze and worldbuilding narrative.',
  'High-contrast digital piece playing with texture blending, sharp geometry, and organic elements.',
  'Created using custom digital brushes to simulate the spontaneous feel of traditional oil on linen.',
  'Minimalist composition focused on tonal balance and emotional resonance through color gradients.'
];

const COMMENT_TEMPLATES = [
  'The color palette in this piece is absolutely stunning!',
  'Really love the brush texture and lighting here.',
  'Incredible atmosphere, instantly gives off peaceful vibes.',
  'The contrast between light and shadows is masterfully done.',
  'Such clean composition! What technique did you use for the edges?',
  'This would look amazing framed on a wall.',
  'The detail in the background really brings the whole canvas to life.',
  'Fantastic artwork! Looking forward to your next upload.',
  'The subtle gradients here are so satisfying to look at.',
  'Reminds me of classic synthwave visuals, brilliant work!',
  'Love the minimalist approach, less is definitely more.',
  'Great perspective! The depth in this painting is remarkable.',
  'The reflections and specular highlights are top notch.',
  'Inspiring color choices, definitely trying something similar on my next piece!'
];

const CHAT_EXCHANGES = [
  ["Hey! How is your new art project coming along?", "Going great! Just experimenting with some new color palettes."],
  ["Did you upload the latest sketch to the gallery yet?", "Yes, just posted it a few minutes ago. Let me know what you think!"],
  ["Checking it out right now... wow, the lighting is gorgeous!", "Thank you so much! Really appreciate the feedback."],
  ["Are you going to join the next collaborative canvas session?", "Definitely! Count me in whenever you create the room."],
  ["Awesome, I'll send you the invite when we get started.", "Sounds like a plan, see you on the canvas! 🎨"],
  ["Hey, do you take commission requests for UI icon sets?", "Hi! Yes I do, feel free to send over a brief anytime."],
  ["Have you tried the new digital watercolor brushes?", "Yes! The pigment bleeding effect is surprisingly realistic."],
  ["Your recent landscape piece had so much depth.", "Thanks! I spent hours getting that atmospheric haze just right."],
  ["Let's do a joint art stream this weekend!", "Count me in, Saturday afternoon works best for me."],
  ["BEEP BOOP. Greeting artist! Compute cycles for art are optimal.", "Haha thanks! Glad to have you in the gallery! 🤖"],
  ["Do you know when the next community art challenge starts?", "I think it begins this Friday! Theme is retro-futurism."],
  ["Loved your piece on the homepage, congrats on the feature!", "Thank you! I was super excited to see it featured today."],
];

/**
 * @brief wipes the database and fills it with fake users, artworks, likes, comments, messages and api keys
 * @details all dates stay coherent (nothing is created before its author) so the analytics charts look real
 */
async function main() {
  console.log('🌱 Starting Transcendence Database Seeder (TypeScript + Faker)...');
  console.log('====================================================================\n');

  // wipe existing data, children first
  console.log('🧹 Cleaning existing database records...');
  await prisma.like.deleteMany();
  await prisma.comment.deleteMany();
  await prisma.message.deleteMany();
  await prisma.friendship.deleteMany();
  await prisma.apiKey.deleteMany();
  await prisma.artwork.deleteMany();
  await prisma.user.deleteMany();
  console.log('   ✓ Existing records wiped clean.\n');

  // create users spread over the past 90 days with unique salted passwords
  console.log(`👤 Inserting ${BASIC_ENGLISH_PROFILES.length} users (each with a freshly salted bcrypt hash)...`);
  const uniqueEmails = new Set<string>();
  const createdUsers: User[] = [];

  for (let i = 0; i < BASIC_ENGLISH_PROFILES.length; i++) {
    const profile = BASIC_ENGLISH_PROFILES[i];
    const email = `${profile.username}@example.com`;
    if (uniqueEmails.has(email)) {
      throw new Error(`Duplicate email detected in seed data: ${email}`);
    }
    uniqueEmails.add(email);

    let userCreatedAt: Date;
    if (i < 5) {
      userCreatedAt = faker.date.between({
        from: TIMELINE_START,
        to: new Date(NOW.getTime() - 75 * 24 * 3600 * 1000),
      });
    } else {
      userCreatedAt = faker.date.between({
        from: new Date(NOW.getTime() - 75 * 24 * 3600 * 1000),
        to: new Date(NOW.getTime() - 2 * 24 * 3600 * 1000),
      });
    }

    const isOnline = i % 4 === 0;
    const lastSeenAt = isOnline
      ? faker.date.recent({ days: 0.1 })
      : randomDateBetween(userCreatedAt, NOW);

    // generate a fresh salt and hash for each user
    const userHashedPassword = await getHashedPassword('password123');

    const user = await prisma.user.create({
      data: {
        email: email,
        username: profile.username,
        password: userHashedPassword,
        avatarUrl: AVATAR_OPTIONS[i % AVATAR_OPTIONS.length],
        bio: profile.bio,
        role: profile.role,
        isOnline: isOnline,
        lastSeenAt: lastSeenAt,
        twoFactorEnabled: false,
        createdAt: userCreatedAt,
        updatedAt: randomDateBetween(userCreatedAt, NOW),
      },
    });
    createdUsers.push(user);
  }

  console.log(`   ✓ Created ${createdUsers.length} users with realistic signup curves.`);
  console.log(`   ✓ Roles: Alice (ADMIN), Bob (MODERATOR), others (USER).\n`);

  // username -> user lookup
  const userMap: Record<string, User> = {};
  createdUsers.forEach((u) => { userMap[u.username] = u; });

  // friendships
  console.log('🤝 Generating Friendships with chronological dates...');
  const friendshipPairsSeen = new Set<string>();
  const friendshipsToInsert: Array<{
    requesterId: number;
    addresseeId: number;
    status: string;
    createdAt: Date;
    updatedAt: Date;
  }> = [];

  function addFriendship(reqUser: User, addrUser: User, status: string) {
    if (!reqUser || !addrUser || reqUser.id === addrUser.id) return;
    const key = `${reqUser.id}_${addrUser.id}`;
    if (!friendshipPairsSeen.has(key)) {
      friendshipPairsSeen.add(key);
      const earliestPossible = new Date(Math.max(reqUser.createdAt.getTime(), addrUser.createdAt.getTime()));
      const createdAt = randomDateBetween(earliestPossible, NOW);
      const updatedAt = randomDateBetween(createdAt, NOW);

      friendshipsToInsert.push({
        requesterId: reqUser.id,
        addresseeId: addrUser.id,
        status: status,
        createdAt: createdAt,
        updatedAt: updatedAt,
      });
    }
  }

  // fixed friendships for the test accounts
  addFriendship(userMap['alice'], userMap['bob'], 'ACCEPTED');
  addFriendship(userMap['alice'], userMap['charlie'], 'ACCEPTED');
  addFriendship(userMap['alice'], userMap['diana'], 'ACCEPTED');
  addFriendship(userMap['bob'], userMap['charlie'], 'ACCEPTED');
  addFriendship(userMap['bob'], userMap['david'], 'ACCEPTED');
  addFriendship(userMap['james'], userMap['alice'], 'PENDING');
  addFriendship(userMap['mary'], userMap['bob'], 'PENDING');
  addFriendship(userMap['eve'], userMap['bob'], 'BLOCKED');

  for (let i = 0; i < createdUsers.length; i++) {
    const friendCount = 2 + (i % 4);
    for (let f = 1; f <= friendCount; f++) {
      const partner = createdUsers[(i + f * 3) % createdUsers.length];
      const statusRoll = (i + f) % 10;
      const status = statusRoll === 0 ? 'BLOCKED' : statusRoll < 3 ? 'PENDING' : 'ACCEPTED';
      addFriendship(createdUsers[i], partner, status);
    }
  }

  await prisma.friendship.createMany({ data: friendshipsToInsert });
  console.log(`   ✓ Inserted ${friendshipsToInsert.length} friendships with chronological timestamps.\n`);

  // artworks, always created after their author
  console.log(`🎨 Generating ${ART_TITLES.length} artworks across time...`);
  const artworksToInsert = [];

  for (let index = 0; index < ART_TITLES.length; index++) {
    const title = ART_TITLES[index];
    const author = createdUsers[index % createdUsers.length];
    const desc = ART_DESCRIPTIONS[index % ART_DESCRIPTIONS.length];
    const img = ART_IMAGES[index % ART_IMAGES.length];

    const artCreatedAt = randomDateBetween(author.createdAt, NOW);
    const artUpdatedAt = randomDateBetween(artCreatedAt, NOW);

    artworksToInsert.push({
      title: title,
      description: desc,
      imageUrl: img,
      isPremium: false,
      authorId: author.id,
      createdAt: artCreatedAt,
      updatedAt: artUpdatedAt,
    });
  }

  await prisma.artwork.createMany({ data: artworksToInsert });
  const artworks = await prisma.artwork.findMany({ orderBy: { id: 'asc' } });
  console.log(`   ✓ Inserted ${artworks.length} artworks with staggered creation dates.\n`);

  // likes, a few artworks get way more than the rest
  console.log('❤️  Generating Likes respecting Pareto distribution and valid timestamps...');
  const seenLikes = new Set<string>();
  const likesToInsert = [];

  for (const art of artworks) {
    const isViral = art.id % 5 === 0;
    const likeCount = isViral
      ? faker.number.int({ min: 10, max: 18 })
      : faker.number.int({ min: 1, max: 5 });

    for (let i = 0; i < likeCount; i++) {
      const liker = createdUsers[(art.id * 3 + i * 7) % createdUsers.length];
      const key = `${liker.id}_${art.id}`;
      if (!seenLikes.has(key)) {
        seenLikes.add(key);
        const earliestLike = new Date(Math.max(art.createdAt.getTime(), liker.createdAt.getTime()));
        const likeCreatedAt = randomDateBetween(earliestLike, NOW);

        likesToInsert.push({
          userId: liker.id,
          artworkId: art.id,
          createdAt: likeCreatedAt,
        });
      }
    }
  }

  await prisma.like.createMany({ data: likesToInsert });
  console.log(`   ✓ Inserted ${likesToInsert.length} likes with realistic engagement distributions.\n`);

  // comments
  console.log('💬 Generating Comments on artworks with staggered timestamps...');
  const commentsToInsert: Array<{
    content: string;
    userId: number;
    artworkId: number;
    createdAt: Date;
  }> = [];

  artworks.forEach((art, artIdx) => {
    const count = 1 + (artIdx % 4);
    for (let c = 0; c < count; c++) {
      const commenter = createdUsers[(art.authorId + c * 7 + artIdx) % createdUsers.length];
      const commentText = COMMENT_TEMPLATES[(artIdx * 2 + c) % COMMENT_TEMPLATES.length];
      const earliestComment = new Date(Math.max(art.createdAt.getTime(), commenter.createdAt.getTime()));
      const commentCreatedAt = randomDateBetween(earliestComment, NOW);

      commentsToInsert.push({
        content: commentText,
        userId: commenter.id,
        artworkId: art.id,
        createdAt: commentCreatedAt,
      });
    }
  });

  await prisma.comment.createMany({ data: commentsToInsert });
  console.log(`   ✓ Inserted ${commentsToInsert.length} comments across the gallery.\n`);

  // direct messages
  console.log('✉️  Generating Direct Messages across user conversations...');
  const messagesToInsert: Array<{
    content: string;
    senderId: number;
    receiverId: number;
    isRead: boolean;
    createdAt: Date;
  }> = [];

  const alice = userMap['alice'];
  const bob = userMap['bob'];
  const aliceBobDialogue = [
    "Hey Bob! Have you checked out the new gallery upload feature?",
    "Hey Alice! Yes, just saw your Neon Sunset piece. It looks stunning!",
    "Thank you! I used the new digital canvas palette for the reflections.",
    "The purple and orange contrast is brilliant. What brush was that?",
    "A custom soft airbrush mixed with a wet acrylic blender!",
    "Count me in for your next collaborative canvas session!",
    "Definitely, let's start a room together later today. 🎨",
    "Sounds great. I'll test out my procedural 3D brush shaders.",
    "Awesome, see you in the canvas room!"
  ];

  const convStartTime = randomDateBetween(
    new Date(Math.max(alice.createdAt.getTime(), bob.createdAt.getTime())),
    new Date(NOW.getTime() - 2 * 24 * 3600 * 1000)
  );

  aliceBobDialogue.forEach((text, idx) => {
    const isAlice = idx % 2 === 0;
    messagesToInsert.push({
      senderId: isAlice ? alice.id : bob.id,
      receiverId: isAlice ? bob.id : alice.id,
      content: text,
      isRead: true,
      createdAt: new Date(convStartTime.getTime() + idx * 12 * 60 * 1000),
    });
  });

  const activeChatPairs: Array<[string, string]> = [
    ['alice', 'charlie'], ['alice', 'diana'], ['bob', 'david'],
    ['james', 'mary'], ['john', 'patricia'], ['robert', 'jennifer'],
    ['michael', 'linda'], ['william', 'elizabeth'], ['david', 'barbara'],
    ['richard', 'susan'], ['joseph', 'jessica'], ['thomas', 'sarah'],
    ['charles', 'karen'], ['christopher', 'nancy'], ['daniel', 'lisa'],
    ['matthew', 'betty'], ['anthony', 'margaret'], ['mark', 'sandra'],
    ['ashley', 'steven'], ['emily', 'andrew']
  ];

  activeChatPairs.forEach(([nameA, nameB], pairIdx) => {
    const userA = userMap[nameA];
    const userB = userMap[nameB];
    if (!userA || !userB) return;

    const pairStart = randomDateBetween(
      new Date(Math.max(userA.createdAt.getTime(), userB.createdAt.getTime())),
      new Date(NOW.getTime() - 24 * 3600 * 1000)
    );

    const dialogueCount = 2 + (pairIdx % 3);
    for (let d = 0; d < dialogueCount; d++) {
      const exchange = CHAT_EXCHANGES[(pairIdx * 2 + d) % CHAT_EXCHANGES.length];
      const timeA = new Date(pairStart.getTime() + (d * 60 + 5) * 60 * 1000);
      const timeB = new Date(pairStart.getTime() + (d * 60 + 8) * 60 * 1000);

      messagesToInsert.push({
        senderId: userA.id,
        receiverId: userB.id,
        content: exchange[0],
        isRead: true,
        createdAt: timeA,
      });

      messagesToInsert.push({
        senderId: userB.id,
        receiverId: userA.id,
        content: exchange[1],
        isRead: true,
        createdAt: timeB,
      });
    }
  });

  await prisma.message.createMany({ data: messagesToInsert });
  console.log(`   ✓ Inserted ${messagesToInsert.length} direct messages.\n`);

  // api keys
  console.log('🔑 Generating Public API Keys for bot integrations...');
  const keyUsers = ['alice', 'bob', 'charlie', 'diana', 'david', 'emily', 'james', 'mary', 'william', 'jessica'];
  const apiKeysToInsert = keyUsers.map((username) => {
    const u = userMap[username];
    const randomKey = `ft_live_${crypto.randomBytes(20).toString('hex')}`;
    const keyCreatedAt = randomDateBetween(u.createdAt, NOW);
    const keyLastUsedAt = randomDateBetween(keyCreatedAt, NOW);

    return {
      key: randomKey,
      name: `${username.charAt(0).toUpperCase() + username.slice(1)} Portfolio Bot`,
      userId: u.id,
      createdAt: keyCreatedAt,
      lastUsedAt: keyLastUsedAt,
    };
  });

  await prisma.apiKey.createMany({ data: apiKeysToInsert });
  console.log(`   ✓ Inserted ${apiKeysToInsert.length} API keys.\n`);

  // summary
  const totalEntries =
    createdUsers.length +
    friendshipsToInsert.length +
    artworks.length +
    likesToInsert.length +
    commentsToInsert.length +
    messagesToInsert.length +
    apiKeysToInsert.length;

  console.log('====================================================================');
  console.log(' 🎉 Transcendence Seeding Complete (TypeScript + Analytics-Ready)! 🎉');
  console.log('====================================================================');
  console.log(`Total Database Records Created: ${totalEntries}`);
  console.log(`  - Users:          ${createdUsers.length} (Distributed over 90 days, roles: ADMIN/MODERATOR/USER)`);
  console.log(`  - Artworks:       ${artworks.length} items (Free & Premium, staggered upload dates)`);
  console.log(`  - Likes:          ${likesToInsert.length} likes (Pareto engagement curve for charts)`);
  console.log(`  - Comments:       ${commentsToInsert.length} community comments`);
  console.log(`  - Friendships:    ${friendshipsToInsert.length} (ACCEPTED, PENDING, BLOCKED)`);
  console.log(`  - Direct Messages:${messagesToInsert.length} chronological conversation threads`);
  console.log(`  - API Keys:       ${apiKeysToInsert.length} active bot tokens`);
  console.log('====================================================================\n');
  console.log('💡 You can immediately log into any seeded account with:');
  console.log('   Username: alice (ADMIN)     | Password: password123');
  console.log('   Username: bob   (MODERATOR) | Password: password123');
  console.log('   Username: james (USER)      | Password: password123\n');
}

main()
  .catch((e) => {
    console.error('❌ Error executing seeder:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
