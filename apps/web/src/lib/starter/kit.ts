import { strToU8, zipSync } from 'fflate';
import guide from './README.md?raw';
import skill from '../../../../../skills/family-research/SKILL.md?raw';
import routes from '../../../../../skills/family-research/references/routes.json?raw';
import cases from '../../../../../skills/family-research/references/cases.md?raw';
import caseTool from '../../../../../skills/family-research/scripts/case.py?raw';
import pageTool from '../../../../../skills/family-research/scripts/page.py?raw';
import pressTool from '../../../../../skills/family-research/scripts/press.py?raw';
import tests from '../../../../../skills/family-research/scripts/test_research.py?raw';
import example from './example.ged?raw';

// Deliberately static. The browser never passes archive or session data into this kit.
export function downloadKit() {
	const bytes = zipSync({
		'README.md': strToU8(guide),
		'skills/family-research/SKILL.md': strToU8(skill),
		'skills/family-research/references/routes.json': strToU8(routes),
		'skills/family-research/references/cases.md': strToU8(cases),
		'skills/family-research/scripts/case.py': strToU8(caseTool),
		'skills/family-research/scripts/page.py': strToU8(pageTool),
		'skills/family-research/scripts/press.py': strToU8(pressTool),
		'skills/family-research/scripts/test_research.py': strToU8(tests),
		'example.ged': strToU8(example),
		'research-log.csv': strToU8('Date,Question,Region,Source ID,Collection,Search terms,Years covered,Status,Result or reason,Citation or locator,Origin ID,Confidence,Sharing permission,Next step\r\n')
	});
	const link = document.createElement('a');
	link.href = URL.createObjectURL(new Blob([new Uint8Array(bytes)], { type: 'application/zip' }));
	link.download = 'family-tree-starter.zip';
	link.click();
	setTimeout(() => URL.revokeObjectURL(link.href), 30000);
}
