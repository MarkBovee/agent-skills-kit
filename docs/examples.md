# Examples

Illustrative before and after examples of what ASK's standards and skills ask for. They show the intent of `rules/coding-standards.md`, `code-review`, `verification`, `summary`, and `intake`; they are not captured transcripts. The rules are language-agnostic, the code below is C#.

## Contents

- Helpers
- Files
- Comments
- KISS
- Proof
- Grill rounds
- Shared plan document

## Helpers

The rule: small focused functions, named helpers, orchestrators that delegate real work, and reuse before adding. Before, one route handler parses, normalizes, and persists:

```csharp
app.MapPost("/orders/import", async (HttpRequest req, OrderDb db) =>
{
    var lines = (await new StreamReader(req.Body).ReadToEndAsync()).Split('\n');
    var orders = new List<Order>();
    foreach (var l in lines)
    {
        var p = l.Split(';');
        if (p.Length < 3) continue;
        orders.Add(new Order { Sku = p[0].Trim().ToUpper(), Qty = int.Parse(p[1]), Price = decimal.Parse(p[2]) });
    }
    db.Orders.AddRange(orders);
    await db.SaveChangesAsync();
    return Results.Ok(orders.Count);
});
```

After, the handler orchestrates and a named helper parses:

```csharp
// Imports "sku;qty;price" lines and reports how many orders were stored.
app.MapPost("/orders/import", async (HttpRequest request, OrderDb db) =>
{
    var orders = OrderLineParser.Parse(await new StreamReader(request.Body).ReadToEndAsync());
    db.Orders.AddRange(orders);
    await db.SaveChangesAsync();
    return Results.Ok(orders.Count);
});
```

```csharp
// Parses "sku;qty;price" lines into orders; lines with fewer than three fields are skipped.
public static class OrderLineParser
{
    // Splits the body into lines and parses every complete one.
    public static IReadOnlyList<Order> Parse(string body)
    {
        return body.Split('\n').Select(ParseLine).OfType<Order>().ToList();
    }

    // Parses one line, or returns null when it has fewer than three fields.
    private static Order? ParseLine(string line)
    {
        var fields = line.Split(';');
        if (fields.Length < 3)
        {
            return null;
        }

        // SKUs are stored upper-case so lookups match the warehouse feed.
        return new Order
        {
            Sku = fields[0].Trim().ToUpperInvariant(),
            Qty = int.Parse(fields[1]),
            Price = decimal.Parse(fields[2]),
        };
    }
}
```

Three or more duplications of the same shape become one shared helper. Before adding a parser at all, the agent checks whether the repository already has one.

## Files

The rule (.NET section): one public type per file, members in a consistent order, and a file-level purpose comment only when the filename does not already say what the file is for.

```text
Before                          After
Orders.cs (600 lines)           Orders/Order.cs
  Order                         Orders/OrderLineParser.cs
  OrderLine                     Orders/OrderValidator.cs
  parser                        Orders/OrderEndpoints.cs
  validator
  endpoints
```

## Comments

The rule: a short intent comment above every function, and a *why* comment wherever a future reader would ask "why". Never line-by-line narration. A missing intent comment is a blocking finding in review, and `scripts/check-code-comments.js` is the check this repository runs on itself.

```csharp
// Before: narrates what the code already says.
// add 1 to retries
retries++;

// After: states the reason.
// The carrier API allows 5 requests per second, so retry with backoff instead of failing the order.
retries++;
```

## KISS

The rule: reuse over reinvention, and no repositories, wrappers, workers, factories, or frameworks without a demonstrated need. The request was "cache the exchange rate". Before: an `IExchangeRateProvider`, an `ExchangeRateProviderFactory`, a `CachedExchangeRateDecorator`, and an `ExchangeRateOptions` class, all with one implementation. After:

