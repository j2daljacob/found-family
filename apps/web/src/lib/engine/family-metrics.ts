import type { PublicPerson, PublishedBundle, Relationship, ReviewBasis, SourceRecord } from '@found/core/schema';

export const basisLabel: Record<ReviewBasis, string> = {
	original_record: 'Original record', parish_transcription: 'Parish transcription',
	secondary_compilation: 'Family history', indirect_records: 'Indirect records',
	family_memory: 'Family account', provisional_reading: 'Provisional reading'
};

export function familyEdition(bundle: PublishedBundle) {
	return bundle.projectionMode === 'family-passcode';
}

/** Count filled fields, not mentions. Never award points for identifying a living person's death. */
export function profileMetrics(person: PublicPerson, bundle: PublishedBundle, sources: SourceRecord[]) {
	const fields = [
		['Name', !!person.displayName.trim() && person.displayName !== 'Unknown relative'],
		['Birth date', !!person.birth?.raw.trim()], ['Birthplace', !!person.birthPlaceId],
		['Biography', !!person.summary?.trim()],
		['Family link', bundle.relationships.some(r => r.fromId === person.id || r.toId === person.id)],
		['Source', sources.length > 0]
	] as const;
	const checks: (readonly [string, boolean])[] = [...fields];
	if (!person.isLiving) checks.push(['Death date', !!person.death?.raw.trim()], ['Death place', !!person.deathPlaceId]);
	const missing = checks.filter(([,has]) => !has).map(([name]) => name);
	const total = checks.length;
	const filled = total - missing.length;
	const score = Math.round(100 * filled / total);
	// Only fully populated profiles get the fifth bar.
	const bars = Math.min(5, Math.max(1, Math.floor(5 * filled / total))) as 1 | 2 | 3 | 4 | 5;
	const tiers = new Set(sources.map(s => s.tier));
	const quality = tiers.has('direct') ? 'Direct' : tiers.has('secondary') ? 'Document'
		: tiers.has('interpretation') ? 'Account' : tiers.has('inference') ? 'Lead' : 'No source';
	return { filled, total, missing, score, bars, quality };
}

export function reviewedGrade(link?: Relationship) {
	return link?.reviewBasis && link.sourceIds?.length ? link.epistemic : undefined;
}

/** Match the actual parent and child. Never substitute another link sharing one of the people. */
export function parentLink(bundle: PublishedBundle, parent: string, child: string) {
	return bundle.relationships.find(r => r.fromId === parent && r.toId === child &&
		r.kind !== 'partner' && r.kind !== 'spouse');
}
