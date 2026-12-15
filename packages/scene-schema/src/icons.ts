// The icon names the AI may use. Each maps to a Phosphor icon (MIT) in @yap/components.
// Keep this list curated: a short list keeps the Gemini prompt small and the look consistent.
export const ICON_NAMES = [
  // Nature, earth and weather
  "Drop", "DropHalf", "Sun", "Cloud", "CloudRain", "CloudSnow", "CloudLightning", "CloudSun",
  "Waves", "Mountains", "Island", "Thermometer", "ThermometerHot", "ThermometerCold", "Wind",
  "Snowflake", "Tornado", "Rainbow", "Umbrella", "Plant", "Tree", "Leaf", "Flower", "Cactus",
  "Globe", "GlobeHemisphereEast", "Moon", "Star", "Planet", "Fire", "Flame", "Campfire",
  // Science and health
  "Atom", "Flask", "TestTube", "Microscope", "Dna", "Virus", "Magnet", "Lightning", "Waveform",
  "Heart", "Heartbeat", "Brain", "Eye", "Ear", "Hand", "Tooth", "Bone", "Pill", "FirstAid",
  "Syringe", "Stethoscope", "Bandaids",
  // Animals and food
  "Fish", "Bird", "Bug", "Butterfly", "Cow", "Dog", "Cat", "Shrimp", "Bread", "Carrot", "Egg",
  "Grains", "Orange", "Coffee",
  // Learning and ideas
  "Lightbulb", "Book", "BookOpen", "GraduationCap", "Student", "Chalkboard", "Pencil", "Notebook",
  "MagnifyingGlass", "Question", "Info", "Sparkle", "Target", "Trophy", "Medal", "Crown", "Flag",
  // Maths and data
  "Calculator", "ChartBar", "ChartLine", "ChartPie", "Graph", "Function", "MathOperations",
  "Sigma", "Percent", "Infinity", "Ruler", "Shapes", "Cube", "Triangle", "Circle", "Square",
  "Hexagon",
  // Time
  "Clock", "Hourglass", "Timer", "Calendar",
  // Money and society
  "Coins", "CurrencyInr", "Bank", "Storefront", "ShoppingCart", "TrendUp", "TrendDown",
  "Scales", "Gavel", "Handshake", "Users", "User", "House", "Buildings", "Factory",
  // Tech and tools
  "Gear", "Wrench", "Hammer", "Code", "Cpu", "Database", "Robot", "DeviceMobile", "Desktop",
  "WifiHigh", "Plug", "BatteryCharging", "Rocket",
  // Travel
  "Bicycle", "Car", "Bus", "Truck", "Train", "Airplane", "Boat", "Anchor", "MapPin", "Compass",
  "Footprints",
  // Status and misc
  "CheckCircle", "XCircle", "Warning", "ShieldCheck", "Lock", "Key", "Recycle", "Trash",
  "ArrowsClockwise", "ChatCircle", "Megaphone", "Envelope", "Camera", "MusicNote", "PaintBrush",
  "Smiley", "Basketball", "SoccerBall", "Barbell", "Tent",
] as const;

export type IconName = (typeof ICON_NAMES)[number];
