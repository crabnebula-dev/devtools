import { compileSchema, draft2019, type JsonSchema } from "json-schema-library";

export function buildSchemaMap(baseSchema: JsonSchema, data: object) {
  // v11's Draft 7 traversal skips $refs inside Tauri's allOf wrappers.
  const root = compileSchema(baseSchema, { drafts: [draft2019] });
  const map = new Map<string, JsonSchema>();

  for (const { pointer, node } of root.toDataNodes(data)) {
    map.set(pointer.slice(2).replaceAll("/", "."), node.schema);
  }

  return map;
}
