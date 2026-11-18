import "@typespec/http";
import "@kattebak/typespec-permission-emitter";

using TypeSpec.Http;
using Kattebak.Permissions;

model Product {
	productId: string;
	name: string;
}

enum ProductsPermission {
	@doc("Create and edit products, terms presets and trade templates.")
	ProductCatalogueEdit,

	@doc("Read the product heads the catalogue publishes.")
	ProductHeadRead,
}

@route("/products")
@permissionSet(ProductsPermission.ProductCatalogueEdit)
namespace ProductGraphQLOperations {
	@post op createProduct(@body input: Product): Product;
}

@route("/product-heads")
@permissionSet(ProductsPermission.ProductHeadRead)
namespace ProductHeadGraphQLOperations {
	@get op listProductHeads(): Product[];
}
