import { readFileSync } from 'node:fs';
import { modelsFor, readProject, readScene, replay, replayScene } from '../../js/model/installation.js';
const project = JSON.parse(readFileSync(process.argv[2], 'utf8'));
console.log(
  JSON.stringify(
    {
      schemaVersion: project.version,
      storedModels: project.models,
      recomputedModels: modelsFor(project.scene ?? project.installation),
      results:
        project.type === 'night-atlas-scene' ? replayScene(readScene(project)) : replay(readProject(project)),
    },
    null,
    2
  )
);
