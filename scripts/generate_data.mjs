import { writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

// Scenario parameters. Output in MWh at 2023-Q1 … 2025-Q4, followed by
// initial renewable %, annualized dispatch trend and intensity parameters.
const fleet = [
  ['A','North Arc',   [79600,82500,84600,85000,86600,88900,90500,94000,98200,102500,107000,111000],35,3,396,17],
  ['B','Pacific Rim', [84500,86000,88100,91200,92800,95100,97300,99500,101300,100800,102400,104500],40,2,360,13],
  ['C','Solar Belt',  [63500,68400,70200,73700,75500,77800,80000,81900,84200,90600,97000,101300],46,3,315,14],
  ['D','East Delta',  [78700,80200,81500,83200,85700,86500,87000,89100,89800,90100,91800,93600],28,1,444,7],
  ['E','West Basin',  [52900,53600,56000,58700,59900,61200,63700,65600,68100,69900,71500,73200],32,2,385,9],
  ['F','South Cape',  [46500,48300,49100,50000,52700,55700,60300,62300,65500,68300,74700,79100],38,1,358,3]
]
const rows = []
for (let i=0; i<12; i++) {
  const quarter = Math.floor(2023+i/4)+'-Q'+(1+i%4)
  for (const [region_id,region_name,series,share,gain,base,drop] of fleet) {
    const generation_mwh = series[i]
    const renewable_mwh = generation_mwh * (share+i*gain+[0,2,1,0][i%4])/100
    const emissions_tco2e = generation_mwh * (base-i*drop+[0,-8,-3,0][i%4])/1000
    rows.push({quarter,region_id,region_name,generation_mwh,renewable_mwh,emissions_tco2e})
  }
}
const save = (ext,body) => writeFileSync(fileURLToPath(new URL('../02_inputs/quarterly_grid_metrics.'+ext,import.meta.url)), body+'\n')
save('json', JSON.stringify(rows,null,2))
save('csv', [Object.keys(rows[0]),...rows.map(Object.values)].map(a=>a.join(',')).join('\n'))
console.log('Synthetic fleet:',rows.length,'region-quarters')
