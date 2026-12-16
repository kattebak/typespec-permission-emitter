import "@typespec/http";
import "@kattebak/typespec-permission-emitter";

using TypeSpec.Http;
using Kattebak.Permissions;

model MarketInstrument {
	instrumentId: string;
	name: string;
}

@route("/market-instruments")
@tlmOnly
namespace MarketInstrumentGraphQLOperations {
	@get op listMarketInstruments(): MarketInstrument[];
	@post op createMarketInstrument(@body input: MarketInstrument): MarketInstrument;
}

@route("/market-prices")
namespace MarketPriceGraphQLOperations {
	@tlmOnly @put op publishMarketPrice(@body input: MarketInstrument): MarketInstrument;
}
