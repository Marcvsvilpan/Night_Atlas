import { spawnSync } from 'node:child_process';
const groups = { 'Research report failure reporting': 'research_report', 'Building reflection and spectral transport': 'building_transport', 'Frontend input boundaries': 'frontend_boundaries', 'Observing opportunity classification': 'opportunity', 'Shared scene geometry and persistence': 'scene_geometry', 'Preview shadow filtering': 'preview_performance', 'Ground photometry and facade transport':'physics', 'Geometry and directional transport':'observing_map',
  'Installation editing and validation':'installation', 'Measured background detection':'stellar_detection',
  'Migration, score and refinement':'replay', 'Surface transport and satellite intervals':'surface_sky', 'Paired field replay':'field', 'Field contrast statistics and height':'field_statistics' };
for (const [name,file] of Object.entries(groups)) {
  const run = spawnSync(process.execPath,['tests/test_' + file + '.mjs'],{encoding:'utf8'});
  console.log((run.status === 0 ? 'PASS ' : 'FAIL ') + name);
  if (run.status !== 0) { console.error(run.error ?? run.stderr ?? run.stdout); process.exitCode = 1; }
  else if (['field','replay','surface_sky'].includes(file)) process.stdout.write(run.stdout);
}
