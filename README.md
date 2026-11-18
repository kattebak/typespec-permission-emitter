# TypeSpec Permission Emitter

TypeSpec emitter that turns declared permission sets into Amazon Verified Permissions artifacts:

- **`permission-manifest.json`** — one entry per permission set, with its description, the mutations it covers and its template path
- **Cedar policy templates** — one per permission set, each carrying a `?principal` slot so AVP creates a link per Entra group
- **A compile gate** — a mutating operation with no permission set fails `tsp compile`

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

The emitter writes a `package.json` only when both are set.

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
	]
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

Three conditions raise a TypeSpec error, so `tsp compile` exits non-zero and the emitter writes nothing:

- `uncovered-mutation` — a mutating operation carries no permission set.

  ```
  error @kattebak/typespec-permission-emitter/uncovered-mutation: operation createProduct (POST /products) carries no @permissionSet. Add @permissionSet to the operation or to namespace ProductGraphQLOperations.
  ```

- `no-permission-sets` — the spec declares mutating operations and no permission set at all. It replaces the per-operation report, which would otherwise name every mutation in the service.
- `empty-permission-set` — a declared set covers no mutating operation, so its template would permit an empty action list.

## Development

```bash
npm ci
npm test
```

`npm test` builds, lints, runs the unit suites, compiles the `test/products` fixture through the emitter, asserts the emitted manifest and templates, and asserts that each of the three gate fixtures fails the compile.

Releases run through semantic-release on a push to `main`, and stay off until the `RELEASE_ENABLED` repository variable is set to `true`.
