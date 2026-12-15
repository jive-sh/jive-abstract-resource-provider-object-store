# jive-abstract-resource-provider-object-store

The Jive resource provider for object stores: buckets a workflow reads objects from. It defines what every object store
looks like to Jive: its resource type, the permissions a grant can give on it, and the functions a connector exposes
for it. A connector for a real system, such as `jive-connector-cloudflare` for R2, implements it, so a workflow step
downloads from every object store the same way, and the Jive app shows the same name for buckets on every object store
connector's page. It also ships a typed client a workflow step calls.

This package is a library with no sign-in and no CLI. Signing in, the gate that checks every call, and the
`jive-connector` CLI that builds a connector belong to
[jive-abstract-connector](https://github.com/jive-sh/jive-abstract-connector), which defines `defineProvider` and
`defineConnector`.

## Resource types

| Type | Label | Module | Is | Permissions |
| --- | --- | --- | --- | --- |
| `bucket` | Buckets | `buckets` | A bucket whose objects a workflow can list and download | `read` (get, list, `getObject`, `listObjects`) |

A bucket binding grants `read` on one bucket id, written `account/location/name`. The location is `default` when the
store uses its default namespace.

| Function | Arguments beyond the bucket id | Successful answer |
| --- | --- | --- |
| `buckets.getObject` | `key` | `{ status: "ready", url, expiresAt }`, with expiry in Unix milliseconds |
| `buckets.listObjects` | `prefix` and an optional `cursor` | `{ status: "listed", objects: [{ key, size }], cursor }`, with size in bytes and a null cursor on the last page |

Both functions can return `refused` or `unavailable` with a reason. A download can return HTTP 404 if the object is
missing. Request a fresh URL when retrying an expired download. The signed URL lets anyone holding it download the
object until it expires, so keep it out of logs and persisted workflow outputs.

## Workflow steps

Declare `inputs` in the workflow's `resources` and give the step access to it and the platform's
`Resources.Resources` service. The organization resolves `inputs` to the bound bucket.

```ts
import { Resources } from "@jive-sh/workflow-platform";
import { objectStoreClient } from "jive-abstract-resource-provider-object-store";

const resources = {
  inputs: { provider: "object-store", type: "bucket", permissions: ["read"] },
};
const access = { services: [Resources.Resources], resources: ["inputs"] };

// Inside the step's run generator
const calls = yield* Resources.Resources;
const bucket = objectStoreClient(calls, "inputs");
const answer = yield* bucket.getObject(toolchainKey);
```

On `ready`, stream the HTTPS GET on the worker before the URL expires. The organization dispatches the resource call,
and the connector checks the grant and signs the URL, so the object's bytes go straight from storage to the worker.

## Implementing it

A connector lists this provider with every other provider its account offers, under one sign-in:

```ts
import { defineConnector } from "jive-abstract-connector";
import { objectStore } from "jive-abstract-resource-provider-object-store";

export const connector = defineConnector({ providers: [objectStore], system });
```

Its component then exposes `ObjectStoreComponentApi`, and the connector's build fails when the component's functions
differ from it.
