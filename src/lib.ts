import { createTypeSpecLibrary, paramMessage } from "@typespec/compiler";

export interface PermissionEmitterOptions {
	"package-name"?: string;
	"package-version"?: string;
}

export const $lib = createTypeSpecLibrary({
	name: "@kattebak/typespec-permission-emitter",
	diagnostics: {
		"uncovered-mutation": {
			severity: "error",
			messages: {
				default: paramMessage`operation ${"operation"} (${"verb"} ${"path"}) carries no @permissionSet. Add @permissionSet to the operation or to namespace ${"namespace"}.`,
			},
		},
		"no-permission-sets": {
			severity: "error",
			messages: {
				default: paramMessage`service "${"service"}" declares ${"count"} mutating operations and no @permissionSet, so the emit would ship a package granting nothing. Declare a permission set enum and apply a member of it to every namespace holding a mutating operation.`,
			},
		},
		"empty-permission-set": {
			severity: "error",
			messages: {
				default: paramMessage`permission set ${"permissionSet"} covers no mutating operation, so its policy template would permit an empty action list. Apply @permissionSet(${"permissionSet"}) to a namespace or an operation with a POST, PUT, PATCH or DELETE, or drop the member.`,
			},
		},
		"conflicting-coverage": {
			severity: "error",
			messages: {
				default: paramMessage`operation ${"operation"} (${"verb"} ${"path"}) is covered by permission set ${"permissionSet"} (from ${"permissionSetSite"}) and by @tlmOnly (from ${"tlmOnlySite"}). Remove one: a TLM-only operation belongs to no permission set.`,
			},
		},
	},
	state: {
		permissionSet: {
			description:
				"Permission set a namespace or operation belongs to — the enum member whose name is the permission set id",
		},
		tlmOnly: {
			description:
				"Namespace or operation that only the TLM writes, so it belongs to no permission set",
		},
	},
	emitter: {
		options: {
			type: "object",
			additionalProperties: false,
			properties: {
				"package-name": { type: "string", nullable: true },
				"package-version": { type: "string", nullable: true },
			},
			required: [],
		},
	},
});

export const {
	reportDiagnostic,
	createDiagnostic,
	stateKeys: StateKeys,
} = $lib;
