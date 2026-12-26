// What the page is about, for those who read pages by the million: structured data in the words of schema.org.
import { sure } from "../../sure.ts";
import { text } from "./markdown.ts";

const SOURCE = "https://github.com/pasevin/kurowire";
const LICENSE = "https://opensource.org/license/mit";
const AUTHOR = { "@type": "Person", name: "Aleksandr Pasevin", url: "https://github.com/pasevin" };
const ABOUT = /<meta name="description" content="(?<about>[^"]+)"/u;
const QUESTION = /<details><summary>(?<question>[^<]+)<\/summary><p>(?<answer>.+?)<\/p><\/details>/gu;

export interface Brand {
	readonly name: string;
	readonly url: string;
}
/** The film, as others may show it. */
export interface Film {
	readonly name: string;
	readonly description: string;
	readonly thumbnailUrl: string;
	readonly contentUrl: string;
	readonly uploadDate: string;
	readonly duration: string;
}

/** What `page` says of itself, with its questions and their answers. */
export const factsOf = (page: string, { name, url }: Brand, version: string, film: Film) => ({
	"@context": "https://schema.org",
	"@graph": [
		{ "@type": "WebSite", name, url, inLanguage: "en" },
		{
			"@type": "SoftwareApplication",
			name,
			description: sure(ABOUT.exec(page)?.groups?.about),
			url,
			image: `${url}press/social-card.png`,
			applicationCategory: "DeveloperApplication",
			operatingSystem: "macOS, Linux",
			softwareVersion: version,
			softwareRequirements: "Pi Roam 1.10 or newer",
			installUrl: `${url}#start`,
			license: LICENSE,
			isAccessibleForFree: true,
			offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
			author: AUTHOR,
			sameAs: [SOURCE],
		},
		{
			"@type": "SoftwareSourceCode",
			name,
			codeRepository: SOURCE,
			programmingLanguage: "TypeScript",
			license: LICENSE,
			author: AUTHOR,
		},
		{ "@type": "VideoObject", ...film },
		{
			"@type": "FAQPage",
			mainEntity: [...page.matchAll(QUESTION)].map(([, question, answer]) => ({
				"@type": "Question",
				name: question,
				acceptedAnswer: { "@type": "Answer", text: text(sure(answer)) },
			})),
		},
	],
});
