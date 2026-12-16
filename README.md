# TypeSpec Permission Emitter

TypeSpec emitter that turns declared permission sets into Amazon Verified Permissions artifacts:

- **`permission-manifest.json`** — one entry per permission set, with its description, the mutations it covers and its template path
- **Cedar policy templates** — one per permission set, each carrying a `?principal` slot so AVP creates a link per Entra group
- **A compile gate**: every mutating operation must carry a permission set or `@tlmOnly`, or `tsp compile` fails. See [The gate](#the-gate).

## Install

```bash
npm install --save-dev @kattebak/typespec-permission-emitter @typespec/compiler
```

## Concepts

### `@permissionSet`

A service declares its permission sets as one PascalCase enum and applies members of it with `@permissionSet`:

- On a **namespace** the set covers every mutating operation inside it, including nested namespaces and interfaces.
- On an **operation** it replaces the namespace set for that operation.
- An operation belongs to exactly one set. The nearest declaration wins.

The enum member name is the permission set id, and it is unique across every service. `@doc` on the member becomes the manifest description and the AVP policy description.

### `@tlmOnly`

Some writes come only from the TLM and never from a browser, so no permission set grants them. `@tlmOnly` marks them:

- On a **namespace** it covers every mutating operation inside it, including nested namespaces and interfaces.
- On an **operation** it covers that operation alone.

A TLM-only operation counts as covered, so it raises no `uncovered-mutation`. The manifest lists it under `tlmOnlyActions`, and no template grants it. A service whose every mutating operation is TLM only needs no permission set: it emits a manifest with an empty `permissionSets` list. An operation that resolves to both a permission set and `@tlmOnly` fails the compile with `conflicting-coverage`.

```typespec
@route("/market-instruments")
@tlmOnly
namespace MarketInstrumentGraphQLOperations {
  @post op createMarketInstrument(@body input: MarketInstrument): MarketInstrument;
}
```

### Mutating operations

An operation is mutating when its HTTP verb is `POST`, `PUT`, `PATCH` or `DELETE`. A `GET` in a decorated namespace is skipped, so a read-only namespace needs no permission set.

### Service name

The manifest's `service` is the `package-name` option with its scope and a trailing `-permissions` removed (`@stxgroup/products-permissions` → `products`). Without `package-name` it falls back to the last segment of `emitter-output-dir`, with the same suffix removed.

## Usage

### TypeSpec example

```typespec
import "@typespec/http";
import "@kattebak/typespec-permission-emitter";

using TypeSpec.Http;
using Kattebak.Permissions;

enum ProductsPermission {
  @doc("Create and edit products, terms presets and trade templates.")
  ProductCatalogueEdit,

  @doc("Activate, disable and rename a characteristic the catalogue already uses.")
  CharacteristicLifecycle,
}

@route("/products")
@permissionSet(ProductsPermission.ProductCatalogueEdit)
namespace ProductGraphQLOperations {
  @get op listProducts(): Product[];
  @post op createProduct(@body input: ProductCreateInput): Product;
}

@route("/characteristics")
@permissionSet(ProductsPermission.ProductCatalogueEdit)
namespace CharacteristicGraphQLOperations {
  @route("/{characteristicId}/disable")
  @post
  @permissionSet(ProductsPermission.CharacteristicLifecycle)
  op disableCharacteristic(
    @path characteristicId: string,
    @body input: CharacteristicCommandInput,
  ): Characteristic;
}
```

`listProducts` is a read, so it carries no action. `createProduct` takes the namespace set. `disableCharacteristic` takes its own.

### `tspconfig.yaml`

A service opts in from its `tspconfig.<svc>-graphql.yaml`, alongside the other emitters it already runs:

```yaml
emit:
  - "@kattebak/typespec-opensearch-emitter"
  - "@kattebak/typespec-permission-emitter"
options:
  "@kattebak/typespec-permission-emitter":
    emitter-output-dir: "{cwd}/build/products-permissions"
    package-name: "@stxgroup/products-permissions"
    package-version: "0.0.1"
```

### Options

| Option            | Effect                                                                  |
| ----------------- | ----------------------------------------------------------------------- |
| `package-name`    | Name of the emitted package, and the source of the manifest's `service` |
| `package-version` | Version of the emitted package                                          |

The emitter writes a `package.json` only when both are set. A service with no mutating operation emits nothing, even when it carries a permission set.

## Output

```
permission-manifest.json
templates/ProductCatalogueEdit.cedar
templates/CharacteristicLifecycle.cedar
package.json
```

```json
{
	"service": "products",
	"permissionSets": [
		{
			"permissionSetId": "ProductCatalogueEdit",
			"description": "Create and edit products, terms presets and trade templates.",
			"actions": ["createProduct", "updateProduct", "createTermsPreset"],
			"policyTemplate": "templates/ProductCatalogueEdit.cedar"
		}
	],
	"tlmOnlyActions": []
}
```

```cedar
permit (
  principal in ?principal,
  action in [
    OpsFabric::Action::"createProduct",
    OpsFabric::Action::"updateProduct",
    OpsFabric::Action::"createTermsPreset"
  ],
  resource == OpsFabric::Type::"Mutation"
);
```

## The gate

Every mutating operation must carry exactly one source of coverage: a permission set, or `@tlmOnly` for a write only the TLM makes. Five conditions raise a TypeSpec error, so `tsp compile` exits non-zero and the emitter writes nothing:

- `uncovered-mutation`: a mutating operation carries neither a permission set nor `@tlmOnly`.

  ```
  error @kattebak/typespec-permission-emitter/uncovered-mutation: operation createProduct (POST /products) carries neither @permissionSet nor @tlmOnly. Add @permissionSet, or @tlmOnly for a write only the TLM makes, to the operation or to namespace ProductGraphQLOperations.
  ```

- `no-permission-sets` — the spec declares mutating operations outside `@tlmOnly` and no permission set at all. It replaces the per-operation report, which would otherwise name every mutation in the service.
- `empty-permission-set` — a declared set covers no mutating operation, so its template would permit an empty action list.
- `conflicting-coverage`: an operation resolves to both a permission set and `@tlmOnly`. Each operation has exactly one source of coverage, so a `@tlmOnly` operation never sits inside a namespace that carries `@permissionSet`. The error names the site of each decorator.

  ```
  error @kattebak/typespec-permission-emitter/conflicting-coverage: operation importProduct (POST /products) is covered by permission set ProductsPermission.ProductCatalogueEdit (from namespace ProductGraphQLOperations) and by @tlmOnly (from operation importProduct). Remove one: a TLM-only operation belongs to no permission set.
  ```

- `conflicting-action-id`: a TLM-only operation has the same name as an operation in a permission set. Cedar keys an action by operation name, so a grant of that set would also permit the TLM-only write.

## Development

```bash
npm ci
npm test
```

`npm test` builds, lints, runs the unit suites, compiles the `test/products` fixture through the emitter, asserts the emitted manifest and templates, asserts that each gate fixture fails the compile, and asserts the manifests of the TLM-only fixtures.

Releases run through semantic-release on a push to `main`, and stay off until the `RELEASE_ENABLED` repository variable is set to `true`. The Release step publishes to npm with the `NPM_TOKEN` repository secret.
