// Counts visits and a few presses in an Umami of our own. No cookies, nothing kept in the browser, and nobody who asks not
// to be tracked. The Caddyfile has the list of what may be counted, and passes on nothing else.
const HOME = "www.kurowire.com";
const CAMPAIGN = ["utm_source", "utm_medium", "utm_campaign"] as const;
const PLAIN = /^[a-z0-9._-]{1,64}$/u;
/** Links worth counting. The press folder's has its name here before the page has the link. */
const LINKS = [
	["github", 'a[href="https://github.com/pasevin/kurowire"]'],
	["guide", 'a[href$="/docs/guide.md"]'],
	["pi-docs", 'a[href^="https://docs.earendil.com/"]'],
	["press-kit", 'a[href*="kurowire-press"]'],
] as const;

export type Count = (event: string) => void;

const asksNotTo = () =>
	navigator.doNotTrack === "1" || (navigator as { globalPrivacyControl?: boolean }).globalPrivacyControl === true;

/** The campaign in the page's address. Anything else there stays here. */
function campaign(): URLSearchParams {
	const [here, kept] = [new URLSearchParams(location.search), new URLSearchParams()];
	for (const key of CAMPAIGN) {
		const value = here.get(key)?.toLowerCase() ?? "";
		if (PLAIN.test(value)) {
			kept.set(key, value);
		}
	}
	return kept;
}

/** The site that led here, without the page on it. */
function source(): string {
	const from = URL.canParse(document.referrer) ? new URL(document.referrer).hostname : "";
	return from === HOME ? "" : from;
}

/** Counts this visit once the page is seen. What it returns counts a press, each kind once for a visit to the page. */
export function insights(): Count {
	if (location.hostname !== HOME || navigator.webdriver || asksNotTo()) {
		return () => undefined;
	}
	const from = campaign();
	const send = (more: Readonly<Record<string, string>>) => {
		const query = new URLSearchParams([...from, ...Object.entries(more)]);
		// Whether it arrives is nothing the visitor should notice.
		fetch(`/api/insights?${query}`, { method: "POST", credentials: "omit", keepalive: true }).catch(() => undefined);
	};
	const counted = new Set<string>();
	const count: Count = (event) => {
		if (!counted.has(event)) {
			counted.add(event);
			send({ event });
		}
	};

	const visit = () => {
		if (document.visibilityState === "visible") {
			document.removeEventListener("visibilitychange", visit);
			const site = source();
			send(site === "" ? {} : { source: site });
		}
	};
	document.addEventListener("visibilitychange", visit);
	visit();

	document.addEventListener("click", ({ target }) => {
		const link = LINKS.find(([, selector]) => (target as Element).closest(selector) !== null);
		if (link !== undefined) {
			count(link[0]);
		}
	});
	return count;
}
