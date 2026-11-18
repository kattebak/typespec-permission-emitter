import type { PermissionSetEntry } from "./permission-sets.js";

export interface EmittedFile {
	fileName: string;
	content: string;
}

export function emitPolicyTemplate(entry: PermissionSetEntry): EmittedFile {
	const actions = entry.actions
		.map((action) => `    OpsFabric::Action::"${action}"`)
		.join(",\n");

	return {
		fileName: entry.policyTemplate,
		content: `permit (
  principal in ?principal,
  action in [
${actions}
  ],
  resource == OpsFabric::Type::"Mutation"
);
`,
	};
}
