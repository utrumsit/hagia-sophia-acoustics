/**
 * AudioWorkletGlobalScope shim, imported BEFORE src/organ-worklet.js by harness-worklet.js.
 *
 * It intercepts registerProcessor so the harness can subclass the real, unmodified
 * CathedralOrganProcessor (the class is not exported) and so a later addModule of the
 * same file by OrganAudioEngine.init() does not fail with a duplicate-name error.
 */
const realRegister = globalThis.registerProcessor.bind(globalThis);

globalThis.__harness = {
  captured: {},
  realRegister,
  registered: new Set(),
};

globalThis.registerProcessor = (name, cls) => {
  const h = globalThis.__harness;
  if (!h.captured[name]) h.captured[name] = cls;
  // Registration is deferred: harness-worklet.js registers its instrumented subclass
  // under the original name. Anything it does not claim is registered as-is there.
};
