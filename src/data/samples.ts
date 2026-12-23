// Five-minute tasters for the course pages. They are written for the website and use the same topics as each course,
// so they are a taste of Week 1 and not a copy of it. Sol answers for real; the replies here
// are only shown when Sol cannot be reached.
export type Mood = 'normal' | 'surprised' | 'sparkle' | 'worried' | 'happy' | 'excited' | 'awe' | 'love' | 'wink' | 'shy' | 'idea' | 'thinking' | 'confused' | 'determined' | 'laughing' | 'sad';

export interface KeyPhrase {
  phrase: string;
  explain: string;
  simpler: string;
  example: string;
  translate: Record<string, string>;
}

export interface SortGame { kind: 'sort'; bins: string[]; items: { text: string; bin: number; why: string }[] }
export interface SceneGame { kind: 'scene'; meter: string; scenes: { say: string; options: { text: string; reply: string; points: 0 | 1 | 2 }[] }[] }
export interface BudgetGame { kind: 'budget' }
export interface InvestGame { kind: 'invest' }
export interface BrandGame { kind: 'brand' }
export type SampleGame = (SortGame | SceneGame | BudgetGame | InvestGame | BrandGame) & { title: string; intro: string };

export interface PracticeQuestion {
  question: string;
  options: string[];
  answer: number;
  why: string;
  hints: [string, string, string];
}

export interface CourseSample {
  title: string;
  before: string;
  key: KeyPhrase;
  after: string[];
  game: SampleGame;
  practice: PracticeQuestion[];
  takeaway: string;
}