```csharp
// Returns today's rate, cached for an hour because the provider updates daily.
public async Task<decimal> GetRateAsync(string currency)
{
    // Fetches the rate from the provider on a cache miss.
    return await cache.GetOrCreateAsync(currency, async entry =>
    {
        entry.AbsoluteExpirationRelativeToNow = TimeSpan.FromHours(1);
        return await client.FetchRateAsync(currency);
    });
}
```

When a layer does slip in, `code-review` labels it, for example "possible Speculative Generality: the factory has one implementation; inline it until a second one exists". Smells are judgment calls and the repository's own standards win.

## Proof

The rule: a claim needs evidence from this session. `verification` ties the claim to what was run, and `summary` reports it in a fixed shape derived from the diff:

```text
What:          CSV import now skips malformed lines and reports the stored count.
Changes:       OrderLineParser.cs (new), OrderEndpoints.cs (uses the parser).
Decisions:     skip bad lines instead of rejecting the file; rejecting loses good rows.
Proven:        dotnet test --filter OrderImport: 6 passed; dotnet format --verify-no-changes: clean.
Not proven:    imports over 10 MB.
Read yourself: OrderLineParser.cs:23 (int.Parse throws on a bad quantity).
Watch:         no new dependencies.
```

A small fix fits in six lines: What, Changes, Proven. Anything not run is listed as not proven, never implied.

## Grill rounds

When a plan has several open decisions, `intake` asks the open frontier four questions at a time, each with a recommended answer worded so that "yes" accepts it. Facts in the repository are looked up, not asked.

```text
❓ Q1 - Cache scope: per process or shared across instances?
➡️ Per process. There is one instance today; add a shared cache when a second one exists.

❓ Q2 - Stale rates: is an hour of staleness acceptable?
➡️ Yes. The provider only updates daily.
```

Reply "yes" to accept both, or answer one differently. After each round `intake` writes down what settled, then asks the next four; the session ends when nothing is left silently assumed.

In Claude Code the same round is a question picker (`AskUserQuestion`): up to four questions per call, two to four credible options each, your recommendation first and labelled "(Recommended)". The picker always adds an "Other" choice for your own words. That call holds four questions at most, so a frontier of seven becomes two rounds with the status written down in between. Hosts without a question tool get the numbered text above, also four at a time.

Rounds are not capped in number, only in size. A session that keeps growing usually means the scope is too big, so `intake` splits it and grills each part; you can wrap up whenever you like, and the branches you left open are written down as assumptions. If every answer is a bare "yes", it picks the decision that would hurt most to get wrong and asks once more with the downside in view.

With no repository, or a subject that is not software, the grill is stateless: it writes no files, restates the decisions so far after each round, and ends with the full recap.

## Shared plan document

A grill of more than one round, or work that outlasts one reply, gets one plan document that `intake` updates after every round. It is the status: a fresh session can resume from it. It indexes decisions and never restates them:

```markdown
# Rates cache

## Destination
Currency rates are served from a cache; checkout never calls the provider directly.

## Decisions so far
- [Cache scope](../docs/adr/0007-per-process-cache.md): per process, since there is one instance.
- [Staleness window](../GLOSSARY.md): one hour, because the provider updates daily.

## Open questions
- What checkout shows when the cache is cold and the provider is down.
- Who is paged when the provider returns errors for ten minutes.

## Not yet specified
- How rate changes reach the reporting jobs.

## Out of scope
- A shared cache across instances. Revisit when a second instance exists.
```

A plan that comes from one or more issues names them in its frontmatter, and each slice says which issue it serves:

```markdown
---
status: active
issues: 211, 212
---
### Slice 1: check replies (issue 211)
### Slice 2: shared controls (issue 212)
```

A fresh session reads the current status of those issues before it continues and reports what changed. If 211 was closed in the meantime, it asks whether that slice is dropped and goes on with 212. It only reads; it changes an issue only when you ask.

Sharp questions queue under Open questions until a round has room for them. A question you cannot phrase precisely yet waits under Not yet specified, and moves to Open questions once an answer sharpens it. Terms that settle go to `GLOSSARY.md` and expensive decisions to a decision record, in the same moment.
