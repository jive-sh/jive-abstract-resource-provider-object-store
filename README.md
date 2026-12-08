# jive-abstract-connector-object-store

The Jive contract for a bucket that a workflow can read. A bucket binding grants `read` on one bucket ID, written `account/location/name`. The location is `default` when the provider uses its default namespace.

| Function | Arguments beyond the bucket ID | Successful answer |
| --- | --- | --- |
| `buckets.getObject` | `key` | `{ status: "ready", url, expiresAt }`, with expiry in Unix milliseconds |
| `buckets.listObjects` | `prefix` and an optional `cursor` | `{ status: "listed", objects: [{ key, size }], cursor }`, with size in bytes and a null cursor on the last page |

Both operations can return `refused` or `unavailable` with a reason. A download can return HTTP 404 if the object is missing. Request a fresh URL when retrying an expired download. The signed URL authorizes a download until it expires. Keep it out of logs and persisted workflow outputs.

Declare `resources: { inputs: { provider: "object-store", type: "bucket", permissions: ["read"] } }` and give the step access to `inputs` and `Resources.Resources` from `@jive-sh/workflow-platform` 1.12.0 or later. Supply the ID of the bucket the organization bound to `inputs`.

```ts
import { objectStoreClient } from "jive-abstract-connector-object-store";

// Inside the step's run generator
const resources = yield* Resources.Resources;
const bucket = objectStoreClient(resources, "inputs", boundBucketId);
const answer = yield* bucket.getObject(toolchainKey);
```

On `ready`, stream the HTTPS GET on the worker before the URL expires. The organization dispatches the resource call and the connector checks the grant and provides the signed URL. The object bytes go straight from storage to the worker.
