# East Bengaluru · blr-01

This imagery-only release includes 15 USGS Landsat Collection 2 Level-2 Tier 1 acquisitions. The [scene inventory](../config/east-blr/inventory.json) records the original products and links. The [release archive](../data/blr-01.zip) includes the processed imagery, per-scene clear fractions, checksums of the clipped eight-band inputs, attribution, square summaries and pair registration records.

| Window | Sensor | Scenes | Usable pixels | Coverage |
|---|---|---:|---:|---:|
| Jan–Mar 2000 | Landsat 5 TM | 0 | — | Unavailable |
| Jan–Mar 2010 | Landsat 5 TM | 3 | 119,559 | 99.6325% |
| Jan–Mar 2020 | Landsat 8 OLI | 6 | 119,999 | 99.9992% |
| Jan–Mar 2025 | Landsat 8 OLI | 6 | 120,000 | 100% |

The catalogue query for 2000 found no matching Landsat 5 product. Other sensors were excluded. A single Landsat 7 scene would also fail the two-date rule. This is a result for this catalogue, sensor and window only.

## Grid and pixels

The snapped origin is 786960 E, 1437660 N in WGS 84 / UTM zone 43N. Bounds are 786960–798960 E and 1428660–1437660 N. Each of 300 squares has 400 cells of 30 × 30 m. North and west edges belong to the grid. East and south edges are excluded. The top-down viewer uses this local frame for picking and a grid-north camera. The place labels are approximate orientation aids, separate from the raster. The original inputs are 30 m resolution even when zoomed in.

The pipeline reads blue, green, red, NIR, SWIR1, SWIR2, QA_PIXEL and QA_RADSAT from the source grid. It rejects fill, dilated cloud, cloud, shadow, snow, OLI cirrus, any saturation flag and invalid raw values. Clear water remains eligible. Scale raw optical DN by 0.0000275 and subtract 0.2. Reproject continuous data with nodata-aware bilinear interpolation and the valid mask by nearest neighbour. Group by UTC date, then take a per-band median requiring two clear dates at the same pixel. Require at least 90% coverage for a year. Use a shared RGB stretch for the web. Analysis never uses display colours or Web Mercator tiles.

## Alignment

Automated registration compares high-pass texture in 14 × 14 patches using normalized correlation and a subpixel quadratic peak fit. It takes at most one strong match per 80 × 60 region. These are consistency checks on similar features. They cannot establish survey-grade accuracy or detect all local errors.

| Years | Retained matches | Median offset |
|---|---:|---:|
| 2010–2020 | 15 | 3.63 m |
| 2010–2025 | 14 | 4.13 m |
| 2020–2025 | 24 | 2.97 m |

At least ten matches are required. Each retained offset must be at most 15 m. For 2010–2025 the point at column 355, row 140 was excluded after visual review of the changing water edge at Varthur. Its original 34.44 m offset and reason remain in the quality file. Revisit this decision if inputs change.

Landsat 5 and 8 have different spectral responses. Differences in moisture, haze, vegetation and acquisition dates can affect appearance. A pixel may mix surfaces. Colour alone cannot demonstrate a land-cover transition or its cause. No model was trained on these scenes for this release. Estimated change stays unavailable pending reviewed labels and direct transition validation.

## Sources and rights

Landsat imagery courtesy of the U.S. Geological Survey. CHRONOS redistributed derived optical composites with attribution. Source products were accessed through the [Microsoft Planetary Computer catalogue](https://planetarycomputer.microsoft.com/dataset/landsat-c2-l2). See [USGS surface reflectance](https://www.usgs.gov/landsat-missions/landsat-collection-2-surface-reflectance) and [quality bands](https://www.usgs.gov/landsat-missions/landsat-collection-2-quality-assessment-bands). The release contains no third-party historical training labels, modern street imagery or private credentials.

The viewer uses CesiumJS, React, proj4, Lucide, Space Grotesk, Inter and IBM Plex Mono. See the pinned dependencies for their licences. The app does not contact Cesium ion. No hosted deployment, usability study, formal accuracy audit or network performance benchmark is included.
