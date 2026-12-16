import "@typespec/http";
import "@kattebak/typespec-permission-emitter";

using TypeSpec.Http;
using Kattebak.Permissions;

enum ProductsPermission {
	ProductCatalogueEdit,
}

@route("/products")
@permissionSet(ProductsPermission.ProductCatalogueEdit)
namespace ProductGraphQLOperations {
	@post op createProduct(): void;
}

@route("/product-imports")
@tlmOnly
namespace ProductImportGraphQLOperations {
	@post op createProduct(): void;
}
