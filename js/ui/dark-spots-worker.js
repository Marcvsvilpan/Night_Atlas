import { findDarkSpots } from '../model/dark-spots.js?v=d146b8cf726f';

self.onmessage = ({ data }) => {
  try {
    const result = findDarkSpots(data, checked => self.postMessage({ checked }));
    self.postMessage({ result });
  } catch (error) {
    self.postMessage({ error: error.message });
  }
};
