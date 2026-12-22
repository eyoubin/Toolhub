import { findProtectedRanges, mergeRanges } from "@/lib/protected-tokens";

export type TemplateMode = "neutral" | "lorem";

export interface TemplateOptions {
  mode: TemplateMode;
  randomizeNumbers: boolean;
  /** Deterministic seed — same seed + same creative = same template. */
  seed?: number;
}

export interface TemplateResult {
  output: string;
  wordsReplaced: number;
  digitsReplaced: number;
  seed: number;
  ms: number;
}

/** Deterministic PRNG so a seed reproduces the exact same template. */
function mulberry32(seed: number): () => number {
  let state = seed | 0;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Common, filter-safe words — no offers, no brands, no spam vocabulary. */
const WORD_BANK: readonly string[] = [
  "a", "i", "an", "as", "at", "be", "by", "do", "go", "he", "if", "in", "is", "it",
  "me", "my", "no", "of", "on", "or", "so", "to", "up", "us", "we",
  "air", "all", "and", "any", "are", "art", "bad", "bag", "big", "bit", "box", "boy",
  "but", "buy", "can", "car", "cat", "cup", "cut", "day", "did", "dog", "dry", "ear",
  "eat", "end", "eye", "far", "few", "fit", "fly", "for", "fun", "gas", "get", "got",
  "gun", "guy", "had", "has", "hat", "her", "him", "his", "hit", "hot", "how", "ice",
  "ill", "its", "jar", "jaw", "job", "joy", "key", "kid", "kit", "lap", "law", "lay",
  "leg", "let", "lie", "lip", "lot", "low", "mad", "man", "map", "may", "men", "met",
  "mix", "mud", "nap", "new", "nor", "not", "now", "nut", "oak", "odd", "oil", "old",
  "one", "our", "out", "own", "pan", "pay", "pen", "per", "pet", "pie", "pig", "pin",
  "pit", "pop", "pot", "put", "ram", "ran", "rat", "raw", "red", "rib", "rid", "rim",
  "rip", "rob", "rod", "rot", "row", "rub", "rug", "run", "sad", "sat", "saw", "say",
  "sea", "see", "set", "she", "shy", "sin", "sip", "sir", "sit", "six", "ski", "sky",
  "son", "sun", "tab", "tag", "tan", "tap", "tax", "tea", "ten", "the", "tie", "tin",
  "tip", "toe", "ton", "too", "top", "tow", "toy", "try", "tub", "two", "use", "van",
  "vet", "via", "war", "was", "way", "web", "wet", "who", "why", "win", "wit", "woe",
  "won", "yes", "yet", "you", "zap", "zip",
  "able", "ache", "acre", "aged", "aide", "ally", "also", "area", "arms", "army",
  "atom", "aunt", "away", "baby", "back", "bake", "ball", "band", "bank", "bars",
  "base", "bath", "beak", "bean", "bear", "beat", "been", "beer", "bell", "belt",
  "bend", "best", "bias", "bike", "bill", "bind", "bird", "bite", "blow", "blue",
  "boat", "body", "boil", "bold", "bolt", "bond", "bone", "book", "boom", "boot",
  "bore", "born", "boss", "both", "bowl", "bulk", "burn", "bush", "busy", "cage",
  "cake", "call", "calm", "came", "camp", "card", "care", "cars", "case", "cash",
  "cast", "cave", "cell", "chap", "chat", "chip", "cite", "city", "clap", "clip",
  "club", "clue", "coal", "coat", "code", "coil", "cold", "come", "cone", "cook",
  "cool", "cope", "copy", "cord", "core", "cork", "corn", "cost", "crew", "crop",
  "cure", "curl", "damp", "dare", "dark", "data", "date", "dawn", "days", "dead",
  "deaf", "deal", "dear", "debt", "deck", "deed", "deep", "deer", "desk", "dial",
  "dice", "died", "dies", "diet", "dime", "dine", "disc", "dish", "does", "dogs",
  "doll", "dome", "done", "dose", "dove", "down", "doze", "drag", "draw", "drew",
  "drop", "drug", "drum", "dual", "duck", "duke", "dull", "dune", "dusk", "dust",
  "duty", "each", "earl", "earn", "ease", "east", "easy", "echo", "edge", "edit",
  "else", "ends", "envy", "epic", "even", "ever", "evil", "exit", "eyed", "eyes",
  "face", "fact", "fade", "fail", "fair", "fake", "fall", "fame", "farm", "fast",
  "fate", "fear", "feat", "feed", "feel", "fees", "feet", "fell", "felt", "fern",
  "file", "fill", "film", "find", "fine", "fire", "firm", "fish", "fist", "five",
  "flag", "flat", "flaw", "flea", "flew", "flex", "flip", "flow", "flux", "foam",
  "foil", "fold", "folk", "fond", "food", "foot", "ford", "fore", "fork", "form",
  "fort", "foul", "four", "fowl", "free", "fret", "frog", "from", "fuel", "full",
  "fund", "fury", "fuse", "gain", "gale", "game", "gang", "gate", "gave", "gear",
  "gene", "gift", "girl", "give", "glad", "glen", "glow", "glue", "goal", "goat",
  "goes", "gold", "golf", "gone", "good", "gown", "grab", "gray", "grew", "grey",
  "grid", "grim", "grin", "grip", "grow", "gulf", "gust", "guts", "hail", "hair",
  "half", "hall", "halt", "hand", "hang", "hard", "harm", "hare", "harp", "hash",
  "hate", "haul", "have", "hawk", "haze", "head", "heal", "heap", "hear", "heat",
  "heel", "heir", "held", "hell", "helm", "help", "hemp", "herb", "here", "hero",
  "hers", "hide", "high", "hike", "hill", "hind", "hint", "hire", "hiss", "hits",
  "hold", "hole", "holy", "home", "hood", "hoof", "hook", "hoop", "hope", "horn",
  "hose", "host", "hour", "huge", "hulk", "hull", "hung", "hunt", "hurl", "hurt",
  "hush", "icon", "idea", "idle", "inch", "into", "iron", "itch", "item", "jail",
  "jams", "jars", "jaws", "jazz", "jean", "jeep", "jest", "jets", "jobs", "jogs",
  "join", "joke", "jolt", "jump", "junk", "jury", "just", "keen", "keep", "kelp",
  "kept", "keys", "kick", "kids", "kiln", "kilt", "kind", "king", "kiss", "kite",
  "knee", "knew", "knit", "knob", "knot", "know", "labs", "lace", "lack", "laid",
  "lair", "lake", "lamb", "lame", "lamp", "land", "lane", "laps", "lash", "lass",
  "last", "late", "lava", "lawn", "laws", "lazy", "lead", "leaf", "leak", "lean",
  "leap", "left", "lend", "lens", "less", "lets", "lick", "life", "lift", "like",
  "limb", "lime", "line", "link", "lint", "lion", "lips", "list", "live", "load",
  "loaf", "loan", "lobe", "lock", "loft", "logo", "logs", "lone", "long", "look",
  "loom", "loop", "loot", "lord", "lore", "lose", "loss", "lost", "lots", "loud",
  "love", "luck", "lull", "lung", "lure", "lurk", "lush", "made", "maid", "mail",
  "main", "make", "male", "mall", "malt", "mane", "many", "maps", "mare", "mark",
  "mars", "mart", "mask", "mass", "mast", "mate", "math", "maul", "maze", "mead",
  "meal", "mean", "meat", "meek", "meet", "melt", "memo", "mend", "menu", "mere",
  "mesh", "mess", "mice", "mild", "mile", "milk", "mill", "mime", "mind", "mine",
  "mini", "mink", "mint", "miss", "mist", "mite", "moan", "moat", "mock", "mode",
  "mold", "mole", "monk", "mood", "moon", "moor", "moot", "mope", "more", "morn",
  "moss", "most", "moth", "move", "much", "mule", "muse", "mush", "must", "mute",
  "myth", "nail", "name", "nape", "navy", "near", "neat", "neck", "need", "neon",
  "nest", "news", "newt", "next", "nice", "nick", "nigh", "nine", "node", "none",
  "noon", "norm", "nose", "note", "noun", "null", "oaks", "oath", "obey", "odds",
  "odor", "okay", "omen", "once", "ones", "only", "onto", "ooze", "open", "oral",
  "ores", "ouch", "ours", "oust", "oval", "oven", "over", "owed", "owes", "owls",
  "owns", "oxen", "pace", "pack", "pact", "pads", "page", "paid", "pail", "pain",
  "pair", "pale", "palm", "pans", "pant", "pare", "park", "part", "pass", "past",
  "path", "pave", "paws", "pays", "peak", "pear", "peas", "peat", "peck", "peek",
  "peel", "peer", "pens", "peri", "perm", "peso", "pest", "pets", "pick", "pier",
  "pies", "pile", "pill", "pine", "ping", "pink", "pins", "pipe", "pits", "pity",
  "plan", "play", "plot", "plow", "plug", "plum", "plus", "poem", "poet", "poke",
  "pole", "poll", "polo", "pond", "pony", "pool", "poor", "pope", "pore", "port",
  "pose", "posh", "post", "pots", "pour", "pout", "pray", "prey", "prim", "prod",
  "prop", "pros", "prow", "pubs", "puck", "puff", "pull", "pulp", "pump", "punk",
  "puns", "puny", "pups", "pure", "push", "quad", "quay", "quid", "quit", "quiz",
  "race", "rack", "raft", "rage", "rags", "raid", "rail", "rain", "rake", "ramp",
  "rang", "rank", "rant", "rare", "rash", "rate", "rave", "rays", "read", "real",
  "rear", "reed", "reef", "reek", "reel", "rein", "rely", "rent", "rest", "rice",
  "rich", "ride", "rift", "ring", "rink", "riot", "ripe", "rise", "risk", "rite",
  "road", "roam", "roar", "robe", "rock", "rode", "role", "roll", "roof", "room",
  "root", "rope", "rose", "rows", "rubs", "ruby", "rude", "ruin", "rule", "rung",
  "runs", "ruse", "rush", "rust", "sack", "safe", "saga", "sage", "sail", "sake",
  "sale", "salt", "same", "sand", "sane", "sang", "save", "scan", "scar", "seal",
  "seam", "seas", "seat", "seed", "seek", "seem", "seen", "seep", "self", "sell",
  "semi", "send", "sent", "sets", "shed", "shim", "shin", "ship", "shoe", "shop",
  "shot", "show", "shun", "shut", "sick", "side", "sift", "sigh", "sign", "silk",
  "sill", "silo", "silt", "sine", "sing", "sink", "site", "sits", "size", "skew",
  "skid", "skim", "skin", "skip", "skit", "slab", "slam", "slap", "slat", "sled",
  "slew", "slid", "slim", "slip", "slit", "slob", "slog", "slot", "slow", "slug",
  "smog", "smug", "snag", "snip", "snob", "snow", "snub", "snug", "soak", "soap",
  "soar", "sock", "soda", "sofa", "soft", "soil", "sold", "sole", "solo", "some",
  "song", "sons", "soon", "soot", "sore", "sort", "soul", "soup", "sour", "sown",
  "spin", "spit", "spot", "spun", "spur", "stab", "stag", "star", "stay", "stem",
  "step", "stew", "stir", "stop", "stow", "stub", "stud", "stun", "suit", "sulk",
  "sung", "sunk", "sure", "surf", "swab", "swam", "swan", "swap", "swat", "sway",
  "swig", "swim", "tabs", "tack", "tact", "tags", "tail", "take", "tale", "talk",
  "tall", "tame", "tang", "tank", "tape", "taps", "tarp", "tart", "task", "taut",
  "teak", "teal", "team", "tear", "teas", "tech", "teem", "teen", "tell", "temp",
  "tend", "tens", "tent", "term", "tern", "test", "text", "than", "that", "thaw",
  "them", "then", "they", "thin", "this", "thud", "thug", "thus", "tick", "tide",
  "tidy", "tied", "tier", "ties", "tile", "till", "tilt", "time", "tine", "tiny",
  "tips", "tire", "toad", "toes", "tofu", "toil", "told", "toll", "tomb", "tone",
  "tons", "took", "tool", "tops", "tore", "torn", "toss", "tote", "tour", "town",
  "tram", "trap", "tray", "tree", "trek", "trim", "trio", "trip", "true", "tuba",
  "tube", "tuck", "tuft", "tuna", "tune", "turf", "turn", "tusk", "twig", "twin",
  "type", "typo", "ugly", "undo", "unit", "unto", "upon", "urge", "user", "uses",
  "vain", "vale", "vane", "vary", "vase", "vast", "veal", "veer", "veil", "vein",
  "vend", "vent", "verb", "very", "vest", "veto", "vial", "vice", "view", "vile",
  "vine", "visa", "void", "vole", "volt", "vote", "vows", "wade", "wage", "waif",
  "wait", "wake", "walk", "wall", "wand", "wane", "want", "ward", "ware", "warm",
  "warn", "warp", "wart", "wary", "wash", "wasp", "wave", "waxy", "weak", "wear",
  "weed", "week", "weep", "wept", "were", "west", "what", "when", "whim", "whip",
  "whir", "whom", "wick", "wide", "wife", "wild", "will", "wilt", "wimp", "wind",
  "wine", "wing", "wink", "wins", "wipe", "wire", "wiry", "wise", "wish", "with",
  "woes", "woke", "wolf", "wood", "wool", "word", "wore", "work", "worm", "worn",
  "wrap", "wren", "yard", "yarn", "yawn", "yeah", "year", "yell", "yelp", "yoga",
  "yoke", "yolk", "your", "zeal", "zero", "zest", "zinc", "zone", "zoom",
  "about", "above", "added", "admit", "adopt", "adore", "adult", "after", "again",
  "agent", "agree", "ahead", "aisle", "alarm", "album", "alert", "alike", "alive",
  "allow", "alone", "along", "aloud", "alpha", "alter", "amber", "amend", "among",
  "ample", "angel", "anger", "angle", "angry", "ankle", "annoy", "apart", "apple",
  "apply", "apron", "arena", "argue", "arise", "armor", "aroma", "arose", "array",
  "arrow", "aside", "asset", "atlas", "audio", "audit", "avoid", "await", "awake",
  "award", "aware", "awful", "bacon", "badge", "bagel", "baker", "banjo", "banks",
  "barge", "barns", "basic", "basil", "basin", "batch", "beach", "beads", "beard",
  "beast", "beech", "began", "begin", "being", "belly", "below", "bench", "berry",
  "bible", "bikes", "bills", "birch", "birds", "birth", "bison", "black", "blade",
  "blame", "bland", "blank", "blast", "blaze", "bleak", "blend", "bless", "blind",
  "blink", "block", "bloom", "blues", "bluff", "blunt", "blush", "board", "boast",
  "bonds", "bones", "bonus", "books", "booth", "boots", "bored", "boxes", "brace",
  "braid", "brain", "brake", "brand", "brass", "brave", "bread", "break", "breed",
  "brick", "brief", "brine", "bring", "brink", "brisk", "broad", "broil", "broke",
  "brook", "broom", "broth", "brown", "brush", "build", "built", "bunch", "burly",
  "burnt", "burst", "buses", "bushy", "buyer", "cabin", "cable", "cache", "cadet",
  "cages", "cakes", "calls", "calms", "camel", "camps", "canal", "candy", "canoe",
  "cargo", "cards", "carts", "cases", "caste", "catch", "cause", "cedar", "cells",
  "chain", "chair", "chalk", "charm", "chart", "chase", "chasm", "cheap", "check",
  "cheek", "cheer", "chess", "chest", "chief", "child", "chill", "chime", "choir",
  "choke", "chops", "chord", "chore", "chose", "chunk", "churn", "cider", "cigar",
  "civic", "civil", "claim", "clamp", "clash", "clasp", "class", "clean", "clear",
  "cleft", "click", "cliff", "climb", "cling", "cloak", "clock", "close", "cloth",
  "cloud", "clout", "clove", "clown", "clues", "clump", "coach", "coast", "cocoa",
  "codes", "coins", "colon", "color", "comet", "comic", "coral", "couch", "cough",
  "could", "count", "court", "cover", "crack", "craft", "cramp", "crane", "crank",
  "crash", "crate", "crawl", "craze", "crazy", "cream", "creed", "creek", "creep",
  "crest", "cries", "crime", "crisp", "crook", "crops", "cross", "crowd", "crown",
  "crude", "cruel", "crumb", "crush", "crust", "crypt", "cubic", "cumin", "curbs",
  "curls", "curry", "curse", "curve", "cycle", "cynic", "daily", "dairy", "daisy",
  "dandy", "dared", "dates", "dawns", "deals", "dealt", "death", "debut", "delay",
  "delta", "dense", "depot", "depth", "derby", "desks", "deter", "devil", "diary",
  "diets", "digit", "dimes", "diner", "diode", "dirge", "dirty", "disco", "discs",
  "ditch", "dizzy", "docks", "dodge", "dogma", "dolls", "domes", "donor", "donut",
  "doors", "doses", "doubt", "dough", "draft", "drain", "drama", "drank", "drape",
  "drawl", "drawn", "dread", "dream", "dress", "dried", "drier", "drift", "drill",
  "drink", "drips", "drive", "drone", "drool", "droop", "drops", "drove", "drown",
  "drums", "drunk", "dusty", "dwarf", "dwell", "eager", "eagle", "early", "earns",
  "earth", "eased", "easel", "eaten", "eater", "edges", "edict", "eight", "eject",
  "elbow", "elder", "elect", "elite", "ember", "empty", "enemy", "enjoy", "enter",
  "entry", "envoy", "equal", "equip", "erase", "erode", "error", "erupt", "essay",
  "ether", "ethic", "evade", "event", "every", "evict", "evoke", "exact", "exalt",
  "excel", "exert", "exile", "exist", "expel", "extol", "extra", "exult", "fable",
  "facet", "faces", "facts", "faded", "fails", "faint", "fairy", "faith", "faked",
  "falls", "false", "fancy", "fangs", "fatal", "fated", "fault", "favor", "fears",
  "feast", "feeds", "feels", "feign", "fence", "fends", "ferns", "ferry", "fetch",
  "feuds", "fever", "fewer", "fiber", "fibre", "field", "fiend", "fiery", "fifth",
  "fifty", "fight", "filed", "files", "filet", "fills", "films", "filmy", "filth",
  "final", "finch", "finds", "fined", "finer", "fines", "fired", "first", "fishy",
  "fists", "fixed", "fives", "flags", "flair", "flake", "flaky", "flame", "flank",
  "flaps", "flare", "flash", "flask", "fleet", "flesh", "flies", "fling", "flint",
  "flips", "flirt", "float", "flock", "flood", "floor", "flops", "flora", "floss",
  "flour", "flows", "fluid", "flung", "flute", "foamy", "focal", "focus", "foggy",
  "folds", "folks", "fonts", "foods", "force", "forge", "forms", "forth", "forts",
  "forty", "forum", "found", "fount", "foyer", "frame", "franc", "fraud", "freak",
  "freed", "frees", "fresh", "fried", "frill", "frisk", "fritz", "frogs", "front",
  "frost", "froth", "frown", "froze", "fruit", "fudge", "fuels", "fumes", "funds",
  "funny", "fussy", "gains", "gales", "games", "gamma", "gangs", "gases", "gates",
  "gauge", "gauze", "gavel", "gawks", "gawky", "gears", "gecko", "geese", "genie",
  "genre", "ghost", "ghoul", "giant", "giddy", "gifts", "gills", "girls", "given",
  "gives", "gizmo", "glade", "gland", "glare", "glass", "glaze", "gleam", "glide",
  "gloom", "glory", "gloss", "glove", "glows", "gnome", "goals", "goats", "going",
  "goner", "goods", "goose", "gorge", "gouge", "gourd", "grabs", "grace", "grade",
  "graft", "grain", "grand", "grant", "grape", "graph", "grasp", "grass", "grate",
  "grave", "gravy", "graze", "great", "greed", "green", "greet", "grief", "grill",
  "grime", "grimy", "grind", "grips", "groin", "grope", "gross", "group", "grout",
  "grove", "growl", "grown", "grows", "gruel", "gruff", "grunt", "guard", "guava",
  "guess", "guest", "guide", "guild", "guile", "guise", "gulch", "gully", "gumbo",
  "gummy", "guppy", "gusts", "gusto", "gusty", "gypsy", "habit", "hails", "hairy",
  "halts", "hands", "handy", "hangs", "happy", "hardy", "harem", "harms", "harps",
  "harry", "harsh", "haste", "hasty", "hatch", "hated", "hates", "haven", "havoc",
  "hazel", "heads", "heals", "heaps", "heard", "hears", "heart", "heath", "heave",
  "heavy", "hedge", "heeds", "heels", "hefty", "hello", "helms", "helps", "hence",
  "herbs", "herds", "heron", "hertz", "hides", "highs", "hikes", "hills", "hilly",
  "hinge", "hints", "hippo", "hired", "hires", "hitch", "hives", "hoard", "hobby",
  "hoist", "holes", "homes", "honed", "hones", "honey", "honks", "honor", "hoods",
  "hooks", "hoots", "hoped", "hopes", "horde", "horns", "horse", "hoses", "hosts",
  "hotel", "hotly", "hours", "house", "hover", "howls", "human", "humid", "humor",
  "hunch", "hunks", "hunts", "hurry", "husky", "hutch", "hyena", "hymns", "icing",
  "ideal", "idiot", "idled", "idler", "idles", "idols", "igloo", "image", "imply",
  "inane", "incur", "index", "inept", "inert", "infer", "ingot", "inked", "inlet",
  "inner", "input", "inset", "intro", "ionic", "irate", "irons", "irony", "isles",
  "issue", "itchy", "items", "ivory", "jacks", "jaded", "jails", "jammy", "jaunt",
  "jawed", "jazzy", "jeans", "jelly", "jerks", "jerky", "jetty", "jewel", "jiffy",
  "jocks", "joins", "joint", "joist", "joked", "joker", "jokes", "jolly", "joust",
  "judge", "jumps", "junky", "juror", "kayak", "keeps", "ketch", "khaki", "kicks",
  "kills", "kilns", "kilos", "kilts", "kinds", "kings", "kiosk", "kites", "kitty",
  "kiwis", "knack", "knave", "knead", "kneel", "knees", "knelt", "knife", "knits",
  "knobs", "knoll", "knots", "known", "knows", "koala", "label", "labor", "laced",
  "laces", "lacks", "ladder", "ladle", "lager", "lakes", "lambs", "lamps", "lands",
  "lanes", "lanky", "lapel", "lapse", "large", "larva", "lasso", "lasts", "latch",
  "later", "latex", "lathe", "laugh", "lawns", "layer", "leads", "leafy", "leaks",
  "leaky", "leans", "leaps", "learn", "lease", "leash", "least", "leave", "ledge",
  "lefty", "legal", "leggy", "lemon", "lends", "levee", "level", "lever", "light",
  "liked", "liken", "likes", "lilac", "limbo", "limit", "limps", "lined", "liner",
  "lines", "links", "lions", "lists", "lived", "liven", "liver", "lives", "livid",
  "llama", "loads", "loans", "loath", "lobes", "local", "locks", "locus", "lodge",
  "logic", "login", "loops", "loose", "lords", "lorry", "loser", "loses", "lotus",
  "louse", "lousy", "lover", "loves", "lower", "loyal", "lucid", "lucky", "lunar",
  "lunch", "lunge", "lured", "lures", "lurid", "lurks", "lying", "lymph", "macho",
  "macro", "madam", "madly", "magma", "mails", "maize", "major", "maker", "makes",
  "males", "malls", "mango", "manly", "manor", "maple", "march", "mares", "marks",
  "marry", "marsh", "mason", "masts", "match", "mated", "mates", "mauve", "maxim",
  "maybe", "mayor", "meals", "means", "meant", "meats", "medal", "media", "medic",
  "melon", "melts", "mercy", "merge", "merit", "merry", "messy", "metal", "meter",
  "metro", "micro", "midst", "might", "miles", "mimic", "mince", "minds", "mined",
  "mines", "minor", "minus", "mirth", "misty", "mixer", "mixes", "moans", "moats",
  "mocks", "modal", "model", "modem", "modes", "moist", "molar", "molds", "moldy",
  "moles", "money", "month", "moods", "moody", "moons", "moped", "moral", "mossy",
  "motor", "motto", "mound", "mount", "mourn", "mouse", "mouth", "moved", "mover",
  "moves", "movie", "mower", "muddy", "mules", "mummy", "mumps", "munch", "mural",
  "murky", "muses", "music", "musky", "musty", "myrrh", "naive", "naked", "named",
  "names", "nanny", "nasal", "nasty", "naval", "navel", "needs", "needy", "neigh",
  "nerve", "never", "newer", "newly", "nicer", "niche", "nicks", "niece", "nifty",
  "night", "ninny", "ninth", "nippy", "noble", "nodes", "noise", "noisy", "nomad",
  "noose", "norms", "north", "notch", "noted", "notes", "nudge", "nurse", "nutty",
  "nylon", "nymph", "oases", "oasis", "oaths", "obese", "occur", "ocean", "ochre",
  "octet", "oddly", "odors", "offal", "offer", "often", "ogres", "oiled", "olive",
  "omega", "onion", "onset", "opera", "opine", "optic", "orbit", "order", "organ",
  "other", "otter", "ought", "ounce", "outdo", "outer", "ovals", "ovary", "ovens",
  "overt", "ovine", "owned", "owner", "oxide", "ozone", "paced", "pacer", "paces",
  "packs", "pacts", "paged", "pager", "pages", "pains", "paint", "pairs", "paler",
  "palms", "panda", "panel", "panic", "pants", "papal", "paper", "parka", "parry",
  "parse", "party", "pasta", "paste", "patch", "patio", "pause", "paved", "peace",
  "peach", "peaks", "pears", "pecan", "pedal", "pelts", "penal", "pence", "penny",
  "peony", "perch", "peril", "perks", "perky", "pesky", "pests", "petal", "petty",
  "phase", "phone", "photo", "piano", "picks", "piece", "piers", "piety", "piled",
  "piles", "pills", "pilot", "pinch", "pined", "pines", "pinto", "pints", "pipes",
  "pitch", "pithy", "pivot", "pixel", "pixie", "pizza", "place", "plaid", "plain",
  "plane", "plank", "plans", "plant", "plate", "plays", "plaza", "plead", "pleas",
  "pleat", "pluck", "plugs", "plumb", "plume", "plump", "plums", "plunk", "plush",
  "poach", "poems", "poets", "point", "poise", "poked", "poker", "pokes", "polar",
  "poles", "polio", "polka", "polls", "pools", "porch", "ports", "posit", "posse",
  "posts", "potty", "pouch", "pound", "pours", "power", "prank", "prawn", "preen",
  "press", "price", "prick", "pride", "prime", "prism", "privy", "prize", "probe",
  "promo", "prone", "prong", "proof", "props", "prose", "prove", "prowl", "proxy",
  "prude", "prune", "psalm", "pulse", "pumas", "pumps", "punch", "pupil", "puppy",
  "puree", "purer", "purge", "purse", "pushy", "putty", "pygmy", "quack", "quake",
  "qualm", "quark", "quart", "quasi", "queen", "queer", "quell", "query", "quest",
  "queue", "quick", "quiet", "quill", "quilt", "quire", "quirk", "quite", "quota",
  "quote", "rabbi", "rabid", "raced", "racer", "races", "racks", "radar", "radii",
  "radio", "rafts", "raged", "raids", "rails", "rainy", "raise", "rally", "ramps",
  "ranch", "range", "ranks", "rants", "rapid", "rarer", "raspy", "rated", "rates",
  "ratio", "ratty", "raven", "rayon", "razor", "reach", "react", "reads", "ready",
  "realm", "reaps", "rebar", "rebel", "rebut", "recap", "recur", "reeds", "reefs",
  "reeks", "reels", "refer", "refit", "regal", "reign", "reins", "relax", "relay",
  "relic", "remit", "remix", "renal", "renew", "rents", "repay", "repel", "reply",
  "rerun", "reset", "resin", "retro", "retry", "reuse", "revel", "revue", "rhino",
  "rhyme", "rider", "rides", "ridge", "rifle", "right", "rigid", "rigor", "riled",
  "rings", "rinse", "riots", "riped", "ripen", "risen", "rises", "risks", "risky",
  "ritzy", "rival", "river", "rivet", "roach", "roads", "roams", "roars", "roast",
  "robin", "robot", "rocky", "rodeo", "rogue", "rolls", "roman", "rooms", "roost",
  "roots", "roped", "ropes", "roses", "rotor", "rouge", "rough", "round", "rouse",
  "route", "routs", "rover", "rowdy", "rowed", "royal", "ruder", "ruins", "ruled",
  "ruler", "rules", "rumba", "rumor", "runny", "rural", "rusty", "saber", "sable",
  "sadly", "safer", "sagas", "sages", "sails", "saint", "salad", "sales", "salon",
  "salsa", "salty", "salve", "salvo", "sands", "sandy", "sappy", "sassy", "satin",
  "sauce", "saucy", "sauna", "saved", "saver", "saves", "savor", "savvy", "scald",
  "scale", "scalp", "scaly", "scamp", "scans", "scant", "scarf", "scars", "scary",
  "scene", "scent", "scion", "scoff", "scold", "scoop", "scoot", "scope", "score",
  "scorn", "scour", "scout", "scowl", "scram", "scrap", "screw", "scrip", "scrub",
  "scuba", "scuff", "seals", "seams", "sedan", "sedge", "seeds", "seedy", "seeks",
  "seems", "seize", "sells", "sense", "sepia", "serum", "serve", "seven", "sever",
  "shack", "shade", "shady", "shake", "shaky", "shale", "shall", "shame", "shank",
  "shape", "shard", "share", "shark", "sharp", "shave", "shawl", "shear", "sheen",
  "sheep", "sheer", "sheet", "shelf", "shell", "shift", "shine", "shiny", "shire",
  "shirt", "shoal", "shock", "shone", "shook", "shoot", "shore", "short", "shots",
  "shout", "shove", "shown", "showy", "shred", "shrew", "shrub", "shrug", "shuns",
  "shunt", "sided", "sighs", "sight", "silky", "silly", "since", "sinew", "sinus",
  "sired", "sixes", "sixty", "sized", "sizes", "skate", "skews", "skids", "skied",
  "skier", "skies", "skill", "skimp", "skirt", "skits", "skulk", "skull", "skunk",
  "slack", "slain", "slang", "slant", "slaps", "slate", "slats", "slave", "sleds",
  "sleek", "sleep", "sleet", "slept", "slice", "slick", "slide", "slime", "slimy",
  "sling", "slips", "slope", "slops", "sloth", "slots", "slows", "slump", "slung",
  "slurp", "slush", "smack", "small", "smart", "smash", "smear", "smell", "smelt",
  "smile", "smirk", "smith", "smock", "smoke", "smoky", "snack", "snail", "snake",
  "snaky", "snaps", "snare", "snarl", "sneak", "sneer", "snide", "sniff", "snipe",
  "snore", "snort", "snout", "snowy", "soapy", "sober", "socks", "sodas", "softy",
  "soggy", "solar", "soled", "soles", "solid", "solos", "solve", "sonar", "sonic",
  "sorry", "sorts", "souls", "sound", "soups", "south", "space", "spade", "spans",
  "spare", "spark", "spasm", "spawn", "speak", "spear", "speck", "specs", "speed",
  "spell", "spelt", "spend", "spent", "spice", "spicy", "spied", "spies", "spike",
  "spiky", "spill", "spine", "spins", "spiny", "spire", "spite", "spits", "spoil",
  "spoke", "spoof", "spook", "spool", "spoon", "spore", "sport", "spots", "spout",
  "spray", "spree", "sprig", "spuds", "spurn", "spurt", "squad", "squat", "stack",
  "staff", "stage", "stags", "staid", "stain", "stair", "stake", "stale", "stalk",
  "stall", "stamp", "stand", "stare", "stark", "stars", "start", "stash", "state",
  "stave", "stead", "steak", "steal", "steam", "steed", "steel", "steep", "steer",
  "stems", "stern", "stews", "stick", "stiff", "still", "stilt", "sting", "stink",
  "stint", "stock", "stoic", "stoke", "stole", "stomp", "stone", "stony", "stood",
  "stool", "stoop", "stops", "store", "stork", "storm", "story", "stout", "stove",
  "strap", "straw", "stray", "strew", "strip", "strum", "strut", "study", "stuff",
  "stump", "stung", "stuns", "stunt", "style", "suave", "suite", "sulky", "sumac",
  "sunny", "super", "surge", "swamp", "swarm", "swath", "swear", "sweat", "sweep",
  "sweet", "swell", "swept", "swift", "swill", "swine", "swing", "swipe", "swirl",
  "swoop", "sword", "swore", "sworn", "swung", "synod", "syrup", "tabby", "table",
  "taboo", "tacit", "tacky", "taffy", "tails", "taint", "taken", "taker", "takes",
  "tales", "talks", "tally", "talon", "tamer", "tames", "tango", "tanks", "taped",
  "tapes", "tardy", "tarot", "tarts", "tasks", "taste", "tasty", "taunt", "taupe",
  "tawny", "taxed", "taxes", "teach", "teams", "tears", "tease", "techs", "teddy",
  "teens", "teeny", "teeth", "tempo", "temps", "tempt", "tenet", "tenon", "tenor",
  "tense", "tenth", "tents", "tepid", "terms", "terns", "terra", "terse", "tests",
  "thank", "thaws", "theft", "their", "theme", "there", "these", "theta", "thick",
  "thief", "thigh", "thing", "think", "third", "thong", "thorn", "those", "three",
  "threw", "throb", "throw", "thumb", "thump", "thyme", "tiara", "tibia", "ticks",
  "tides", "tiers", "tiger", "tight", "tiled", "tiler", "tiles", "tills", "tilts",
  "timed", "timer", "times", "timid", "tints", "tipsy", "tired", "tires", "titan",
  "title", "toads", "toast", "today", "togas", "token", "tombs", "tonal", "toned",
  "toner", "tones", "tonic", "tools", "tooth", "topaz", "topic", "torch", "torso",
  "total", "totem", "touch", "tough", "towel", "tower", "towns", "toxic", "toxin",
  "trace", "track", "tract", "trade", "trail", "train", "trait", "tramp", "traps",
  "trash", "trawl", "trays", "tread", "treat", "trees", "trend", "tress", "trial",
  "tribe", "trick", "tried", "tries", "trill", "tripe", "trips", "trite", "troll",
  "troop", "trope", "trout", "trove", "truce", "truck", "truer", "truly", "trump",
  "trunk", "trust", "truth", "tubas", "tubes", "tulip", "tuned", "tuner", "tunic",
  "turbo", "turns", "tutor", "twang", "tweak", "tweed", "tweet", "twice", "twill",
  "twine", "twins", "twirl", "twist", "typed", "types", "udder", "ulcer", "ultra",
  "umbra", "uncle", "uncut", "under", "undid", "undue", "unfit", "union", "unite",
  "units", "unity", "unlit", "untie", "until", "unwed", "unzip", "upper", "upset",
  "urban", "urged", "urges", "urine", "usage", "users", "usher", "using", "usual",
  "utile", "utter", "vague", "valet", "valid", "valor", "value", "valve", "vapid",
  "vapor", "vault", "veers", "vegan", "veils", "veins", "venom", "vents", "venue",
  "verbs", "verge", "verse", "verve", "vests", "vexed", "vexes", "vials", "vibes",
  "video", "views", "vigil", "villa", "vinyl", "viola", "viper", "viral", "virus",
  "visit", "visor", "vista", "vital", "vivid", "vixen", "vocal", "vodka", "vogue",
  "voice", "voles", "volts", "vomit", "voted", "voter", "votes", "vouch", "vowel",
  "wacky", "waded", "wader", "wafer", "waged", "wager", "wagon", "waist", "waits",
  "waive", "wakes", "walks", "walls", "waltz", "wands", "waned", "wanes", "wants",
  "wards", "wares", "warms", "warns", "warps", "warts", "waste", "watch", "water",
  "waved", "waver", "waves", "waxed", "waxen", "weans", "weary", "weave", "wedge",
  "weeds", "weedy", "weeks", "weigh", "weird", "welds", "wells", "welsh", "wench",
  "whack", "whale", "wharf", "wheat", "wheel", "where", "which", "whiff", "while",
  "whine", "whiny", "whirl", "whisk", "white", "whole", "whose", "widen", "wider",
  "widow", "width", "wield", "wilds", "wills", "wimpy", "wince", "winch", "winds",
  "wined", "wines", "wings", "winks", "wiped", "wiper", "wipes", "wired", "wires",
  "wisps", "witch", "wives", "woken", "woman", "women", "woods", "woody", "words",
  "wordy", "works", "world", "worms", "worry", "worse", "worst", "worth", "would",
  "wound", "woven", "wraps", "wrath", "wreak", "wreck", "wrest", "wring", "wrist",
  "write", "writs", "wrong", "wrote", "xenon", "xerox", "xylem", "yacht", "yanks",
  "yards", "yarns", "yawns", "yearn", "years", "yeast", "yield", "yodel", "yoked",
  "young", "yours", "youth", "yucca", "yummy", "zebra", "zesty", "zilch", "zippy",
  "zoned", "zones", "zooms",
];

function pronounceable(length: number, rng: () => number): string {
  const consonants = "bcdfghjklmnprstvwz";
  const vowels = "aeiou";
  let out = "";
  for (let i = 0; i < length; i++) {
    const set = i % 2 === 0 ? consonants : vowels;
    out += set[Math.floor(rng() * set.length)];
  }
  return out;
}

const BY_LENGTH: Map<number, string[]> = (() => {
  const map = new Map<number, string[]>();
  for (const word of WORD_BANK) {
    const group = map.get(word.length) ?? [];
    group.push(word);
    map.set(word.length, group);
  }
  return map;
})();

const LOREM: readonly string[] = [
  "lorem", "ipsum", "dolor", "sit", "amet", "consectetur", "adipiscing", "elit",
  "sed", "eiusmod", "tempor", "incididunt", "labore", "dolore", "magna", "aliqua",
  "enim", "minim", "veniam", "quis", "nostrud", "exercitation", "ullamco", "laboris",
  "nisi", "aliquip", "commodo", "consequat", "voluptate", "velit", "cillum", "fugiat",
  "nulla", "pariatur", "excepteur", "occaecat", "cupidatat", "proident", "culpa",
  "officia", "deserunt", "mollit", "anim", "laborum",
];

function pickSameLength(length: number, rng: () => number, mode: TemplateMode): string {
  if (mode === "lorem") {
    const group = LOREM.filter((word) => word.length === length);
    if (group.length > 0) return group[Math.floor(rng() * group.length)];
  } else {
    const group = BY_LENGTH.get(length);
    if (group && group.length > 0) return group[Math.floor(rng() * group.length)];
  }
  return pronounceable(length, rng);
}

function applyCase(source: string, replacement: string): string {
  if (source === source.toUpperCase() && /\p{Lu}/u.test(source)) {
    return replacement.toUpperCase();
  }
  if (
    source[0] === source[0]?.toUpperCase() &&
    source.slice(1) === source.slice(1).toLowerCase()
  ) {
    return replacement.charAt(0).toUpperCase() + replacement.slice(1);
  }
  return replacement;
}

function randomizeWord(
  word: string,
  rng: () => number,
  options: TemplateOptions,
): string {
  if (/\d/.test(word)) {
    if (!options.randomizeNumbers) return word;
    // Per-character: letters stay letters, digits stay digits — layout intact.
    return [...word]
      .map((ch) => {
        if (/\d/.test(ch)) return String(Math.floor(rng() * 10));
        if (/\p{L}/u.test(ch)) {
          const random = pronounceable(1, rng);
          return ch === ch.toUpperCase() ? random.toUpperCase() : random;
        }
        return ch;
      })
      .join("");
  }
  const replacement = pickSameLength(word.length, rng, options.mode);
  return applyCase(word, replacement);
}

const URL_EMAIL =
  /(?:https?:\/\/|www\.)[^\s<>"'）)\]}]+|[\w.+-]+@[\w-]+(?:\.[\w-]+)+/gi;

function urlRanges(text: string): { start: number; end: number }[] {
  const ranges: { start: number; end: number }[] = [];
  const re = new RegExp(URL_EMAIL.source, "gi");
  let match: RegExpExecArray | null;
  while ((match = re.exec(text)) !== null) {
    ranges.push({ start: match.index, end: match.index + match[0].length });
  }
  return ranges;
}

/**
 * Replaces every visible word with filter-safe random text of the same
 * length (or lorem ipsum), keeping case, punctuation, whitespace, URLs,
 * emails and app placeholder tokens ([username], {a,12}, (Aa,8)) intact.
 */
export function convertToTemplate(
  text: string,
  options: TemplateOptions,
): TemplateResult {
  const started = performance.now();
  const seed = options.seed ?? Math.floor(Math.random() * 2 ** 31);
  const rng = mulberry32(seed);
  const ranges = mergeRanges([
    ...findProtectedRanges(text),
    ...urlRanges(text),
  ]);

  let wordsReplaced = 0;
  let digitsReplaced = 0;

  const wordLike = /[\p{L}\p{N}][\p{L}\p{N}'’-]*/gu;
  let output = "";
  let last = 0;
  let match: RegExpExecArray | null;
  while ((match = wordLike.exec(text)) !== null) {
    const start = match.index;
    const end = start + match[0].length;
    const isProtected = ranges.some(
      (range) => range.start < end && range.end > start,
    );
    output += text.slice(last, start);
    if (isProtected) {
      output += match[0];
    } else {
      const before = match[0];
      const after = randomizeWord(before, rng, options);
      if (after !== before) {
        wordsReplaced += 1;
        if (/\d/.test(before) && options.randomizeNumbers) {
          digitsReplaced += [...before].filter((c) => /\d/.test(c)).length;
        }
      }
      output += after;
    }
    last = end;
  }
  output += text.slice(last);

  return {
    output,
    wordsReplaced,
    digitsReplaced,
    seed,
    ms: performance.now() - started,
  };
}
