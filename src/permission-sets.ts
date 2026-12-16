import type { EnumMember, Program } from "@typespec/compiler";
import { getDoc, getNamespaceFullName, NoTarget } from "@typespec/compiler";
import {
	collectDeclaredPermissionSets,
	type PermissionSetTarget,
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

	for (const { coverage, name } of mutations) {
		if (coverage.kind !== "PermissionSet" && coverage.kind !== "Conflicting")
			continue;
		actionsBySet.get(coverage.permissionSet)?.push(name);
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
			.filter((mutation) => mutation.coverage.kind === "TlmOnly")
			.map((mutation) => mutation.name),
	};
}

export function validateCoverage(
	program: Program,
	mutations: MutatingOperation[],
	manifest: PermissionManifest,
): boolean {
	if (mutations.length === 0) return true;

	let valid = true;

	for (const mutation of mutations) {
		const { coverage } = mutation;
		if (coverage.kind !== "Conflicting") continue;
		valid = false;
		reportDiagnostic(program, {
			code: "conflicting-coverage",
			target: mutation.operation,
			format: {
				operation: mutation.name,
				verb: mutation.verb,
				path: mutation.path,
				permissionSet: `${coverage.permissionSet.enum.name}.${coverage.permissionSet.name}`,
				permissionSetSite: describeSite(coverage.permissionSetSite),
				tlmOnlySite: describeSite(coverage.tlmOnlySite),
			},
		});
	}

	const uncovered = mutations.filter(
		(mutation) => mutation.coverage.kind === "Uncovered",
	);

	if (manifest.permissionSets.length === 0) {
		if (uncovered.length === 0) return valid;
		reportDiagnostic(program, {
			code: "no-permission-sets",
			target: NoTarget,
			format: {
				service: manifest.service,
				count: String(uncovered.length),
			},
		});
		return false;
	}

	for (const mutation of uncovered) {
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
		const entry = manifest.permissionSets.find(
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

	const permissionSetByAction = new Map(
		manifest.permissionSets.flatMap((entry) =>
			entry.actions.map((action) => [action, entry.permissionSetId]),
		),
	);
	for (const mutation of mutations) {
		if (mutation.coverage.kind !== "TlmOnly") continue;
		const permissionSetId = permissionSetByAction.get(mutation.name);
		if (!permissionSetId) continue;
		valid = false;
		reportDiagnostic(program, {
			code: "conflicting-action-id",
			target: mutation.operation,
			format: {
				operation: mutation.name,
				namespace: mutation.namespaceName,
				permissionSet: permissionSetId,
			},
		});
	}

	return valid;
}

function describeSite(site: PermissionSetTarget): string {
	if (site.kind === "Operation") return `operation ${site.name}`;
	return `namespace ${getNamespaceFullName(site)}`;
}
