// The hosted app loads these documents together only on request. The offline
// build and the installed app retain them without a connection.
export { default as legacyExporter } from '../public/atelier-bridge.js?raw';
export { default as corePrompt } from '../CYPHR-Master-Prompt-v7.md?raw';
export { default as masterPrompt } from '../CYPHR-Atlas-Master-Prompt-v2.md?raw';
