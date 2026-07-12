interface PVGISResponse {
  outputs: {
    monthly: {
      fixed: Array<{
        month: number
        E_m: number
        "H(i)_m": number
      }>
    }
    totals: {
      fixed: {
        E_y: number
        "H(i)_y": number
        SD_y: number
      }
    }
  }
}

export interface PVGISResult {
  annualProductionKwh: number
  monthlyProductionKwh: number[]
  annualIrradiationKwhM2: number
  performanceRatio: number
}

export async function getPVGISData(params: {
  lat: number
  lng: number
  peakPowerKwp: number
  tiltDeg?: number
  azimuthDeg?: number
  lossPct?: number
}): Promise<PVGISResult> {
  const url = new URL("https://re.jrc.ec.europa.eu/api/v5_2/PVcalc")
  url.searchParams.set("lat", params.lat.toString())
  url.searchParams.set("lon", params.lng.toString())
  url.searchParams.set("peakpower", params.peakPowerKwp.toString())
  url.searchParams.set("loss", (params.lossPct ?? 14).toString())
  url.searchParams.set("angle", (params.tiltDeg ?? 30).toString())
  // PVGIS: aspect 0=sur, 180=norte. Default norte (óptimo en hemisferio sur/Argentina).
  url.searchParams.set("aspect", (params.azimuthDeg ?? 180).toString())
  url.searchParams.set("outputformat", "json")

  const res = await fetch(url.toString(), { cache: "no-store" })
  if (!res.ok) throw new Error(`PVGIS API error: ${res.status}`)

  const data: PVGISResponse = await res.json()

  const monthlyProductionKwh = data.outputs.monthly.fixed.map((m) => m.E_m)
  const annualProductionKwh = data.outputs.totals.fixed.E_y
  const annualIrradiationKwhM2 = data.outputs.totals.fixed["H(i)_y"]
  const performanceRatio = annualProductionKwh / (params.peakPowerKwp * annualIrradiationKwhM2)

  return {
    annualProductionKwh,
    monthlyProductionKwh,
    annualIrradiationKwhM2,
    performanceRatio,
  }
}

const ORIENTATION_TO_AZIMUTH: Record<string, number> = {
  Norte: 180,
  Noreste: -135,
  Noroeste: 135,
  Este: -90,
  Oeste: 90,
  Sur: 0,
}

export function orientationToAzimuth(orientation: string | null): number {
  if (!orientation) return 180
  return ORIENTATION_TO_AZIMUTH[orientation] ?? 180
}
