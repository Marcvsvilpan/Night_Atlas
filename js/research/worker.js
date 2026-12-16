import {run} from './study.js';
self.onmessage=async ({data:{study,mode}})=>{
  try { self.postMessage(await run(study,mode)); }
  catch(e){ self.postMessage({error:e.message}); }
};
