/** @type {import('next').NextConfig} */
export default {
  // PGlite loads its own WebAssembly file, so Next must not bundle it.
  serverExternalPackages: ["@electric-sql/pglite"],
  outputFileTracingIncludes: { "/*": ["./db/*.sql"] },
};
