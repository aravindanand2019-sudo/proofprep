// Speaking practice topics (Daily Practice → Speaking). Read directly by the server; not seeded
// into Firestore. kind decides the structure P8 expects: behavioral → STAR, others → claim-reason-example.
export type SpeakingTopic = {
  id: string;
  text: string;
  kind: "behavioral" | "technical" | "opinion";
  targetDurationSec: number;
  /** A short hint shown before recording. */
  hint: string;
};

export const speakingTopics: SpeakingTopic[] = [
  // Self-introduction and HR
  { id: "sp-intro", kind: "behavioral", targetDurationSec: 90, text: "Introduce yourself as you would at the start of a campus interview.", hint: "Who you are, what you've built, what you want next. Skip your 10th marks." },
  { id: "sp-why-hire", kind: "opinion", targetDurationSec: 60, text: "Why should we hire you over other candidates from your college?", hint: "One clear claim, a reason, and proof from a project or result." },
  { id: "sp-strength", kind: "behavioral", targetDurationSec: 90, text: "What is your biggest strength? Give one real example.", hint: "Name the strength, then tell the story that shows it." },
  { id: "sp-weakness", kind: "behavioral", targetDurationSec: 90, text: "Tell me about a weakness and what you are doing about it.", hint: "A real weakness plus the concrete steps you are taking." },
  { id: "sp-failure", kind: "behavioral", targetDurationSec: 120, text: "Describe a time something you built or planned failed. What did you learn?", hint: "Situation, what went wrong, what you did, what changed after." },
  { id: "sp-leadership", kind: "behavioral", targetDurationSec: 120, text: "Tell me about a time you led a team, a club event or a project.", hint: "Your role, the challenge, your actions, the result." },
  { id: "sp-five-years", kind: "opinion", targetDurationSec: 60, text: "Where do you see yourself in five years?", hint: "Be specific about skills and responsibility, not job titles." },
  // Technical explanation
  { id: "sp-project", kind: "technical", targetDurationSec: 120, text: "Explain your best project to a non-technical interviewer.", hint: "The problem, how it works in plain words, and the impact." },
  { id: "sp-oops", kind: "technical", targetDurationSec: 90, text: "Explain object-oriented programming with a real-world example.", hint: "Define it, why it helps, then one example such as a bank account." },
  { id: "sp-dbms", kind: "technical", targetDurationSec: 90, text: "What happens, step by step, when you type a URL into a browser and press Enter?", hint: "DNS, TCP/TLS, HTTP request, server, response, rendering." },
  { id: "sp-ai-explain", kind: "technical", targetDurationSec: 90, text: "Explain how a large language model like ChatGPT generates an answer, in simple words.", hint: "Training on text, predicting the next token, and its limits." },
  { id: "sp-cloud", kind: "technical", targetDurationSec: 90, text: "Explain cloud computing to your grandparents.", hint: "An analogy first, then one real benefit." },
  // Just-a-minute / opinion (common in GD and HR rounds)
  { id: "sp-ai-jobs", kind: "opinion", targetDurationSec: 60, text: "Will AI take away software jobs in India? Take a side.", hint: "Pick a side in the first sentence; support it with one example." },
  { id: "sp-online-edu", kind: "opinion", targetDurationSec: 60, text: "Is online learning better than classroom learning for engineering?", hint: "Claim, reason, example. Address one counter-point." },
  { id: "sp-startup", kind: "opinion", targetDurationSec: 60, text: "Startup or a big company for your first job? Why?", hint: "State your choice and back it with a reason that fits you." },
  { id: "sp-social-media", kind: "opinion", targetDurationSec: 60, text: "Does social media do more harm than good for students?", hint: "Clear stance, one strong reason, one concrete example." },
  { id: "sp-ev", kind: "opinion", targetDurationSec: 60, text: "Should India move fully to electric vehicles by 2035?", hint: "Take a position; mention one practical challenge." },
  { id: "sp-wfh", kind: "opinion", targetDurationSec: 60, text: "Work from home or work from office for freshers?", hint: "Think about learning speed and mentorship." },
  { id: "sp-tamil-tech", kind: "opinion", targetDurationSec: 60, text: "How can Tamil Nadu become India's next big technology hub?", hint: "One idea, why it would work, an example from another region." },
  { id: "sp-hobby", kind: "behavioral", targetDurationSec: 60, text: "Talk about a hobby and what it has taught you that helps at work.", hint: "Keep it real; connect it to one work skill." },
];
