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
	const own = getPermissionSet(program, operation);
	if (own) return own;

	let scope: Namespace | undefined =
		operation.interface?.namespace ?? operation.namespace;
	while (scope) {
		const declared = getPermissionSet(program, scope);
		if (declared) return declared;
		scope = scope.namespace;
	}

	return undefined;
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
