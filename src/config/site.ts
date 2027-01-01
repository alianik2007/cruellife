export type Locale = "fr" | "en";

export const SITE_CONFIG = {
  name: process.env.NEXT_PUBLIC_SERVER_NAME || "Cruellife Roleplay",
  shortCode: "CL",
  logoImage: "/images/cruellife-logo.jpg",
  bannerImage: "/images/cruellife-banner.jpg",
  tagline: {
    fr:
      process.env.NEXT_PUBLIC_SERVER_TAGLINE_FR ||
      "Créez votre histoire — Le Roleplay nouvelle génération sur FiveM",
    en:
      process.env.NEXT_PUBLIC_SERVER_TAGLINE_EN ||
      "Create your story — Next-generation FiveM Roleplay experience",
  },
  connectUrl:
    process.env.NEXT_PUBLIC_FIVEM_CONNECT_URL ||
    "fivem://connect/88.214.57.201:30120",
  connectCommand:
    process.env.NEXT_PUBLIC_FIVEM_CONNECT_COMMAND ||
    "connect 88.214.57.201:30120",
  cfxCode: process.env.NEXT_PUBLIC_CFX_CODE || "a4x98vz",
  discordInviteUrl:
    process.env.NEXT_PUBLIC_DISCORD_INVITE_URL ||
    "https://discord.gg/A5eyzjRSNm",
  socials: {
    discord:
      process.env.NEXT_PUBLIC_DISCORD_INVITE_URL ||
      "https://discord.gg/A5eyzjRSNm",
    youtube: "https://youtube.com",
    tiktok: "https://tiktok.com",
    twitch: "https://twitch.tv",
  },
  requirements: {
    minAge: 16,
    gtaUrl: "https://store.steampowered.com/app/271590/Grand_Theft_Auto_V/",
    fivemUrl: "https://fivem.net/",
  },
};

export interface FactionDef {
  slug: string;
  name: { fr: string; en: string };
  badge: string;
  category: "legal" | "medical" | "justice" | "business";
  accent: string;
  description: { fr: string; en: string };
  requirements: { fr: string[]; en: string[] };
  open: boolean;
}

export const FACTIONS: FactionDef[] = [
  {
    slug: "medic",
    name: {
      fr: "Medic",
      en: "Medic",
    },
    badge: "MEDIC",
    category: "medical",
    accent: "from-rose-500/20 to-red-600/10 border-rose-500/30 text-rose-300",
    description: {
      fr: "Intervenez sur les urgences vitales, réalisez un RP médical réaliste à l'hôpital et sauvez des vies sur toute la ville.",
      en: "Respond to emergency dispatches, deliver immersive hospital RP, and save lives across the city.",
    },
    requirements: {
      fr: [
        "Bonne gestion du stress en scène RP",
        "Disponibilité régulière",
        "Envie de développer un RP médical immersif",
      ],
      en: [
        "Calm decision-making during high-pressure scenes",
        "Consistent availability",
        "Interest in immersive medical roleplay",
      ],
    },
    open: true,
  },
  {
    slug: "police",
    name: {
      fr: "Police",
      en: "Police",
    },
    badge: "POLICE",
    category: "legal",
    accent: "from-sky-500/20 to-blue-600/10 border-sky-500/30 text-sky-300",
    description: {
      fr: "Maintenez l'ordre en ville, patrouillez, menez des enquêtes et coordonnez les interventions d'urgence.",
      en: "Protect and serve the city, run patrols, lead investigations, and coordinate tactical responses.",
    },
    requirements: {
      fr: [
        "Micro clair et maîtrise du code radio",
        "Maturité et respect strict du Fear RP / Fair-Play",
        "Aucun avertissement actif récent",
      ],
      en: [
        "Clear microphone and basic radio discipline",
        "High maturity and strict Fear RP / Fair-Play respect",
        "No recent active warnings",
      ],
    },
    open: true,
  },
  {
    slug: "fib",
    name: {
      fr: "FIB",
      en: "FIB",
    },
    badge: "FIB",
    category: "justice",
    accent:
      "from-indigo-500/20 to-slate-600/10 border-indigo-500/30 text-indigo-300",
    description: {
      fr: "Bureau fédéral d'investigation : renseignement, filatures, affaires criminelles majeures et opérations spéciales.",
      en: "Federal Investigation Bureau: intelligence gathering, surveillance, major criminal cases, and special operations.",
    },
    requirements: {
      fr: [
        "Expérience RP solide en forces de l'ordre ou enquête",
        "Discrétion, rigueur et rédaction de dossiers",
        "Disponibilité régulière",
      ],
      en: [
        "Strong law enforcement or investigative RP experience",
        "Discretion, discipline, and case-file writing",
        "Consistent activity",
      ],
    },
    open: true,
  },
  {
    slug: "dog",
    name: {
      fr: "Dog",
      en: "Dog",
    },
    badge: "DOG",
    category: "legal",
    accent:
      "from-amber-500/20 to-yellow-600/10 border-amber-500/30 text-amber-300",
    description: {
      fr: "Unité spécialisée Dog : appui tactique, patrouilles renforcées, interventions ciblées et sécurisation de zone.",
      en: "Specialized Dog unit: tactical support, reinforced patrols, targeted operations, and perimeter security.",
    },
    requirements: {
      fr: [
        "Discipline en équipe et sang-froid",
        "Bonne maîtrise des procédures RP",
        "Disponibilité en soirée",
      ],
      en: [
        "Team discipline and composure under pressure",
        "Solid understanding of RP procedures",
        "Evening availability",
      ],
    },
    open: true,
  },
  {
    slug: "iaa",
    name: {
      fr: "IAA",
      en: "IAA",
    },
    badge: "IAA",
    category: "justice",
    accent:
      "from-emerald-500/20 to-teal-600/10 border-emerald-500/30 text-emerald-300",
    description: {
      fr: "Agence de renseignement et de sécurité intérieure : contre-espionnage, surveillance stratégique et protection fédérale.",
      en: "Intelligence and internal security agency: counter-intelligence, strategic surveillance, and federal protection.",
    },
    requirements: {
      fr: [
        "RP sérieux et capacité d'analyse",
        "Confidentialité absolue en jeu",
        "Dossier RP détaillé et cohérent",
      ],
      en: [
        "Serious RP mindset and analytical thinking",
        "Strict in-character confidentiality",
        "Detailed, coherent character background",
      ],
    },
    open: true,
  },
];

