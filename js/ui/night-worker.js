import { evaluateNight } from '../model/observing-windows.js?v=95b15c103252';
import { observingGeometry, TARGETS } from '../model/observing-model.js?v=95b15c103252';

self.onmessage = ({ data: { scene, sites } }) => {
  try {
    const results = sites.map(({ site, samples, mapped }) => {
      const noon = Date.parse(site.date + 'T12:00:00Z');
      const track = samples ?? Array.from({ length: 145 }, (_, i) =>
        observingGeometry(site, new Date(noon + i * 600000).toISOString(), TARGETS[site.target]));
      return evaluateNight(scene, site, track, mapped);
    });
    self.postMessage({ results });
  } catch (error) {
    self.postMessage({ error: error.message });
  }
};
