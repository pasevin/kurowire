// How an agent does, as a dot in its colour.

import styles from "../kurowire.module.css";

export const StatusDot = ({ tone }: { readonly tone: string }) => (
	<span aria-hidden="true" className={styles.dot} data-tone={tone} />
);
