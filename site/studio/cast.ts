// Who is in the films, on which models, and the project they work on.

/** The models, by id and name; what they say is written in the scenes all the same. */
export const MODELS = {
	"claude-opus-5-6": "Claude Opus 5.6",
	"claude-sonnet-5-6": "Claude Sonnet 5.6",
	"claude-haiku-5-5": "Claude Haiku 5.5",
	"gpt-6.2-sol": "GPT 6.2 Sol",
	"gemini-4-neon": "Gemini 4 Neon",
	"grok-4.7": "Grok 4.7",
	"deepseek-v4.1-flash": "DeepSeek V4.1 Flash",
	"mistral-large-4": "Mistral Large 4",
} as const;
/** Who runs on what, the same in every film: whoever checks another's work does so on another maker's model. */
const CREW: Readonly<Record<keyof typeof MODELS, readonly string[]>> = {
	"claude-opus-5-6": ["Nova", "Rook", "Vera", "Echo"],
	"claude-sonnet-5-6": ["Kaito", "Juno", "Milo", "Ren", "Quill", "Zuri"],
	"claude-haiku-5-5": ["Wren"],
	"gpt-6.2-sol": ["Iris", "Sable", "Noor", "Orin", "Koda"],
	"gemini-4-neon": ["Mika", "Lyra", "Suki", "Cleo", "Haru"],
	"grok-4.7": ["Onyx"],
	"deepseek-v4.1-flash": ["Dex", "Vex", "Jax", "Bram"],
	"mistral-large-4": ["Ash"],
};
/** The model agent `name` runs on. */
export const runsOn = (name: string): string =>
	Object.entries(CREW).find(([, names]) => names.includes(name))?.[0] ?? "claude-sonnet-5-6";

/** The project the agents work on: a small shop whose checks take as long as a scene wants. */
export const PROJECT = {
	name: "Nightmarket",
	runsOn,
	files: {
		"package.json": `${JSON.stringify({ name: "nightmarket", type: "module", scripts: { test: "node test/run.js" } }, null, "\t")}\n`,
		"test/run.js": `// Runs the suites named, "login:2" for two seconds.
const suites = process.argv.slice(2).map((each) => each.split(":"));
let passed = 0;
for (const [name, seconds] of suites) {
	await new Promise((done) => setTimeout(done, Number(seconds ?? 1) * 1000));
	passed += name.length + 5;
}
console.log(\`\${passed} passed, 0 failed\`);
`,
		// What somebody without a project of code looks things up with, for as long as a scene wants.
		query: 'sleep "$2"; echo "$1: found"\n',
		"src/shop.js": "export const cart = [];\n\nexport function add(item) {\n\tcart.push(item);\n}\n",
		"README.md": "# Nightmarket\n\nA shop that opens after dark.\n",
	},
};
