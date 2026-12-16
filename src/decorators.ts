import type {
	DecoratorContext,
	EnumMember,
	Namespace,
	Operation,
	Program,
} from "@typespec/compiler";
import { StateKeys } from "./lib.js";

export const namespace = "Kattebak.Permissions";

export type PermissionSetTarget = Namespace | Operation;

export function $permissionSet(
	context: DecoratorContext,
	target: PermissionSetTarget,
	permission: EnumMember,
): void {
	context.program
		.stateMap(StateKeys.permissionSet)
		.set(target, permission as unknown as object);
}

export function getPermissionSet(
	program: Program,
	target: PermissionSetTarget,
): EnumMember | undefined {
	return program.stateMap(StateKeys.permissionSet).get(target) as
		| EnumMember
		| undefined;
}

export function resolvePermissionSet(
	program: Program,
	operation: Operation,
): EnumMember | undefined {
	const coverage = resolveOperationCoverage(program, operation);
	if (coverage.kind === "PermissionSet" || coverage.kind === "Conflicting") {
		return coverage.permissionSet;
	}
	return undefined;
}

export function $tlmOnly(
	context: DecoratorContext,
	target: PermissionSetTarget,
): void {
	context.program.stateSet(StateKeys.tlmOnly).add(target);
}

export type OperationCoverage =
	| { kind: "PermissionSet"; permissionSet: EnumMember }
	| { kind: "TlmOnly" }
	| {
			kind: "Conflicting";
			permissionSet: EnumMember;
			permissionSetSite: PermissionSetTarget;
			tlmOnlySite: PermissionSetTarget;
	  }
	| { kind: "Uncovered" };

export function resolveOperationCoverage(
	program: Program,
	operation: Operation,
): OperationCoverage {
	const marked = program.stateSet(StateKeys.tlmOnly);
	let permissionSet: EnumMember | undefined;
	let permissionSetSite: PermissionSetTarget | undefined;
	let tlmOnlySite: PermissionSetTarget | undefined;

	let site: PermissionSetTarget | undefined = operation;
	while (site && !(permissionSet && tlmOnlySite)) {
		if (!permissionSet) {
			permissionSet = getPermissionSet(program, site);
			if (permissionSet) permissionSetSite = site;
		}
		if (!tlmOnlySite && marked.has(site)) tlmOnlySite = site;
		site =
			site.kind === "Operation"
				? (site.interface?.namespace ?? site.namespace)
				: site.namespace;
	}

	if (permissionSet && permissionSetSite && tlmOnlySite) {
		return {
			kind: "Conflicting",
			permissionSet,
			permissionSetSite,
			tlmOnlySite,
		};
	}
	if (permissionSet) return { kind: "PermissionSet", permissionSet };
	if (tlmOnlySite) return { kind: "TlmOnly" };
	return { kind: "Uncovered" };
}

export function collectDeclaredPermissionSets(program: Program): EnumMember[] {
	const members = new Set<EnumMember>();
	for (const value of program.stateMap(StateKeys.permissionSet).values()) {
		members.add(value as EnumMember);
	}
	return [...members].sort(comparePermissionSets);
}

function comparePermissionSets(a: EnumMember, b: EnumMember): number {
	if (a.enum !== b.enum) return a.enum.name.localeCompare(b.enum.name);
	const order = [...a.enum.members.keys()];
	return order.indexOf(a.name) - order.indexOf(b.name);
}
