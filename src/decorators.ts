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

function coverageSites(operation: Operation): PermissionSetTarget[] {
	const sites: PermissionSetTarget[] = [operation];
	let scope: Namespace | undefined =
		operation.interface?.namespace ?? operation.namespace;
	while (scope) {
		sites.push(scope);
		scope = scope.namespace;
	}
	return sites;
}

function findPermissionSetSite(
	program: Program,
	operation: Operation,
): PermissionSetTarget | undefined {
	return coverageSites(operation).find((site) =>
		getPermissionSet(program, site),
	);
}

export function resolvePermissionSet(
	program: Program,
	operation: Operation,
): EnumMember | undefined {
	const site = findPermissionSetSite(program, operation);
	return site && getPermissionSet(program, site);
}

export function $tlmOnly(
	context: DecoratorContext,
	target: PermissionSetTarget,
): void {
	context.program.stateSet(StateKeys.tlmOnly).add(target);
}

export type OperationCoverage =
	| {
			kind: "PermissionSet";
			permissionSet: EnumMember;
			permissionSetSite: PermissionSetTarget;
	  }
	| { kind: "TlmOnly"; tlmOnlySite: PermissionSetTarget }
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
	const sites = coverageSites(operation);
	const tlmOnlySite = sites.find((site) => marked.has(site));
	const permissionSetSite = findPermissionSetSite(program, operation);
	const permissionSet =
		permissionSetSite && getPermissionSet(program, permissionSetSite);

	if (permissionSetSite && permissionSet && tlmOnlySite) {
		return {
			kind: "Conflicting",
			permissionSet,
			permissionSetSite,
			tlmOnlySite,
		};
	}
	if (permissionSetSite && permissionSet) {
		return { kind: "PermissionSet", permissionSet, permissionSetSite };
	}
	if (tlmOnlySite) return { kind: "TlmOnly", tlmOnlySite };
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
