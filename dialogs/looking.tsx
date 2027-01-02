// What a daemon runs first, in the list and in the form: its command in plain sight, what came of it, a person's yes to one
// that an agent wrote, and a try that asks nobody.

import { Button, TextArea } from "@earendil-works/elanor-react";
import type { SessionId } from "@earendil-works/pi-roam/v1";
import { useConversationLocation } from "@earendil-works/pi-roam/v1/web/sessions";
import { type ReactNode, useState } from "react";
import { isWaiting, lookWords } from "../board/daemons.ts";
import shared from "../kurowire.module.css";
import { type Edit, useKurowire } from "../kurowire.ts";
import type { Daemon, Outcome } from "../shapes.ts";
import { clockAt } from "../time.ts";
import { Refusal, useCalls } from "./frame.tsx";
import styles from "./looking.module.css";

/** How the last look of `daemon` ended, or that one goes on; `undefined`: it hasn't, or its turn was left out. */
export function lookedWords(daemon: Daemon, agent: string): string | undefined {
	const { last, look } = daemon;
	if (look === undefined || isWaiting(daemon)) {
		return undefined;
	}
	if (look.since !== null) {
		return "looks now";
	}
	const words = lookWords(daemon, agent);
	return last === null || words === "" ? undefined : `looked at ${clockAt(last)}, ${words}`;
}

/** The same in a row of a phone, where its command and what went wrong are a press away. */
export function lineOnPhone(daemon: Daemon, line: ReactNode): ReactNode {
	const { look, last, outcome } = daemon;
	if (isWaiting(daemon)) {
		return "Waits for you to allow its command";
	}
	return outcome === "broke" && look?.since === null && last !== null ? (
		<span className={styles.wrong}>
			Went wrong at {clockAt(last)}: {look.error}
		</span>
	) : (
		line
	);
}

/** What is said once one has it look now. */
const CAME: Record<Outcome, string> = {
	none: "It was ended before it was through",
	sent: "Sent",
	skipped: "Left out",
	failed: "Its agent can't be reached. It is tried again",
	quiet: "Nothing new, so nobody was asked",
	same: "It said the same as before, so nobody was asked",
	broke: "Its command went wrong",
	stopped: "It was ended before it was through",
};
/** Has a daemon go now, and says what came of it. */
export const useRunNow = ({ id, look }: Daemon, agent: string) => {
	const { acts } = useKurowire();
	return async (edit: Edit, ctx: Parameters<Edit["runDaemon"]>[1]) => {
		const { came } = await edit.runDaemon({ id }, ctx);
		acts.say(look !== undefined && came === "sent" ? `It found something, and ${agent} was asked` : CAME[came]);
	};
};

/** The command of `daemon`, whole, what went wrong with it last, and the yes it waits for. */
export function Looks({ daemon }: { readonly daemon: Daemon }) {
	const { id, look, to } = daemon;
	const { data } = useKurowire();
	const { pending, error, run } = useCalls();
	if (look === undefined) {
		return null;
	}
	const { command, place, moved } = look;
	const agent = data.agents.find((each) => each.id === to)?.name ?? "its agent";
	const isNew = isWaiting(daemon);
	return (
		<div className={styles.looks}>
			{/* One that waits for a yes is read to its end. */}
			<pre className={isNew ? `${styles.command} ${styles.whole}` : styles.command} data-kurowire-command="">
				{command}
			</pre>
			{look.error === "" ? null : (
				<p className={styles.wrong} data-kurowire-look-error="">
					{look.error}
				</p>
			)}
			{isNew ? (
				<div className={styles.ask}>
					<span>
						{moved
							? `${agent} works somewhere else now, so this asks for your yes again.`
							: `Nobody has allowed this command for ${agent} yet.`}{" "}
						Once you allow it, it runs by itself in <b>{place.folder}</b>.
					</span>
					<Button
						data-kurowire-allow=""
						hierarchy="primary"
						onClick={() =>
							void run((edit, ctx) => edit.allowLook({ id, command, to, place }, ctx), { stay: true })
						}
						pending={pending}
					>
						Allow
					</Button>
				</div>
			) : null}
			<Refusal error={error} />
		</div>
	);
}

interface Tried {
	readonly of: string;
	readonly said: string;
	readonly more: number;
	readonly error: string;
}

/** The command a new daemon looks with first, if any, and what it says now. `to`: whom it asks, called `name`. */
export function LookField({
	to,
	name,
	value,
	onChange,
}: {
	readonly to: SessionId;
	readonly name: string;
	readonly value: string;
	readonly onChange: (value: string) => void;
}) {
	const { pending, error, run } = useCalls();
	const [tried, setTried] = useState<Tried>();
	const where = useConversationLocation(to, undefined);
	const command = value.trim();
	const of = `${to} ${command}`;
	const isNowhere = where.kind === "ready" && where.chosen === null;
	const onTry = () =>
		void run(
			async (edit, ctx) => {
				setTried(undefined);
				setTried({ of, ...(await edit.tryLook({ to, command }, ctx)) });
			},
			{ stay: true },
		);
	return (
		<div className={styles.field}>
			<TextArea
				aria-label="Look first"
				autoCapitalize="off"
				autoCorrect="off"
				className={styles.write ?? ""}
				data-kurowire-field="look"
				disabled={isNowhere}
				monospace={true}
				onValueChange={onChange}
				placeholder="Look first: a command (optional)"
				rows={1}
				spellCheck={false}
				value={value}
			/>
			<div className={styles.beside}>
				<small className={shared.muted}>
					{isNowhere
						? `${name} works in no folder, so there is nowhere to run a command.`
						: `Runs before the prompt. ${name} is asked only if it says something.`}
				</small>
				{command === "" || isNowhere ? null : (
					<Button hierarchy="secondary" onClick={onTry} pending={pending}>
						Try it
					</Button>
				)}
			</div>
			<div aria-live="polite" className={styles.tried} data-kurowire-tried="">
				{tried?.of === of && !pending ? <Says tried={tried} name={name} /> : null}
			</div>
			<Refusal error={error} />
		</div>
	);
}

/** What a try means for agent `name`. */
function verdict({ said, error }: Pick<Tried, "said" | "error">, name: string): string {
	if (error !== "") {
		return "It went wrong, so nobody would be asked:";
	}
	return said === "" ? "It said nothing, so nobody would be asked." : `It said this, so ${name} would be asked:`;
}

/** What a try came to. */
function Says({ tried: { said, more, error }, name }: { readonly tried: Tried; readonly name: string }) {
	return (
		<>
			<small className={shared.muted}>{verdict({ said, error }, name)}</small>
			{error === "" ? null : <p className={styles.wrong}>{error}</p>}
			{said === "" ? null : (
				<pre className={styles.command}>
					{said}
					{more === 0 ? null : `\n… and ${more} more letters, which ${name} isn't told`}
				</pre>
			)}
		</>
	);
}
