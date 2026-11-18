import "@typespec/http";
import "@kattebak/typespec-permission-emitter";

using TypeSpec.Http;
using Kattebak.Permissions;

model Product {
	productId: string;
	name: string;
}

@route("/products")
namespace ProductGraphQLOperations {
	@get op listProducts(): Product[];
	@post op createProduct(@body input: Product): Product;
}
