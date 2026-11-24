import { runStudy } from './study.js';
import { runSeasonalStudy } from './study-seasonal.js';

self.onmessage = ({ data }) => {
  try {
    if (data.seasonal) self.postMessage({ surfaces: runSeasonalStudy(data.scene, data.options) });
    else self.postMessage({ result: runStudy(data.scene, data.options) });
  } catch (error) {
    self.postMessage({ error: error.message });
  }
};
