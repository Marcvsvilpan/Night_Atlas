import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";

// Render the numerical supplement from the exact calculation results.
export function renderAccuracyReport(result, root, out, checkOnly) {
  const fmt=x=>x===0?"0":Math.abs(x)<.0001?x.toExponential(3):x.toFixed(6);
  const table=(headers,rows)=>({headers,rows});
  const fieldRows=result.field.map(s=>[s.site,s.endpoint,...["bias","mae","rmse"].map(k=>s.metrics[k].toFixed(3)),s.changeMetrics.mae.toFixed(3)]);
  const geoRows=["Troparyovo","Leninsky"].map(site=>{
    const rows=result.geometry.filter(r=>r.site===site);
    const max=key=>Math.max(...rows.map(r=>Math.abs(r[key])));
    return [site,fmt(max("sunDifference")),fmt(max("moonDifference")),String(rows.filter(r=>r.scoreFromDisplayedGeometry===2).length)+"/6"];
  });
  const blocks=[
    {h:2,text:"Numerical accuracy of the current application"},
    {p:"The run timestamp and runtime are recorded in results.json. The current application modules were executed against closed-form photometric references, independently implemented path and angular integrals, and finer numerical grids. The table reports maximum errors, rather than a single overall accuracy percentage. Relative errors are fractions: 0.005 means 0.5%. Tolerances are engineering verification criteria for these cases, not field acceptance thresholds. Full inputs, outputs, reference values and source SHA-256 hashes are saved with the results."},
    table(["Check","Cases","Maximum error","Tolerance","Error units","Result"],result.checks.map(c=>[c.name,String(c.n),fmt(c.worst),fmt(c.tolerance),c.units,c.passed?"PASS":"FAIL"])),
    {p:result.checks.filter(c=>c.passed).length+" of "+result.checks.length+" numerical check groups passed. The largest default-to-fine surface-transport difference was "+(100*result.checks.find(c=>c.name==="Surface transport refinement").worst).toFixed(4)+"%. This is a convergence result for the benchmark scene, not a bound on real-sky prediction error. The independent sky integral tests the same physical scattering assumptions using a different numerical method."},
    {h:3,text:"Reference calculations and coverage"},
    ...result.checks.map(c=>({p:c.name+": "+c.reference})),
    {p:"The 72 direct-receiver cases span horizontal distances 0, 5, 20 and 100 m; lamp heights 4, 8 and 20 m; receiver heights 0 and 1 m; and downward exponents 0, 1 and 1.7. The 36 public-preview cases span the same distances and lamp heights at dimming factors 0.1, 0.5 and 1. The nine direct-radiance cases cover source distances 100, 1,000 and 10,000 m, viewing elevations 10°, 45° and 90°, optical depth 0.05 and a source in the viewing azimuth. Independent integration uses 400,000 Simpson intervals in physical path length, with 200,000 intervals as its stability check. Surface refinement covers a single unobstructed 8 m square at reflectances 0, 0.2 and 0.6. These checks do not establish accuracy for every geometry, atmosphere, spectrum or visual-detection prediction."},
    {h:3,text:"Errors against the reported field readings"},
    {p:"Ground errors were recomputed directly from both source Table 3b sections, with equal row weights, no parameter fitting and error = prediction − reading. Each site has six exposures and three sequential station pairs. Bias is mean error; MAE is mean absolute error; RMSE is the square root of mean squared error. Station-change errors compare predicted and observed A minus B. Direct and total illuminance remain separate endpoints. These quantify agreement of the supplied predictions with the supplied readings; missing scene files prevent exact replay of these field predictions. A separate conditional calculation runs the current application with documented default lamp inputs; see the conditional field report."},
    table(["Site","Endpoint","Bias (lx)","MAE (lx)","RMSE (lx)","Change MAE (lx)"],fieldRows),
    {p:"Three decimals preserve the arithmetic and do not imply millilux measurement precision. No overall percentage accuracy, fitted correction or population confidence interval is inferred from these two sessions. Total sky radiance is not used as a reference for the local-lamp component because those are different physical quantities."},
    {h:3,text:"Astronomical record replay"},
    {p:"The supplied coordinates and UTC exposure midpoints were replayed with the current Astronomy Engine module, using geometric Sun and Moon altitudes without refraction. The following values are maximum absolute differences from the recorded geometry, not errors against an independent ephemeris. The last column checks the reported 2/3 planning classification using the displayed geometry and the current Kasten–Young transmission calculation."},
    table(["Site","Max Sun difference (°)","Max Moon difference (°)","Displayed scores reproduced"],geoRows),
    {p:"Troparyovo Sun and Moon differences are below 0.10°, consistent with the stated upward rounding to one decimal degree. Leninsky differs by up to 3.221° for the Sun and 7.992° for the Moon; its geometry is therefore not reproduced by the stated coordinates and times. The 2/3 classifications can still agree despite these geometric discrepancies. The source record is preserved as supplied. Troparyovo target altitude and azimuth were also replayed under its stated equator-of-date convention and are included per exposure in the JSON; Leninsky lacks equatorial target coordinates."},
    {h:3,text:"Reproduction and interpretation"},
    {p:"Run npm run research:accuracy to regenerate the results and research sections. Run npm run research:accuracy -- --check to recompute all cases and verify source hashes and generated sections without rewriting them. The analytical and integration comparisons establish numerical accuracy within their tested domains. Field-model accuracy remains limited to descriptive agreement with the supplied readings until complete scenes and independent measurements are available."}
  ];
  const esc=s=>String(s).replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;").replaceAll(String.fromCharCode(34),"&quot;");
  const markdown=blocks.map(b=>b.h?"#".repeat(b.h)+" "+b.text:b.p?b.p:"| "+b.headers.join(" | ")+" |\n| "+b.headers.map(()=>"---").join(" | ")+" |\n"+b.rows.map(r=>"| "+r.join(" | ")+" |").join("\n")).join("\n\n");
  const html=blocks.map(b=>b.h?"<h"+b.h+">"+esc(b.text)+"</h"+b.h+">":b.p?"<p>"+esc(b.p)+"</p>":'<div class="research-table" tabindex="0" role="region" aria-label="'+esc(b.headers.join(", "))+'"><table><thead><tr>'+b.headers.map(h=>'<th scope="col">'+esc(h)+"</th>").join("")+"</tr></thead><tbody>"+b.rows.map(r=>"<tr>"+r.map(c=>"<td>"+esc(c)+"</td>").join("")+"</tr>").join("")+"</tbody></table></div>").join("\n");
  // The numerical supplement is generated independently of the edited paper.
  const files=[
    [out+"/REPORT.md","# Numerical accuracy assessment\n\n"+markdown+"\n\n[Full numerical results and source hashes](results.json). [Conditional field calculations](../2026-12-11-field-engine/REPORT.md).\n"]
  ];
  for(const [path,text] of files) {
    if(checkOnly) { if(readFileSync(resolve(root,path),"utf8")!==text) throw new Error("Stale generated research: "+path); }
    else writeFileSync(resolve(root,path),text);
  }
}
