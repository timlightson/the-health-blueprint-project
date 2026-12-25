import type { LabId } from "@/components/labs/labs-meta";

// ─── Learn — short cited articles that hand off to a Blueprint ───────────────
// These are the "full explanation" layer: an Instagram hook becomes a readable
// article, and the article ends by sending you into the interactive Blueprint.
// Everything here stays evidence-based with real citations.

export type ArticleKind = "Explainer" | "Myth" | "Research";

export interface ArticleBlock {
  h?: string; // optional subheading
  p: string;
}

export interface Article {
  slug: string;
  kind: ArticleKind;
  question: string; // the IG-style hook, e.g. "Why am I always tired?"
  title: string;
  dek: string; // one-line summary
  minutes: number;
  lab: LabId; // which Blueprint this hands off to
  blocks: ArticleBlock[];
  sources: { cite: string; url?: string }[];
}

export const ARTICLES: Article[] = [
  {
    slug: "why-am-i-always-tired",
    kind: "Explainer",
    question: "Why am I always tired?",
    title: "One bad night is a bad day. Five is something else.",
    dek: "Short nights add up, and the strangest part is that you stop noticing.",
    minutes: 4,
    lab: "sleep",
    blocks: [
      { p: "You got to bed late, and today is rough. That part makes sense. But why are you still tired on a day when last night was fine?" },
      { h: "Your body keeps a running tab.", p: "Sleep debt is the gap between the sleep you need and the sleep you get, added up over days. Teens need 8 to 10 hours. Miss two a night from Monday to Friday and you've skipped more than a full night by the weekend." },
      { h: "Sleeping in helps, but not all the way.", p: "Researchers put teens through a pretend school week: five short nights, then two long ones. Their attention got better over the weekend. It still didn't come all the way back." },
      { h: "Tired brains learn less and react more.", p: "After a night without sleep, people form weaker new memories the next day. In another study, the amygdala, the part of the brain that reacts to threats, responded more strongly to upsetting pictures. So the homework doesn't stick, and small things feel huge." },
      { h: "Being awake too long looks a lot like being drunk.", p: "In one study, people who had been awake for 17 hours did about as badly on a performance test as they did with a blood alcohol level of 0.05%. Tired and drunk aren't the same thing in your brain. The test scores just landed in the same place." },
      { h: "Start with the hour before bed.", p: "A regular bedtime does the most. After that, look at your screen. Hours of bright light in the evening can turn down melatonin, the signal that tells your body it's night. How much depends on the brightness, the timing, and you." },
    ],
    sources: [
      { cite: "Paruthi et al., J Clin Sleep Med 2016" },
      { cite: "Lo et al., SLEEP 2017", url: "https://pubmed.ncbi.nlm.nih.gov/28364507/" },
      { cite: "Yoo et al., Nat Neurosci 2007 (memory)", url: "https://pubmed.ncbi.nlm.nih.gov/17293859/" },
      { cite: "Yoo et al., Current Biology 2007 (amygdala)", url: "https://pubmed.ncbi.nlm.nih.gov/17956744/" },
      { cite: "Dawson & Reid, Nature 1997" },
      { cite: "Chang et al., PNAS 2015", url: "https://pubmed.ncbi.nlm.nih.gov/25535358/" },
    ],
  },
  {
    slug: "why-caffeine-keeps-you-up",
    kind: "Explainer",
    question: "Why is my afternoon coffee keeping me up?",
    title: "Half of it is still there at 8.",
    dek: "Caffeine leaves slowly, so a 3 PM drink can still be working when you're trying to sleep.",
    minutes: 3,
    lab: "caffeine",
    blocks: [
      { p: "The buzz from that 3 PM drink is long gone. So why are you staring at the ceiling at midnight?" },
      { h: "Caffeine doesn't give you energy.", p: "All day long, a molecule called adenosine builds up in your brain and makes you sleepier. Caffeine fits into the same receptors and blocks them. The sleepiness is still there. You just can't feel it yet." },
      { h: "It leaves in halves.", p: "Caffeine's half-life is about five hours in most healthy adults. Say you drink a 160 mg energy drink at 3 PM. Around 80 mg is left at 8 PM, and around 40 mg at 1 AM. That's more than a full cup of tea's worth at 8, and close to a can of soda at 1." },
      { h: "Your number might be different.", p: "Some people clear caffeine much faster or slower than that. Genes matter, and so do some medications, smoking and pregnancy." },
      { h: "Six hours before bed still counts.", p: "In one study, people took 400 mg of caffeine six hours before bed and slept measurably less. That's a big dose, more than two of those energy drinks. But it shows that late afternoon isn't automatically safe." },
    ],
    sources: [
      { cite: "Institute of Medicine, 2001", url: "https://www.ncbi.nlm.nih.gov/books/NBK223808/" },
      { cite: "Drake et al., J Clin Sleep Med 2013", url: "https://pubmed.ncbi.nlm.nih.gov/24235903/" },
      { cite: "American Academy of Pediatrics, 2011", url: "https://pubmed.ncbi.nlm.nih.gov/21624882/" },
    ],
  },
  {
    slug: "does-thirst-come-too-late",
    kind: "Myth",
    question: "Can I just drink when I feel thirsty?",
    title: "Most days, yes. Practice is different.",
    dek: "Thirst is good at its job until you're sweating hard.",
    minutes: 3,
    lab: "hydration",
    blocks: [
      { p: "People love to say that if you're thirsty, it's already too late. Is it?" },
      { h: "Thirst is better than its reputation.", p: "Your body tracks its water closely and makes you thirsty over fairly small changes. On a normal day at school, drinking when you want to drink works fine." },
      { h: "Hard exercise can outrun it.", p: "You can sweat out half a liter to 2 liters an hour. During exercise, people who drink only when they feel thirsty may not replace all of that. Heat makes it worse." },
      { h: "A small loss shows up in your mood first.", p: "In two studies, young adults lost about 1.5% of their body weight in water. For someone who weighs 140 pounds, that's about 2 pounds. Moods dropped and people felt more tired. Young men also slipped on some attention and memory tests. Young women mostly didn't." },
      { h: "So drink before practice, not just after.", p: "Show up hydrated, take the water breaks, and drink more on hot days. The rest of the time, trust your thirst." },
    ],
    sources: [
      { cite: "Ganio et al., Br J Nutr 2011", url: "https://pubmed.ncbi.nlm.nih.gov/21736786/" },
      { cite: "Armstrong et al., J Nutr 2012", url: "https://pubmed.ncbi.nlm.nih.gov/22190027/" },
      { cite: "Sawka et al., ACSM Position Stand 2007", url: "https://pubmed.ncbi.nlm.nih.gov/17277604/" },
      { cite: "Popkin et al., Nutr Rev 2010", url: "https://pubmed.ncbi.nlm.nih.gov/20646222/" },
    ],
  },
];

export const articleBySlug = (slug: string): Article | undefined => ARTICLES.find((a) => a.slug === slug);
export const articlesForLab = (lab: LabId): Article[] => ARTICLES.filter((a) => a.lab === lab);