export interface RuleCategory {
  id: string;
  title: { fr: string; en: string };
  rules: {
    code: string;
    title: { fr: string; en: string };
    description: { fr: string; en: string };
  }[];
}

export const RULE_CATEGORIES: RuleCategory[] = [
  {
    id: "general",
    title: { fr: "Règles Générales", en: "General Rules" },
    rules: [
      {
        code: "G-01",
        title: { fr: "Respect & Fair-Play", en: "Respect & Fair Play" },
        description: {
          fr: "Tout propos haineux, discrimination, harcèlement ou toxicité hors RP entraîne un bannissement immédiat.",
          en: "Hate speech, discrimination, harassment, or out-of-character toxicity results in immediate removal.",
        },
      },
      {
        code: "G-02",
        title: { fr: "Micro & Qualité Vocale", en: "Microphone & Voice Quality" },
        description: {
          fr: "Un microphone fonctionnel sans saturation ni bruit parasite excessif est obligatoire pour jouer.",
          en: "A clear, working microphone without heavy background noise is required to play.",
        },
      },
      {
        code: "G-03",
        title: { fr: "Exploitation de bugs", en: "Exploiting & Cheating" },
        description: {
          fr: "Toute utilisation de glitch, duplication ou logiciel tiers est strictement interdite. Signalez tout bug au staff.",
          en: "Glitching, duping, or using third-party cheats is strictly forbidden. Report bugs to staff immediately.",
        },
      },
    ],
  },
  {
    id: "roleplay",
    title: { fr: "Fondamentaux Roleplay", en: "Core Roleplay" },
    rules: [
      {
        code: "RP-01",
        title: { fr: "No MetaGaming", en: "No MetaGaming" },
        description: {
          fr: "Il est interdit d'utiliser en jeu une information obtenue hors RP (Discord, stream, etc.).",
          en: "Using out-of-character information (Discord, streams, screenshots) inside roleplay is prohibited.",
        },
      },
      {
        code: "RP-02",
        title: { fr: "No PowerGaming", en: "No PowerGaming" },
        description: {
          fr: "Ne réalisez jamais d'actions impossibles dans la vraie vie et laissez toujours une porte de sortie RP aux autres.",
          en: "Never force unrealistic actions or deny other players a fair opportunity to respond in a scene.",
        },
      },
      {
        code: "RP-03",
        title: { fr: "No RDM / VDM", en: "No RDM / VDM" },
        description: {
          fr: "Interdiction de tuer ou d'écraser un joueur sans interaction RP valable et cohérente.",
          en: "Never attack or run over players without a valid, established in-character reason and buildup.",
        },
      },
      {
        code: "RP-04",
        title: { fr: "Fear RP & Cohérence", en: "Fear RP (Value of Life)" },
        description: {
          fr: "Votre personnage tient à sa vie. Face à une menace armée crédible, réagissez avec réalisme.",
          en: "Your character values their life. When outnumbered or held at gunpoint, comply realistically.",
        },
      },
      {
        code: "RP-05",
        title: { fr: "New Life Rule (NLR)", en: "New Life Rule (NLR)" },
        description: {
          fr: "Après un coma complet (respawn hôpital), vous oubliez les événements ayant mené à votre mort.",
          en: "After respawning at the hospital, you forget the immediate events that led to your incapacitation.",
        },
      },
    ],
  },
  {
    id: "crime",
    title: { fr: "Illégal & Braquages", en: "Crime & Heists" },
    rules: [
      {
        code: "CR-01",
        title: { fr: "Cohérence des scènes illégales", en: "Heist Escalation" },
        description: {
          fr: "Les braquages majeurs nécessitent une préparation RP, des otages cohérents et un effectif police actif.",
          en: "Major heists require proper RP buildup, realistic negotiations, and sufficient active law enforcement.",
        },
      },
      {
        code: "CR-02",
        title: { fr: "Combat Logging interdit", en: "No Combat Logging" },
        description: {
          fr: "Quitter le jeu volontairement durant une arrestation ou une scène active est sévèrement sanctionné.",
          en: "Disconnecting intentionally during a chase, arrest, or active RP scene is strictly punishable.",
        },
      },
    ],
  },
  {
    id: "factions",
    title: { fr: "Factions & Métiers", en: "Factions & Jobs" },
    rules: [
      {
        code: "FC-01",
        title: { fr: "Éthique & Ripoux", en: "Corruption Approval" },
        description: {
          fr: "Toute corruption police/EMS/DOJ doit impérativement être validée au préalable par l'équipe staff.",
          en: "Corrupt Police, EMS, or DOJ storylines require prior written approval from the Staff team.",
        },
      },
      {
        code: "FC-02",
        title: { fr: "Zones sûres", en: "Green Zones" },
        description: {
          fr: "L'hôpital et le commissariat sont des zones encadrées où tout acte violent gratuit est proscrit.",
          en: "Hospital interiors and police lobbies are protected areas where unprovoked violence is forbidden.",
        },
      },
    ],
  },
];

