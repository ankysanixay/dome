// ReUI's cascader and filters read process.env.NODE_ENV, which vite.config.ts
// defines; this types it without pulling in all of Node's.
declare const process: { env: { NODE_ENV?: string } }
