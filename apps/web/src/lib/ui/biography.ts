import type { PersonProfile } from '../engine/dataset-views';

// Only use records in the reader's current edition. Missing links are not evidence
// that someone had no children, no partner, or no surviving relatives.
export function biographyFacts(profile: PersonProfile) {
	const { person, parents, spouses, children, siblings } = profile;
	const facts: { label: string; value: string }[] = [];
	if (person.isRedactedPlaceholder) return facts;
	function add(label: string, ...parts: (string | undefined)[]) {
		const value = parts.filter(Boolean).join(' · ');
		if (value) facts.push({ label, value });
	}
	add('Born', person.birth?.raw, profile.birthPlace?.canonicalName);
	if (!person.isLiving) add('Died', person.death?.raw, profile.deathPlace?.canonicalName);
	add('Occupation', person.occupation);
	for (const [label, links] of [['Parent', parents], ['Partner', spouses]] as const) {
		const names = links
			.filter(({ person: p }) => !p.isRedactedPlaceholder && p.displayName !== 'Unknown relative')
			.map(({ person: p }) => p.displayName);
		add(names.length > 1 ? label + 's' : label, names.join(' & '));
	}
	const family = [];
	if (children.length) family.push(children.length === 1 ? '1 child' : children.length + ' children');
	if (siblings.length) family.push(siblings.length === 1 ? '1 sibling' : siblings.length + ' siblings');
	add('In this tree', ...family);
	return facts;
}