export const courseTasters: Record<string, CourseSample> = {
  'Relationships, Boundaries & Social Skills': {
    title: 'The borrowed hoodie',
    before: 'Marcus keeps his favorite hoodie in his locker. It used to be his brother’s. On Monday Priya gets cold, takes it without asking and wears it for three days. Marcus says, “It’s fine.” It is not fine.',
    key: {
      phrase: 'A boundary is a limit you set to protect your time, your feelings and your things.',
      explain: 'Think of a fence with a gate. The fence shows where your space begins. You decide when to open the gate, and you are allowed to close it again.',
      simpler: 'A boundary means saying what is okay with you and what is not.',
      example: 'You could say, “Please ask me before you borrow my charger.” That is a boundary about your things.',
      translate: {
        French: 'Une limite (boundary), c’est une règle que tu fixes pour protéger ton temps, tes sentiments et tes affaires.',
        Hindi: 'सीमा (boundary) वह हद है जो आप अपने समय, अपनी भावनाओं और अपनी चीज़ों की रक्षा के लिए तय करते हैं।',
        Arabic: 'الحدّ (boundary) هو خط تضعه لحماية وقتك ومشاعرك وأشيائك.',
        Swahili: 'Mpaka (boundary) ni kikomo unachoweka ili kulinda muda wako, hisia zako na vitu vyako.',
      },
    },
    after: ['Marcus did not have to be angry to say something. He could be kind and clear at the same time: “That hoodie matters to me. Please ask first next time.”', 'Priya still has a job too. When someone tells you their limit, you respect it, even if you did not mean any harm.'],
    game: {
      kind: 'sort', title: 'What is being protected?', intro: 'Read each line, then tap what the person is protecting.',
      bins: ['My time', 'My feelings', 'My things', 'My online life'],
      items: [
        { text: '“I’m logging off at 9. I’ll reply tomorrow.”', bin: 0, why: 'Yes. This protects time to rest.' },
        { text: '“Please don’t post that photo of me.”', bin: 3, why: 'Right. Photos of you are part of your online life.' },
        { text: '“I’m not ready to talk about that yet.”', bin: 1, why: 'Exactly. You can choose when to share a feeling.' },
        { text: '“Ask me before you borrow my bike.”', bin: 2, why: 'Yes. Your things, your choice.' },
      ],
    },
    practice: [{
      question: 'Your friend keeps reading your messages over your shoulder. What is a clear and kind thing to say?',
      options: ['“It’s fine, I guess.”', '“Please don’t read my messages. They’re private.”', '“You’re not allowed to look at anyone’s phone ever again.”'],
      answer: 1, why: 'It says what you need without attacking your friend or trying to control the rest of their life.',
      hints: ['Read the three choices again. Which one says what you need?', 'A clear boundary is about you. One of these is about controlling somebody else, and one hides how you feel.', 'Here is a similar one. A cousin keeps taking your headphones. You could say, “I need these. Please ask me first.” Now find the choice that works the same way.'],
    }],
    takeaway: 'You can be kind and clear at the same time.',
  },
  'Intro to Economics & Financial Literacy': {
    title: 'Where did my money go?',
    before: 'You earn 120 coins this month. You also want a bike, your friends want to go out on Friday and your shoes are getting old. You cannot do everything at once, so you have to choose.',
    key: {
      phrase: 'A budget is a plan for your money that you make before you spend it.',
      explain: 'Without a plan, you find out where your money went after it is gone. A budget lets you decide first, so the things that matter most get paid for.',
      simpler: 'A budget means deciding where your money goes before you use it.',
      example: 'You get 10 coins. You decide on 5 for lunch, 3 for fun and 2 to save. That is a budget.',
      translate: {
        French: 'Un budget, c’est un plan pour ton argent que tu fais avant de le dépenser.',
        Hindi: 'बजट (budget) आपके पैसों की एक योजना है, जो आप खर्च करने से पहले बनाते हैं।',
      },
    },
    after: ['A need is something you have to have, like food or shoes that fit. A want is something you would enjoy, like a new game. Both are allowed. The trick is knowing which is which.', 'One common starting plan is 50/30/20: half for needs, 30 out of every 100 for wants and 20 out of every 100 for savings.'],
    game: { kind: 'budget', title: 'Plan the month', intro: 'Split 120 coins, then press play and see what the month throws at you.' },
    practice: [{
      question: 'You have 50 coins. You follow the 50/30/20 plan. How much goes into savings?',
      options: ['5 coins', '10 coins', '20 coins'],
      answer: 1, why: '20 out of every 100 is the same as 10 out of every 50.',
      hints: ['Which number in 50/30/20 is for savings?', 'Savings is 20 out of every 100. You have half of 100.', 'Here is a similar one. With 200 coins you would save 40, because 200 is twice as much as 100. Now try it with 50.'],
    }],
    takeaway: 'Decide first, spend second.',
  },
  'Leadership, Teamwork & Conflict Resolution': {
    title: 'Two people, one poster',
    before: 'Your club has a booth at the school fair on Friday. Maya wants a bright, funny poster. Leo wants a serious one. It is Wednesday, nobody has started and both of them are looking at you.',
    key: {
      phrase: 'A good leader makes sure everyone is heard before the group decides.',
      explain: 'It does not mean everybody gets their way. It means people feel listened to, so they are more willing to work on the final plan.',
      simpler: 'Let everyone talk first. Then choose together.',
      example: 'Before picking a game, you ask each friend for one idea. Then the group votes.',
      translate: {
        French: 'Un bon leader s’assure que tout le monde est écouté avant que le groupe décide.',
        Hindi: 'एक अच्छा लीडर यह पक्का करता है कि समूह के फ़ैसले से पहले सबकी बात सुनी जाए।',
      },
    },
    after: ['Being in charge is not the same as being the loudest. Often the most useful thing a leader can do is ask a good question.', 'When two people disagree, look for what they both want. Maya and Leo both want people to stop at the booth.'],
    game: {
      kind: 'scene', title: 'You’re the leader now', intro: 'Pick what you would say. Watch what happens to the team.', meter: 'Team spirit',
      scenes: [
        { say: 'Maya: “Leo’s poster idea is boring.” Leo crosses his arms.', options: [
          { text: '“Stop arguing. I’ll make it myself.”', reply: 'The arguing stops, but so does the helping. Now you have a poster to make alone.', points: 0 },
          { text: '“What do you each want people to feel when they see it?”', reply: 'Maya wants people to smile. Leo wants people to trust the club. Those can go together.', points: 2 },
          { text: '“Maya’s idea is better. Let’s go.”', reply: 'It is quick, but Leo goes quiet and stops sharing ideas.', points: 1 },
        ] },
        { say: 'They agree on a funny picture with clear facts. It is Thursday. Who does what?', options: [
          { text: 'Ask what each person likes doing, then split the jobs.', reply: 'Maya draws, Leo writes and Sam prints. Everyone knows their part.', points: 2 },
          { text: 'Tell everyone to do a bit of everything.', reply: 'Three people start on the title. Nobody buys the tape.', points: 0 },
          { text: 'Give the hardest job to whoever is late.', reply: 'It gets done, but it feels like a punishment.', points: 1 },
        ] },
        { say: 'Friday morning. Sam forgot to print the poster.', options: [
          { text: '“You ruined this.”', reply: 'Sam feels awful, and the poster is still not printed.', points: 0 },
          { text: '“Okay. Who can help Sam print it before lunch?”', reply: 'Leo runs to the library with Sam. The poster is up by lunch.', points: 2 },
          { text: 'Say nothing and look annoyed.', reply: 'Everyone can tell. The problem is still there.', points: 1 },
        ] },
      ],
    },
    practice: [{
      question: 'Two teammates want different songs for the show. What should the leader try first?',
      options: ['Pick the louder person’s song', 'Cancel the music', 'Ask each of them what they like about their song'],
      answer: 2, why: 'Asking first shows what each person cares about, and that is where a fair answer usually comes from.',
      hints: ['What did a good leader do before deciding?', 'Look for the choice where both people get to speak.', 'Here is a similar one. Two friends want different movies. You ask what each of them is in the mood for, and it turns out they both want something funny. Now look at the songs.'],
    }],
    takeaway: 'Listen first. Decide together. Share the work.',
  },
  'Introduction to the Stock Market and Investing': {
    title: 'A tiny slice of a company',
    before: 'Imagine a bakery that everyone in town loves. The owner wants to open a second shop, but that costs a lot. So the bakery is split into 1,000 tiny slices, and people can buy one.',
    key: {
      phrase: 'A stock is a small piece of ownership in a company.',
      explain: 'If you own a stock, you own a very small part of that business. If the business does well, your piece may be worth more. If it struggles, your piece may be worth less.',
      simpler: 'Buying a stock means owning a tiny bit of a company.',
      example: 'A company has 1,000 stocks and you buy 1. You own one thousandth of the company.',
      translate: {
        French: 'Une action (stock), c’est une petite part d’une entreprise.',
        Hindi: 'स्टॉक (stock) किसी कंपनी में मालिकाना हक़ का एक छोटा सा हिस्सा होता है।',
      },
    },
    after: ['Prices go up and down every day. Nobody knows for sure what comes next, and anyone who promises you easy money is a warning sign.', 'That is why many people spread their money across lots of companies. If one has a terrible year, the others can soften the fall.'],
    game: { kind: 'invest', title: 'Ten pretend years', intro: 'You have 100 pretend coins. Split them up, press play and watch ten made up years go by.' },
    practice: [{
      question: 'Someone online says, “Send me money today and I’ll double it. Guaranteed!” What should you think?',
      options: ['This is a warning sign', 'Great, a guarantee means no risk', 'I should send a little to test it'],
      answer: 0, why: 'Real investing always has some risk. A guarantee and a rush are two classic signs of a scam.',
      hints: ['Think about the word “guaranteed”.', 'Can anyone know for sure what prices will do?', 'Here is a similar one. A stranger says, “Buy this now, it can’t lose!” Nobody can know that, so you walk away and tell an adult. Now try yours.'],
    }],
    takeaway: 'Owning a slice can be exciting. Nothing is guaranteed.',
  },
  'Marketing, Branding & Digital Design': {
    title: 'Two lemonade stands',
    before: 'Two lemonade stands open on the same street. The lemonade tastes the same. One has a sign that says “DRINKS”. The other has a big sunny sign that says “Cold lemonade, made this morning.” Guess which one has a line.',
    key: {
      phrase: 'A brand is what people remember and feel when they think of you.',
      explain: 'A logo is only one part of it. Your colors, your words and how you treat people all add up to one feeling. That feeling is the brand.',
      simpler: 'A brand is the feeling people get when they hear your name.',
      example: 'You see one color on a cup across the street and know exactly which shop it came from.',
      translate: {
        French: 'Une marque (brand), c’est ce dont les gens se souviennent et ce qu’ils ressentent quand ils pensent à toi.',
        Hindi: 'ब्रांड (brand) वह है जो लोग आपके बारे में सोचते समय याद रखते हैं और महसूस करते हैं।',
      },
    },
    after: ['Before you pick a color, ask who it is for. A sign that works for tired runners is different from one that works for grandparents.', 'Then keep it simple. If someone walks past, you have about as long as a glance.'],
    game: { kind: 'brand', title: 'Design the sign', intro: 'Pick who it is for, then make a sign that would stop them in the street.' },
    practice: [{
      question: 'You are making a poster for a grandparents’ dance night. What do you decide first?',
      options: ['Which font looks the coolest', 'Who it is for and what they care about', 'How many colors you can fit'],
      answer: 1, why: 'Knowing your audience makes every other choice easier, from the words to the size of the letters.',
      hints: ['What did the lemonade lesson say to ask before picking a color?', 'Two of these are about how it looks. One is about people.', 'Here is a similar one. For a toddler’s birthday invitation, you first think about the parents who will read it. Now try the dance night.'],
    }],
    takeaway: 'Start with the person, not the logo.',
  },
  'Productivity, Time Management & Organization': {
    title: 'It is 4 PM and everything is due',
    before: 'Math homework is due tomorrow. A project is due in two weeks. Your phone is buzzing and your room looks like a storm hit it. You could start anywhere, so you start nowhere.',
    key: {
      phrase: 'Urgent means it needs you soon. Important means it matters to you.',
      explain: 'Some things shout for attention but do not matter much, like most notifications. Other things matter a lot but stay quiet, like a project due in two weeks. You want time for the quiet ones too.',
      simpler: 'Urgent is “soon”. Important is “it matters”.',
      example: 'A buzzing group chat feels urgent. Sleep before a test is important.',
      translate: {
        French: 'Urgent veut dire que c’est à faire bientôt. Important veut dire que ça compte pour toi.',
        Hindi: 'तुरंत (urgent) यानी उसे जल्दी करना है। महत्वपूर्ण (important) यानी वह आपके लिए मायने रखता है।',
      },
    },
    after: ['Try this: write everything down, then ask two questions about each thing. Is it soon? Does it matter?', 'Do the soon and important things first. Then pick a time for the important things that can wait, before they turn into emergencies.'],
    game: {
      kind: 'sort', title: 'Sort the storm', intro: 'Two questions for each one: is it soon, and does it matter?',
      bins: ['Do it now', 'Pick a time for it', 'Let it wait'],
      items: [
        { text: 'Math homework, due tomorrow', bin: 0, why: 'Yes. It is soon and it matters.' },
        { text: 'A project, due in two weeks', bin: 1, why: 'Right. It matters, so give it a time before it becomes an emergency.' },
        { text: '37 unread messages in a group chat', bin: 2, why: 'Exactly. It is loud, but it can wait.' },
        { text: 'Getting better at guitar', bin: 1, why: 'Yes. Nobody will remind you about this one, so put it in your week.' },
      ],
    },
    practice: [{
      question: 'Your science project is due in three weeks. What is the best next step?',
      options: ['Forget about it for two weeks', 'Do all of it tonight', 'Pick a day this week to choose a topic'],
      answer: 2, why: 'A small step with a day on it is much easier to start than one giant project.',
      hints: ['Is it soon? Does it matter?', 'It matters, but it is not soon. What did we do with things like that?', 'Here is a similar one. A book report is due in a month, so you plan to read ten pages every night. Now think about the project.'],
    }],
    takeaway: 'Soon and important first. Then give the quiet things a time.',
  },
};
