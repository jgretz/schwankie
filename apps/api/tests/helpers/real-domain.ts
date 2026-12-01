import * as domain from '@domain';

// A copy of the real `@domain` exports, taken when the preload first loads this
// file, before any test file registers `mock.module('@domain', ...)`. The mock
// registry is global across test files, so the first mock to register is what
// every later importer of `@domain` sees. A route test mocks by spreading this
// and overriding what it asserts on, so no mock can lack an export another
// file's routes link against. A copy, because mock.module patches an
// already-loaded module in place.
export const realDomain = {...domain};
