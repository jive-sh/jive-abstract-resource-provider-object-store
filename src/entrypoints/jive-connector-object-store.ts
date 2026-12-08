import { providerAbstract } from "jive-abstract-connector/tools/provider-abstract.ts";
import { runResourceCli } from "jive-abstract-connector/tools/resource-cli/public/cli.ts";
import { name, version } from "../../package.json";
import { objectStore } from "../object-store";

runResourceCli({
  abstract: providerAbstract({
    packageName: name,
    provider: objectStore,
    exportName: "objectStore",
    componentApiType: "ObjectStoreComponentApi",
  }),
  version,
});
