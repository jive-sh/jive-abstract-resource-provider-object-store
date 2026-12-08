import { Data, Effect, Schema } from "effect";
import { objectStore, type GetObjectResult, type ListObjectsResult } from "./object-store";

export interface ResourceCalls<Failure> {
  call(input: {
    readonly resource: string;
    readonly module: string;
    readonly function: string;
    readonly args: Readonly<Record<string, unknown>>;
  }): Effect.fn.Return<unknown, Failure>;
}

export type Refused = { readonly status: "refused"; readonly reason: string };

export class InvalidObjectStoreAnswer extends Data.TaggedError("InvalidObjectStoreAnswer")<{
  readonly operation: string;
}> {}

const refusals = [
  Schema.Struct({ status: Schema.Literal("unavailable"), reason: Schema.String }),
  Schema.Struct({ status: Schema.Literal("refused"), reason: Schema.String }),
] as const;

const getObjectAnswer = Schema.Union([
  Schema.Struct({
    status: Schema.Literal("ready"),
    url: Schema.String.check(Schema.isPattern(/^https:\/\//)),
    expiresAt: Schema.Finite,
  }),
  ...refusals,
]);

const listObjectsAnswer = Schema.Union([
  Schema.Struct({
    status: Schema.Literal("listed"),
    objects: Schema.mutable(Schema.Array(Schema.Struct({ key: Schema.String, size: Schema.Finite }))),
    cursor: Schema.NullOr(Schema.String),
  }),
  ...refusals,
]);

/** Use a step's Resources service with the alias and the bucket ID from that workflow's binding. */
export const objectStoreClient = <Failure>(calls: ResourceCalls<Failure>, resource: string, id: string) => {
  const module = objectStore.resourceTypes.bucket.module;

  return {
    *getObject(key: string): Effect.fn.Return<GetObjectResult | Refused, Failure | InvalidObjectStoreAnswer> {
      const answer = yield* calls.call({ resource, module, function: "getObject", args: { id, key } });
      return yield* Schema.decodeUnknownEffect(getObjectAnswer)(answer).pipe(
        Effect.mapError(() => new InvalidObjectStoreAnswer({ operation: "getObject" })),
      );
    },
    *listObjects(prefix: string, cursor?: string): Effect.fn.Return<ListObjectsResult | Refused, Failure | InvalidObjectStoreAnswer> {
      const args = cursor === undefined ? { id, prefix } : { id, prefix, cursor };
      const answer = yield* calls.call({ resource, module, function: "listObjects", args });
      return yield* Schema.decodeUnknownEffect(listObjectsAnswer)(answer).pipe(
        Effect.mapError(() => new InvalidObjectStoreAnswer({ operation: "listObjects" })),
      );
    },
  };
};
