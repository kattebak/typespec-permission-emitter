import "@typespec/http";
import "@kattebak/typespec-permission-emitter";

using TypeSpec.Http;
using Kattebak.Permissions;

enum ProductsPermission {
	ProductHeadRead,
}

@route("/product-heads")
@permissionSet(ProductsPermission.ProductHeadRead)
namespace ProductHeadGraphQLOperations {
	@get op listProductHeads(): string[];
}
