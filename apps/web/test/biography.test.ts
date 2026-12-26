import { expect, test } from 'bun:test';
import { createDemoBundle } from '@found/core';
import { getPersonProfile } from '../src/lib/engine/dataset-views';
import { biographyFacts } from '../src/lib/ui/biography';

test('biography highlights retain uncertainty and omit withheld people and missing facts', () => {
	const bundle = createDemoBundle();
	const profile = getPersonProfile(bundle, bundle.probandId)!;
	const person = { ...profile.person, isRedactedPlaceholder: false, isLiving: true,
		birth: { ...profile.person.birth!, raw: 'about 1900' }, occupation: 'Teacher' };
	const parent = { person, kind: 'biological_parent', epistemic: 'candidate' as const };
	const sparse = { ...profile, person, birthPlace: undefined, parents: [], spouses: [],
		siblings: [], children: [] };
	expect(biographyFacts({ ...sparse, parents: [{ ...parent, person: { ...person, isRedactedPlaceholder: true } }] }))
		.toEqual([{ label: 'Born', value: 'about 1900' }, { label: 'Occupation', value: 'Teacher' }]);
	expect(biographyFacts({ ...sparse, parents: [{ ...parent, person: { ...person, displayName: 'Unknown relative' } }] }))
		.toEqual(biographyFacts(sparse));
	expect(biographyFacts({ ...sparse, children: [parent] }).at(-1)?.value).toBe('1 child');
	expect(biographyFacts({ ...sparse, person: { ...person, isRedactedPlaceholder: true } })).toEqual([]);
});
