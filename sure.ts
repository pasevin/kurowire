/** What has to be there by how the code around it is made. If it isn't, that is a mistake here, and it says so at once. */
export function sure<T>(value: T): NonNullable<T> {
	if (value === null || value === undefined) {
		throw new Error("Kurowire: something that should be here is missing.");
	}
	return value;
}
