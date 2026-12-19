/** Invented people, companies and apps. Any likeness to real ones is chance. */
import type {
  Accent,
  Banner,
  Category,
  Layout,
  OpenTo,
  PricePeriod,
  Province,
  Stage,
} from "../app/lib/options.ts"

interface Person {
  key: string
  name: string
  bio?: string
  province?: Province
  city: string
  country?: string
  links?: string[]
  nowBuilding?: string
  openTo?: OpenTo[]
  accent?: Accent
  banner?: Banner
  layout?: Layout
  joinedDaysAgo?: number
}

export const PEOPLE: Person[] = [
  {
    key: "lerato-dev",
    name: "Lerato Mokoena",
    bio: "I build tools for small traders. Grew up behind the counter of my gogo's spaza in Tembisa, so most of my ideas come from there.",
    province: "gauteng",
    city: "Tembisa",
    links: ["https://github.com/example", "https://lerato.example"],
    nowBuilding: "Stock counts by voice note, in Sepedi and isiZulu",
    openTo: ["collaborate", "feedback", "mentoring"],
    accent: "lime",
    banner: "grid",
    layout: "spotlight",
  },
  {
    key: "pieter",
    name: "Pieter van Wyk",
    bio: "Maize farmer turned programmer. Still a maize farmer.",
    province: "free-state",
    city: "Bothaville",
    nowBuilding: "Soil moisture alerts that work over SMS",
    openTo: ["feedback"],
    accent: "amber",
    banner: "bars",
  },
  {
    key: "ayanda",
    name: "Ayanda Dlamini",
    bio: "Front-end developer. I care about sites that load on R79 data bundles.",
    province: "kwazulu-natal",
    city: "Durban",
    links: ["https://github.com/example"],
    nowBuilding: "A school timetable app that prints nicely",
    openTo: ["freelance", "speaking"],
    accent: "violet",
    banner: "dots",
    layout: "grid",
  },
  {
    key: "riaz",
    name: "Riaz Patel",
    bio: "Accountant by day. Wrote my first line of code at 41.",
    province: "gauteng",
    city: "Lenasia",
    openTo: ["cofounder"],
    accent: "teal",
    banner: "steps",
  },
  {
    key: "thandeka",
    name: "Thandeka Nkosi",
    bio: "Product engineer. Previously payments, now clinics.",
    country: "United Kingdom",
    city: "Manchester",
    links: ["https://thandeka.example"],
    nowBuilding: "Offline mode for rural clinics",
    openTo: ["work", "collaborate"],
    accent: "pink",
    banner: "plain",
  },
  {
    key: "johan-k",
    name: "Johan Kruger",
    province: "western-cape",
    city: "Stellenbosch",
    bio: "Maker of small, boring, useful software.",
    accent: "ink",
    banner: "grid",
  },
  {
    key: "zanele",
    name: "Zanele Khumalo",
    province: "mpumalanga",
    city: "Mbombela",
    bio: "Teacher. I automate the parts of teaching that aren't teaching.",
    openTo: ["feedback", "collaborate"],
    accent: "sky",
    banner: "dots",
  },
  {
    key: "naledi",
    name: "Naledi Sithole",
    province: "north-west",
    city: "Mahikeng",
    bio: "Radio producer who codes.",
    accent: "red",
    banner: "bars",
    layout: "grid",
  },
  {
    key: "craig",
    name: "Craig October",
    province: "western-cape",
    city: "Mitchells Plain",
    bio: "Taxi owner's son. Building for the industry that raised me.",
    nowBuilding: "Driver payouts that settle the same day",
    openTo: ["investment", "cofounder"],
    accent: "indigo",
    banner: "steps",
  },
  {
    key: "sipho",
    name: "Sipho Mahlangu",
    province: "limpopo",
    city: "Polokwane",
    bio: "Learning in public.",
    openTo: ["work", "mentoring"],
    accent: "green",
  },
]

export const COMPANIES = [
  {
    slug: "tuckshop-labs",
    name: "Tuckshop Labs",
    about:
      "Two people and a kettle, making software for shops that don't have a till.",
    url: "https://tuckshoplabs.example",
    province: "gauteng" as Province,
    city: "Tembisa",
    members: ["lerato-dev", "riaz", "sipho"],
    pending: "sipho",
  },
  {
    slug: "kliniek",
    name: "Kliniek Health",
    about: "Software for clinics at the end of a gravel road.",
    url: "https://kliniek.example",
    province: "kwazulu-natal" as Province,
    city: "Durban",
    members: ["thandeka", "ayanda"],
    pending: null,
  },
]

