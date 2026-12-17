import { createTypeSpecLibrary, paramMessage } from "@typespec/compiler";

export interface PermissionEmitterOptions {
	"package-name"?: string;
	"package-version"?: string;
}

export const $lib = createTypeSpecLibrary({
	name: "@kattebak/typespec-permission-emitter",
	diagnostics: {
		"empty-permission-set": {
			severity: "error",
			messages: {
				default: paramMessage`permission set ${"permissionSet"} covers no mutating operation, so its policy template would permit an empty action list. Apply @permissionSet(${"permissionSet"}) to a namespace or an operation with a POST, PUT, PATCH or DELETE, or drop the member.`,
			},
		},
		"conflicting-action-id": {
			severity: "error",
			messages: {
				default: paramMessage`operation ${"operation"} in namespace ${"namespace"} carries no @permissionSet but emits Cedar action ${"operation"}, which permission set ${"permissionSet"} grants. Cedar keys an action by operation name, so a grant of that set also permits this operation. Rename one of the two operations.`,
			},
		},
	},
	state: {
		permissionSet: {
			description:
				"Permission set a namespace or operation belongs to — the enum member whose name is the permission set id",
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
