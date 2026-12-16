import type { Namespace, Operation, Program } from "@typespec/compiler";
import {
	getLocationContext,
	getNamespaceFullName,
	listOperationsIn,
} from "@typespec/compiler";
import { getHttpOperation } from "@typespec/http";
import {
	type OperationCoverage,
	resolveOperationCoverage,
} from "./decorators.js";

const MUTATING_VERBS = new Set(["post", "put", "patch", "delete"]);

export interface MutatingOperation {
	operation: Operation;
	name: string;
	verb: string;
	path: string;
	namespaceName: string;
	coverage: OperationCoverage;
}

export function isMutatingVerb(verb: string): boolean {
	return MUTATING_VERBS.has(verb.toLowerCase());
}

export function collectMutatingOperations(
	program: Program,
	root: Namespace,
): MutatingOperation[] {
	const mutations: MutatingOperation[] = [];

	for (const operation of listOperationsIn(root)) {
		if (getLocationContext(program, operation).type !== "project") continue;
		if (operation.node?.templateParameters.length) continue;

		const [httpOperation] = getHttpOperation(program, operation);
		if (!isMutatingVerb(httpOperation.verb)) continue;

		mutations.push({
			operation,
			name: operation.name,
			verb: httpOperation.verb.toUpperCase(),
			path: httpOperation.path,
			namespaceName: enclosingNamespaceName(operation),
			coverage: resolveOperationCoverage(program, operation),
		});
	}

	return mutations;
}

function enclosingNamespaceName(operation: Operation): string {
	const scope = operation.interface?.namespace ?? operation.namespace;
	if (!scope) return "(global)";
	const fullName = getNamespaceFullName(scope);
	return fullName === "" ? "(global)" : fullName;
}