type Reply = [who: string, body: string]

interface SampleApp {
  slug: string
  name: string
  maker: string
  company?: string
  tagline: string
  pitch: string
  category: Category
  stage: Stage
  tags: string[]
  builtWith: string[]
  price?: [cents: number, period: PricePeriod]
  logo: [shape: string, ink: string, paper: string]
  preview?: "light" | "dark"
  launch: ["thisWeek" | "lastWeek" | "earlier" | "soon", hours: number]
  votes: number
  health?: "down" | "guarded"
  updates?: [daysAgo: number, title: string, body: string][]
  comments?: [who: string, body: string, replies?: Reply[]][]
}

export const APPS: SampleApp[] = [
  {
    slug: "spaza-book",
    name: "Spaza Book",
    maker: "lerato-dev",
    company: "tuckshop-labs",
    tagline: "Stock and credit for spaza shops, on any phone",
    pitch:
      "Most spaza owners keep their stock in their head and their customers' credit in an exercise book. Spaza Book does both, works without data, and syncs when there's signal.\n\nI built it for my gogo. 140 other shops use it now.",
    category: "business",
    stage: "paying",
    tags: ["spaza", "stock", "offline"],
    builtWith: ["React", "Cloudflare Workers", "D1"],
    price: [4900, "month"],
    logo: ["grid", "#1d3a0f", "#b5e853"],
    preview: "light",
    launch: ["thisWeek", 70],
    votes: 46,
    updates: [
      [
        1,
        "Print a month of credit as a PDF",
        "Owners asked for something they can show a customer. It fits on one A5 page.",
      ],
      [9, "Works offline for a full week", "It used to give up after a day."],
    ],
    comments: [
      [
        "ayanda",
        "Loads in under a second on my old Huawei. How big is the bundle?",
        [
          [
            "lerato-dev",
            "38 kB on the first load. After that it's all cached.",
          ],
        ],
      ],
      [
        "pieter",
        "Our farm stall started using this on Saturday. The credit book alone is worth it.",
        [
          ["lerato-dev", "That makes my week. Shout if anything's confusing."],
          ["riaz", "We're adding a farm stall template next."],
        ],
      ],
    ],
  },
  {
    slug: "ryd",
    name: "Ryd",
    maker: "craig",
    tagline: "See which taxi rank has a queue before you leave home",
    pitch:
      "Rank marshals tap a number every few minutes. Commuters see the queue and the fare. No app to install.",
    category: "logistics",
    stage: "live",
    tags: ["taxis", "commuting"],
    builtWith: ["SvelteKit", "Supabase"],
    logo: ["bars", "#ffffff", "#3730a3"],
    preview: "dark",
    launch: ["thisWeek", 26],
    votes: 31,
    comments: [
      [
        "sipho",
        "Is Polokwane coming?",
        [
          [
            "craig",
            "As soon as I find a marshal there who'll test it. Know anyone?",
          ],
        ],
      ],
    ],
  },
  {
    slug: "mark-it",
    name: "Markit",
    maker: "zanele",
    tagline: "Mark a class of 40 in the time it takes to mark five",
    pitch:
      "Photograph the answer sheets. Markit reads them, marks the multiple choice, and lines up the written answers side by side so you mark one question at a time.",
    category: "education",
    stage: "beta",
    tags: ["teachers", "marking"],
    builtWith: ["Next.js", "Python"],
    logo: ["peak", "#0c4a6e", "#7dd3fc"],
    launch: ["thisWeek", 7],
    votes: 18,
  },
  {
    slug: "braai-index",
    name: "Braai Index",
    maker: "johan-k",
    tagline: "What a braai for ten costs today, by shop and by town",
    pitch:
      "Boerewors, rolls, charcoal and a bag of ice, priced every morning from store specials. Started as a joke. 9,000 people checked it on Heritage Day.",
    category: "other",
    stage: "live",
    tags: ["prices", "food"],
    builtWith: ["Astro", "Cloudflare Workers"],
    logo: ["wave", "#fafafa", "#262626"],
    preview: "light",
    launch: ["thisWeek", 98],
    votes: 39,
  },
  {
    slug: "reservoir",
    name: "Reservoir",
    maker: "pieter",
    tagline: "Borehole and dam levels for farms, with SMS alerts",
    pitch:
      "A R600 sensor and a web page. You get an SMS when a pump runs dry, before the cattle find out.",
    category: "agriculture",
    stage: "paying",
    tags: ["farming", "sensors", "sms"],
    builtWith: ["Go", "Postgres", "HTMX"],
    price: [19900, "month"],
    logo: ["half", "#78350f", "#fbbf24"],
    preview: "light",
    launch: ["lastWeek", 9],
    votes: 52,
    updates: [
      [3, "Afrikaans and Sesotho alerts", "Set the language per phone number."],
    ],
    comments: [["craig", "Simple idea, properly done."]],
  },
  {
    slug: "tax-tin",
    name: "Tax Tin",
    maker: "riaz",
    company: "tuckshop-labs",
    tagline: "Snap slips all year, hand your accountant one file",
    pitch:
      "Photograph a slip and it's read, sorted and stored. In July you send one link instead of a shoebox.",
    category: "finance",
    stage: "live",
    tags: ["tax", "receipts"],
    builtWith: ["React Router", "Cloudflare R2"],
    price: [9900, "month"],
    logo: ["diamond", "#134e4a", "#5eead4"],
    launch: ["lastWeek", 30],
    votes: 41,
  },
  {
    slug: "kliniek-queue",
    name: "Kliniek",
    maker: "thandeka",
    company: "kliniek",
    tagline: "Clinic queues without the 4am line",
    pitch:
      "Patients get a number by SMS and a time to arrive. Nurses see who's next on one screen. It keeps working when the network doesn't.",
    category: "health",
    stage: "scaling",
    tags: ["clinics", "queues", "offline"],
    builtWith: ["Elixir", "Phoenix", "SQLite"],
    price: [89900, "month"],
    logo: ["cross", "#831843", "#f9a8d4"],
    preview: "light",
    launch: ["lastWeek", 56],
    votes: 37,
    health: "guarded",
  },
  {
    slug: "airwaves",
    name: "Airwaves",
    maker: "naledi",
    tagline: "Turn a community radio show into a podcast by itself",
    pitch:
      "Point it at your stream. It finds the show, cuts the music you can't republish, writes the notes, and posts the episode.",
    category: "media",
    stage: "live",
    tags: ["radio", "podcasts"],
    builtWith: ["Python", "FFmpeg", "React"],
    logo: ["ring", "#ffffff", "#b91c1c"],
    preview: "dark",
    launch: ["earlier", 80],
    votes: 24,
    updates: [
      [
        5,
        "Setswana show notes",
        "Written by a person, checked by a person, formatted by Airwaves.",
      ],
    ],
  },
  {
    slug: "loadmate",
    name: "Loadmate",
    maker: "ayanda",
    tagline: "Split a bakkie trip with someone going the same way",
    pitch:
      "Moving one couch from Durban to Pietermaritzburg shouldn't cost a whole bakkie. Post the trip, share the space, split the petrol.",
    category: "logistics",
    stage: "beta",
    tags: ["moving", "transport"],
    builtWith: ["Vue", "Laravel"],
    logo: ["bars", "#3b0764", "#d8b4fe"],
    preview: "light",
    launch: ["earlier", 140],
    votes: 15,
    health: "down",
  },
  {
    slug: "print-timetable",
    name: "Period Four",
    maker: "ayanda",
    tagline: "School timetables that fit on one printed page",
    pitch:
      "Clash-free timetables for schools with more classes than classrooms. Every teacher gets a page they can stick on the fridge.",
    category: "education",
    stage: "live",
    tags: ["schools", "timetables"],
    builtWith: ["SolidJS", "Rust"],
    price: [150000, "year"],
    logo: ["grid", "#ffffff", "#6d28d9"],
    preview: "light",
    launch: ["earlier", 300],
    votes: 12,
  },
  {
    slug: "invoice-vandag",
    name: "Vandag",
    maker: "johan-k",
    tagline: "Send an invoice in Afrikaans or English in 30 seconds",
    pitch:
      "No dashboard, no onboarding. Type who, what and how much. Press send.",
    category: "business",
    stage: "paying",
    tags: ["invoicing"],
    builtWith: ["Rails", "SQLite"],
    price: [29900, "once"],
    logo: ["peak", "#171717", "#e5e5e5"],
    launch: ["earlier", 420],
    votes: 9,
  },
  {
    slug: "matric-maths",
    name: "One More Sum",
    maker: "sipho",
    tagline: "One matric maths problem a day, explained properly",
    pitch:
      "Built while I was rewriting maths. One problem every morning, with a worked answer that doesn't skip steps. It launches soon.",
    category: "education",
    stage: "live",
    tags: ["matric", "maths"],
    builtWith: ["HTML", "JavaScript"],
    logo: ["cross", "#ffffff", "#15803d"],
    launch: ["soon", 48],
    votes: 0,
  },
]
