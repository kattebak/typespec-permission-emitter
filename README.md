# TypeSpec Permission Emitter

TypeSpec emitter that turns declared permission sets into Amazon Verified Permissions artifacts:

- **`permission-manifest.json`** — one entry per permission set, with its description, the mutations it covers and its template path
- **Cedar policy templates** — one per permission set, each carrying a `?principal` slot so AVP creates a link per Entra group
- **A compile gate**: `tsp compile` fails when a permission set covers no mutating operation, or when a mutating operation outside every set shares its Cedar action name with a set. See [The gate](#the-gate).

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

Authorization is deny by default: Amazon Verified Permissions denies any request that no policy permits. A mutating operation with no `@permissionSet` joins no set, so no generated policy template grants it. That operation compiles. A service with mutations and no set emits a manifest with an empty `permissionSets` list.

Two conditions raise a TypeSpec error, so `tsp compile` exits non-zero and the emitter writes nothing:

- `empty-permission-set`: a service has at least one mutating operation, and a declared set covers none of them, so its template would permit an empty action list. A service with no mutating operation emits nothing and raises no error, even when it declares a set.

  ```
  error @kattebak/typespec-permission-emitter/empty-permission-set: permission set ProductsPermission.ProductHeadRead covers no mutating operation, so its policy template would permit an empty action list. Apply @permissionSet(ProductsPermission.ProductHeadRead) to a namespace or an operation with a POST, PUT, PATCH or DELETE, or drop the member.
  ```

- `conflicting-action-id`: a mutating operation with no set has the same name as an action in a set. Cedar keys an action by operation name, so a grant of that set would also permit the unlisted operation.

  ```
  error @kattebak/typespec-permission-emitter/conflicting-action-id: operation createProduct in namespace ProductImportGraphQLOperations carries no @permissionSet but emits Cedar action createProduct, which permission set ProductCatalogueEdit grants. Cedar keys an action by operation name, so a grant of that set also permits this operation. Rename one of the two operations.
  ```

## Development

```bash
npm ci
npm test
```

`npm test` builds, lints, runs the unit suite, compiles the `test/products` fixture through the emitter and asserts the emitted manifest and templates. It then compiles each gate fixture (`empty-set`, `uncovered`, `no-sets`, `action-overlap` and `read-only`) and asserts its exit status and its output.

Releases run through semantic-release on every push to `main` once the tests pass. The Release step publishes to npm with the `NPM_TOKEN` repository secret.
