import type { PublishedBundle } from '@found/core/schema';

/** Only interpret a parenthesis as a nickname when the source also lists
 * that exact variant. Keep the underlying archive and other annotations intact. */
export function familyNames(source: PublishedBundle) {
	const nicknames = new Map<string, string>();
	const labels = new Map<string, string>();
	const people = source.people.map(person => {
		if (person.isRedactedPlaceholder) return person;
		const nickname = person.nameVariants?.find(value =>
			value.length > 0 && person.displayName.includes('(' + value + ')')
		);
		if (!nickname) return person;
		const displayName = person.displayName.replace('(' + nickname + ')', () => nickname);
		nicknames.set(person.id, nickname);
		labels.set(person.id, displayName);
		return { ...person, displayName };
	});
	const mysteries = source.mysteries.map(m => ({
		...m, personName: labels.get(m.personId) ?? m.personName
	}));
	return { bundle: { ...source, people, mysteries }, nicknames };
}