export const FAQ_ITEMS = [
  {
    q: {
      fr: "Combien de temps prend la validation de ma whitelist ?",
      en: "How long does whitelist application review take?",
    },
    a: {
      fr: "Notre équipe staff examine les candidatures quotidiennement, généralement sous 24 heures. Vous pouvez suivre l'état en direct sur la page Rejoindre.",
      en: "Our staff team reviews applications daily, usually within 24 hours. You can track your live status right on the Join page.",
    },
  },
  {
    q: {
      fr: "Puis-je modifier ou renvoyer ma candidature après un refus ?",
      en: "Can I reapply if my application is rejected or needs info?",
    },
    a: {
      fr: "Oui ! Si le staff demande des précisions ou refuse votre demande, sa note apparaît dans votre suivi et vous pouvez soumettre une nouvelle candidature améliorée.",
      en: "Yes! Staff leave clear feedback on your status tracker so you can refine your answers and submit a new application.",
    },
  },
  {
    q: {
      fr: "Comment rejoindre directement le serveur FiveM une fois accepté ?",
      en: "How do I connect to FiveM once approved?",
    },
    a: {
      fr: "Cliquez simplement sur le bouton « Connexion FiveM » depuis l'accueil ou votre page Rejoindre. Votre client FiveM se lancera automatiquement vers le serveur.",
      en: "Simply click the 'Connect via FiveM' button on the homepage or Join page to launch FiveM and connect automatically.",
    },
  },
];
