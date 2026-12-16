import type { EnumMember, Program } from "@typespec/compiler";
import { getDoc, NoTarget } from "@typespec/compiler";
import {
	collectDeclaredPermissionSets,
	isTlmOnly,
	resolvePermissionSet,
} from "./decorators.js";
import { type PermissionEmitterOptions, reportDiagnostic } from "./lib.js";
import type { MutatingOperation } from "./mutations.js";

export interface PermissionSetEntry {
	permissionSetId: string;
	description: string;
	actions: string[];
	policyTemplate: string;
}

export interface PermissionManifest {
	service: string;
	permissionSets: PermissionSetEntry[];
	tlmOnlyActions: string[];
}

export function templatePath(permissionSetId: string): string {
	return `templates/${permissionSetId}.cedar`;
}

export function resolveServiceName(
	options: PermissionEmitterOptions,
	emitterOutputDir: string,
): string {
	const source = options["package-name"] ?? emitterOutputDir;
	const base = source.split("/").filter(Boolean).pop() ?? source;
	return base.replace(/-permissions$/, "");
}

export function resolveCoverage(
	program: Program,
	mutations: MutatingOperation[],
	options: PermissionEmitterOptions,
	emitterOutputDir: string,
): PermissionManifest {
	const declared = collectDeclaredPermissionSets(program);
	const actionsBySet = new Map<EnumMember, string[]>(
		declared.map((member) => [member, []]),
	);

	for (const mutation of mutations) {
		const member = resolvePermissionSet(program, mutation.operation);
		if (!member) continue;
		const actions = actionsBySet.get(member);
		if (actions) {
			actions.push(mutation.name);
			continue;
		}
		actionsBySet.set(member, [mutation.name]);
	}

	return {
		service: resolveServiceName(options, emitterOutputDir),
		permissionSets: declared.map((member) => ({
			permissionSetId: member.name,
			description: getDoc(program, member) ?? "",
			actions: actionsBySet.get(member) ?? [],
			policyTemplate: templatePath(member.name),
		})),
		tlmOnlyActions: mutations
			.filter((mutation) => isTlmOnly(program, mutation.operation))
			.map((mutation) => mutation.name),
	};
}

export function validateCoverage(
	program: Program,
	mutations: MutatingOperation[],
	coverage: PermissionManifest,
): boolean {
	if (mutations.length === 0) return true;

	let valid = true;

	for (const mutation of mutations) {
		if (!isTlmOnly(program, mutation.operation)) continue;
		const member = resolvePermissionSet(program, mutation.operation);
		if (!member) continue;
		valid = false;
		reportDiagnostic(program, {
			code: "conflicting-coverage",
			target: mutation.operation,
			format: {
				operation: mutation.name,
				verb: mutation.verb,
				path: mutation.path,
				permissionSet: `${member.enum.name}.${member.name}`,
			},
		});
	}

	const permissionSetMutations = mutations.filter(
		(mutation) => !isTlmOnly(program, mutation.operation),
	);

	if (coverage.permissionSets.length === 0) {
		if (permissionSetMutations.length === 0) return valid;
		reportDiagnostic(program, {
			code: "no-permission-sets",
			target: NoTarget,
			format: {
				service: coverage.service,
				count: String(permissionSetMutations.length),
			},
		});
		return false;
	}

	for (const mutation of permissionSetMutations) {
		if (resolvePermissionSet(program, mutation.operation)) continue;
		valid = false;
		reportDiagnostic(program, {
			code: "uncovered-mutation",
			target: mutation.operation,
			format: {
				operation: mutation.name,
				verb: mutation.verb,
				path: mutation.path,
				namespace: mutation.namespaceName,
			},
		});
	}

	for (const member of collectDeclaredPermissionSets(program)) {
		const entry = coverage.permissionSets.find(
			(candidate) => candidate.permissionSetId === member.name,
		);
		if (entry && entry.actions.length > 0) continue;
		valid = false;
		reportDiagnostic(program, {
			code: "empty-permission-set",
			target: member,
			format: { permissionSet: `${member.enum.name}.${member.name}` },
		});
	}

	return valid;
}
