import { findDarkSpots } from '../model/dark-spots.js?v=c8aca36d0f94';

self.onmessage = ({ data }) => {
  try {
    const result = findDarkSpots(data, checked => self.postMessage({ checked }));
    self.postMessage({ result });
  } catch (error) {
    self.postMessage({ error: error.message });
  }
};
