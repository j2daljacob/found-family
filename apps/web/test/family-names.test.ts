import { expect, test } from 'bun:test';
import { createDemoBundle } from '@found/core';
import { familyNames } from '../src/lib/ui/family-names';

test('reader names sort by letters and preserve the original record and other annotations', () => {
	const demo = createDemoBundle();
	const names = ['(Tess) Green', 'Alice Lane', 'Robert (Bob) Wood', 'Sam (Smith) Young'];
	const people = names.map((displayName, i) => ({
		...demo.people[i]!, displayName, isRedactedPlaceholder: false,
		nameVariants: ['Tess', 'Bob']
	}));
	const { bundle, nicknames } = familyNames({ ...demo, people });
	expect(bundle.people.map(p => p.displayName).sort()).toEqual([
		'Alice Lane', 'Robert Bob Wood', 'Sam (Smith) Young', 'Tess Green'
	]);
	expect(nicknames.get(people[0]!.id)).toBe('Tess');
	expect(nicknames.size).toBe(2);
	expect(people.map(p => p.displayName)).toEqual(names);
});
