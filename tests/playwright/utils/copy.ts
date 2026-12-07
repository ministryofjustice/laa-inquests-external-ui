import en from "#src/infrastructure/locales/en.json" with { type: "json" };

const SERVICE_NAME = "Legal aid at inquests";

function resolve(key: string): string {
  const value = key
    .split(".")
    .reduce<unknown>(
      (node, segment) =>
        typeof node === "object" && node !== null
          ? (node as Record<string, unknown>)[segment]
          : undefined,
      en,
    );

  if (typeof value !== "string") {
    throw new Error(`Missing en.json copy for key "${key}"`);
  }
  return value;
}

/** Reads copy from en.json and fills `{placeholder}` values. */
export function copy(
  key: string,
  values: Record<string, string | number> = {},
): string {
  return resolve(key).replace(/\{(\w+)\}/g, (placeholder, name: string) =>
    name in values ? String(values[name]) : placeholder,
  );
}

/** Escapes copy so it can be embedded in a RegExp. */
export function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/**
 * Lazy view of an en.json branch: `copyGroup("forms.x.errors").MISSING_Y` reads
 * the key when accessed, so a missing key fails only the test that uses it.
 * Messages with `{placeholders}` must go through `copy()` with values instead.
 */
export function copyGroup(prefix: string): Record<string, string> {
  return new Proxy(
    {},
    {
      get: (_target, key) =>
        typeof key === "string" ? copy(`${prefix}.${key}`) : undefined,
    },
  ) as Record<string, string>;
}

/** Full browser title for a page that sets `pageTitle`. */
export function pageTitle(title: string): string {
  return copy("common.pageTitle", {
    pageTitle: title,
    serviceName: SERVICE_NAME,
  });
}

/** Matches the start of a browser title on a page showing validation errors. */
export function errorTitlePrefix(): RegExp {
  return new RegExp(
    `^${resolve("common.titleWithError").split("{title}")[0].trim()}`,
  );
}
