import "@typespec/http";
import "@kattebak/typespec-permission-emitter";

using TypeSpec.Http;
using Kattebak.Permissions;

model Product {
	productId: string;
	name: string;
}

model TermsPreset {
	termsPresetId: string;
	name: string;
}

model Characteristic {
	characteristicId: string;
	name: string;
}

model CharacteristicCommandInput {
	reason: string;
}

enum ProductsPermission {
	@doc("Create and edit products, terms presets and trade templates.")
	ProductCatalogueEdit,

	@doc("Create and edit component specifications, leg specifications and characteristics.")
	ProductSpecificationEdit,

	@doc("Activate, disable and rename a characteristic the catalogue already uses.")
	CharacteristicLifecycle,
}

@route("/products")
@permissionSet(ProductsPermission.ProductCatalogueEdit)
namespace ProductGraphQLOperations {
	@get op listProducts(): Product[];
	@get op getProduct(@path productId: string): Product;
	@post op createProduct(@body input: Product): Product;
	@patch op updateProduct(@path productId: string, @body input: Product): Product;

	@route("/terms-presets")
	@post
	op createTermsPreset(@body input: TermsPreset): TermsPreset;
}

@route("/characteristics")
@permissionSet(ProductsPermission.ProductSpecificationEdit)
namespace CharacteristicGraphQLOperations {
	@get op listCharacteristics(): Characteristic[];
	@post op createCharacteristic(@body input: Characteristic): Characteristic;

	@route("/{characteristicId}/disable")
	@post
	@permissionSet(ProductsPermission.CharacteristicLifecycle)
	op disableCharacteristic(
		@path characteristicId: string,
		@body input: CharacteristicCommandInput,
	): Characteristic;

	@route("/{characteristicId}/activate")
	@post
	@permissionSet(ProductsPermission.CharacteristicLifecycle)
	op activateCharacteristic(
		@path characteristicId: string,
		@body input: CharacteristicCommandInput,
	): Characteristic;
}

@route("/product-heads")
namespace ProductHeadGraphQLOperations {
	@get op listProductHeads(): Product[];
}
