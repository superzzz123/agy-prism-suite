import * as compare from './scripts/design-compare.mjs';

export default {
  requires: '>=0.17.17',
  design: 'design',
  output: 'output/design',
  check: {
    strictLayers: true,
    lifecycle: true,
  },
  compare: {
    port: 5199,
    viewport: '1160x780',
    ...compare,
  },
};
