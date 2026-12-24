# Material sources

Generated from `src/data` by `npm run docs`. Sources were checked on 24 December 2026.

Gaps are left as gaps. "Unavailable" means no figure we were willing to cite was found, not that none exists.

## Properties used

| Material | k through / in plane, W/(m·K) | Uncertainty range | Density, kg/m³ | cp, J/(kg·K) | Limit, °C | Price, $/kg | kg CO₂e/kg |
|---|---|---|---|---|---|---|---|
| Copper C11000 | 388 / 388 | 97 to 103% | 8960 | 385 | unavailable | 10.8 | 3.52 |
| Aluminum 6061-T6 | 167 / 167 | 93 to 102% | 2699 | 954 | unavailable | 3.968 | 14.8 |
| Isotropic graphite AXF-5Q | 95 / 95 | 90 to 110% | 1780 | unavailable | 450 | unavailable | unavailable |
| Pyrolytic graphite sheet, 100 µm | 15 / 700 | 85 to 115% | 850 | unavailable | 400 | unavailable | unavailable |
| Silicon | 130 / 130 | 75 to 115% | 2329 | 700 | unavailable | unavailable | unavailable |
| Silicon carbide, sintered | 114 / 114 | 92 to 108% | 3160 | 715 | 1650 | unavailable | unavailable |
| Aluminum nitride | 160 / 160 | 88 to 113% | 3260 | 740 | 700 | unavailable | unavailable |
| Aluminum oxide, 99.5% | 33 / 33 | 90 to 106% | 3984 | 755 | 1750 | unavailable | unavailable |
| CVD diamond TM180 | 1800 / 1800 | 83 to 105% | 3520 | 520 | unavailable | unavailable | unavailable |
| Copper–chromium–diamond, 50 vol% | 658 / 658 | 75 to 105% | 6240 | unavailable | unavailable | unavailable | unavailable |
| Copper–diamond, commercial (measured) | 223 / 223 | 95 to 105% | 5499 | 439 | unavailable | unavailable | unavailable |
| Thermal grease X23-7921-5 | 6 / 6 | 75 to 105% | 2800 | unavailable | unavailable | unavailable | unavailable |
| Gap pad TGP 5000 | 5 / 5 | 85 to 105% | 3600 | 1000 | 200 | unavailable | unavailable |
| Indium solder TIM | 86 / 86 | 85 to 102% | 7310 | unavailable | 157 | 370 | unavailable |
| Boron nitride–epoxy, densified | 7 / 7 | 43 to 105% | 1720 | unavailable | unavailable | unavailable | unavailable |

## Origin of each value

### Copper C11000

- Conductivity: [Thermal Conductivity: What is it and Why You Should Care](https://www.digikey.hk/en/articles/thermal-conductivity-what-is-it-and-why-you-should-care), DigiKey, Accessed Dec 2026. Bulk table: C11000 copper 388, 6061-T6 aluminum 167 W/m·K.
- Conductivity, upper range: [Introduction to Copper: Fact Sheets](https://copper.org/publications/newsletters/innovations/2001/08/intro_fac.php), Copper Development Association, Aug 2001. High-conductivity copper 397 W/m·K at 20 °C (upper end of our range).
- Density: [X-Ray Mass Attenuation Coefficients, Table 1](https://physics.nist.gov/PhysRefData/XrayMassCoef/tab1.html), NIST, Accessed Dec 2026. Elemental densities: Cu 8.960, In 7.310 g/cm³. Aluminum entry used for 6061.
- Specific heat (cited value): [Thermal Characterization and Properties of a Copper-Diamond Composite (SAND2014-17329)](https://www.osti.gov/servlets/purl/1322267), Sandia National Laboratories, Sep 2014. Commercial hot-pressed part, about 66 vol% diamond: 223 W/m·K, 5.499 g/cm³, 438.9 J/kg·K at room temperature.
- Price: [Mineral Commodity Summaries 2026](https://pubs.usgs.gov/periodicals/mcs2026/mcs2026.pdf), U.S. Geological Survey, Feb 2026. 2025 estimated U.S. averages: copper cathode 490 ¢/lb, aluminum ingot 180 ¢/lb, indium $370/kg (table value; the text of the same chapter says $390).
- Embodied carbon: [Copper Cathode Life Cycle Assessment Summary Report, Global 2026](https://internationalcopper.org/wp-content/uploads/2026/10/ICA-LCA-Global-Summary-2026.pdf), International Copper Association, 2026. 3.52 kg CO2e per kg copper cathode, cradle to gate.
- Joint resistance: Assumption: 2 mm²·K/W for a well-made bonded or soldered joint. Applies only when this layer meets another solid directly; set to zero over a thermal interface layer.
- Assumption: Price is for cathode metal, not a machined part.

### Aluminum 6061-T6

- Conductivity: [Thermal Conductivity: What is it and Why You Should Care](https://www.digikey.hk/en/articles/thermal-conductivity-what-is-it-and-why-you-should-care), DigiKey, Accessed Dec 2026. Bulk table: C11000 copper 388, 6061-T6 aluminum 167 W/m·K.
- Conductivity, lower range; specific heat: [Material Properties: 6061-T6 Aluminum (UNS A96061)](https://trc.nist.gov/cryogenics/materials/6061%20Aluminum/6061_T6Aluminum_rev.htm), NIST Cryogenics, Accessed Dec 2026. Curve fits evaluated at 300 K: 155 W/m·K, 954 J/kg·K (±5%).
- Density (pure aluminum): [X-Ray Mass Attenuation Coefficients, Table 1](https://physics.nist.gov/PhysRefData/XrayMassCoef/tab1.html), NIST, Accessed Dec 2026. Elemental densities: Cu 8.960, In 7.310 g/cm³. Aluminum entry used for 6061.
- Price: [Mineral Commodity Summaries 2026](https://pubs.usgs.gov/periodicals/mcs2026/mcs2026.pdf), U.S. Geological Survey, Feb 2026. 2025 estimated U.S. averages: copper cathode 490 ¢/lb, aluminum ingot 180 ¢/lb, indium $370/kg (table value; the text of the same chapter says $390).
- Embodied carbon: [Low carbon aluminium factsheet](https://international-aluminium.org/landing/low-carbon-aluminium-factsheet/), International Aluminium Institute, 2025. 14.8 t CO2e per tonne primary aluminium, 2023 global average. Primary metal only; recycled metal is far lower.
- Joint resistance: Assumption: 2 mm²·K/W for a well-made bonded or soldered joint. Applies only when this layer meets another solid directly; set to zero over a thermal interface layer.
- Assumption: Density of pure aluminum used for the alloy.
- Assumption: Price and carbon are for primary ingot, not alloyed plate.

### Isotropic graphite AXF-5Q

- Conductivity, density, temperature limit: [Typical Properties of Industrial Graphite Grades](https://poco.entegris.com/en/home/resources/reference-materials/spec-sheet/industrial-graphite-grade-chart.html?download=1), Entegris POCO Materials, Accessed Dec 2026. AXF-5Q: 95 W/m·K (listed as an estimated value), 1.78 g/cm³, oxidation threshold 450 °C.
- Joint resistance: Assumption: 2 mm²·K/W for a well-made bonded or soldered joint. Applies only when this layer meets another solid directly; set to zero over a thermal interface layer.
- Assumption: Supplier lists conductivity as an estimated value.
- Assumption: About 20% porosity: not leak-tight without sealing.

### Pyrolytic graphite sheet, 100 µm

- In-plane conductivity, density, temperature limit: [“PGS” Graphite Sheets, type EYG](https://www.farnell.com/datasheets/3228294.pdf), Panasonic Industry, 1 Apr 2021. Characteristics table: 100 µm sheet 700 W/m·K and 0.85 g/cm³; 50 µm sheet 1300 W/m·K and 1.70 g/cm³; withstands 400 °C.
- Through-plane conductivity: [Pyrolytic Graphite Sheet (PGS) product deck](https://www.sierraic.com/buy_online/download/datasheet/664117/EYGS131810), Panasonic Industrial Company, 6 Jan 2005. c-axis conductivity of approximately 15 W/m·K, for the 100 µm sheet.
- Joint resistance: Assumption: 2 mm²·K/W for a well-made bonded or soldered joint. Applies only when this layer meets another solid directly; set to zero over a thermal interface layer.
- Assumption: Strongly anisotropic: about 47 times more conductive in plane than through it.
- Assumption: Through-plane value is an approximate figure from an older document for the same thickness.

### Silicon

- All properties: [Si: Thermal properties; Mechanical properties](https://www.ioffe.ru/SVA/NSM/Semicond/Si/thermal.html), Ioffe Institute NSM Archive, Accessed Dec 2026. 130 W/m·K, 700 J/kg·K; density 2.329 g/cm³ on the companion page.
- Joint resistance: Assumption: 2 mm²·K/W for a well-made bonded or soldered joint. Applies only when this layer meets another solid directly; set to zero over a thermal interface layer.
- Assumption: Room-temperature value. Conductivity falls as silicon warms, so the uncertainty range is skewed low.

### Silicon carbide, sintered

- Conductivity, density, specific heat: [Property Data Summary: Sintered Silicon Carbide](https://srdata.nist.gov/CeramicDataPortal/Pds/Scdscs), NIST Ceramics Data Portal (SRD 30), Accessed Dec 2026. 114 W/m·K (±8%), 3.16 g/cm³, 715 J/kg·K at 20 °C.
- Temperature limit, electrical class: [Silicon Carbide, SiC Ceramic Properties](https://accuratus.com/silicar.html), Accuratus, 2013. Maximum use temperature 1650 °C; resistivity 10² to 10⁶ ohm·cm, dopant dependent.
- Joint resistance: Assumption: 2 mm²·K/W for a well-made bonded or soldered joint. Applies only when this layer meets another solid directly; set to zero over a thermal interface layer.
- Assumption: Resistivity depends on doping, so it is not counted as electrical insulation.

### Aluminum nitride

- All properties: [Aluminum Nitride, AlN Ceramic Properties](https://accuratus.com/alumni.html), Accuratus, 2013. 140 to 180 W/m·K, 3.26 g/cm³, 740 J/kg·K, surface oxidation in air above 700 °C.
- Joint resistance: Assumption: 2 mm²·K/W for a well-made bonded or soldered joint. Applies only when this layer meets another solid directly; set to zero over a thermal interface layer.
- Assumption: Midpoint of the supplier range of 140 to 180 W/m·K.

### Aluminum oxide, 99.5%

- Conductivity, density, specific heat: [Property Data Summary: Sintered Alumina (99.5% or purer)](https://srdata.nist.gov/CeramicDataPortal/Pds/Scdaos), NIST Ceramics Data Portal, Accessed Dec 2026. 33 ± 2 W/m·K, 3.984 g/cm³, 755 J/kg·K at 20 °C.
- Temperature limit, electrical class: [Aluminum Oxide, Al2O3 Ceramic Properties](https://accuratus.com/alumox.html), Accuratus, 2013. 99.5% grade: maximum use temperature 1750 °C, resistivity above 10¹⁴ ohm·cm.
- Joint resistance: Assumption: 2 mm²·K/W for a well-made bonded or soldered joint. Applies only when this layer meets another solid directly; set to zero over a thermal interface layer.
- Assumption: Values at 20 °C.

### CVD diamond TM180

- All properties: [Diamond is Precious for Thermal Dissipation](https://www.mwrf.com/technologies/article/21848133/diamond-is-precious-for-thermal-dissipation), Microwaves & RF (Element Six Diafilm TM grades), 2 Mar 2017. TM180: above 1800 W/m·K at 300 K and above 1500 at 425 K; 3.52 g/cm³; 520 J/kg·K.
- Joint resistance: Assumption: 2 mm²·K/W for a well-made bonded or soldered joint. Applies only when this layer meets another solid directly; set to zero over a thermal interface layer.
- Assumption: Datasheet minimum at 300 K; lower range follows the 425 K value.
- Assumption: Isotropy assumed.

### Copper–chromium–diamond, 50 vol%

- Conductivity: [Thermal conductivity enhancement of copper–diamond composites by sintering with chromium additive](https://link.springer.com/doi/10.1007/s10973-013-3604-3), Mańkowski et al. J. Therm. Anal. Calorim. 116, 881–885, 2014. 50 vol% diamond: 658 W/m·K at 50 °C. The authors quote an ideal-interface Maxwell value of 842.1 W/m·K for the same mixture.
- Joint resistance: Assumption: 2 mm²·K/W for a well-made bonded or soldered joint. Applies only when this layer meets another solid directly; set to zero over a thermal interface layer.
- Assumption: Best laboratory value, measured at 50 °C.
- Assumption: Density is a rule-of-mixtures estimate from 8960 and 3520 kg/m³, ignoring chromium and porosity.

### Copper–diamond, commercial (measured)

- All properties: [Thermal Characterization and Properties of a Copper-Diamond Composite (SAND2014-17329)](https://www.osti.gov/servlets/purl/1322267), Sandia National Laboratories, Sep 2014. Commercial hot-pressed part, about 66 vol% diamond: 223 W/m·K, 5.499 g/cm³, 438.9 J/kg·K at room temperature.
- Joint resistance: Assumption: 2 mm²·K/W for a well-made bonded or soldered joint. Applies only when this layer meets another solid directly; set to zero over a thermal interface layer.
- Assumption: Measured through the thickness; assumed isotropic.

### Thermal grease X23-7921-5

- Conductivity, density, resistance: [X23-7921-5 Technical Data Sheet](https://cdn.microsi.com/wp-content/uploads/2019/07/X23-7921-5-TDS-July-2019-.pdf), Shin-Etsu MicroSi, Jul 2019. 6.0 W/m·K, specific gravity 2.8, thermal resistance 5.0 mm²·K/W at a 25 µm bond line.
- Joint resistance: Derived: datasheet total of 5.0 mm²·K/W at 25 µm, minus 25 µm ÷ 6.0 W/m·K = 4.17.
- Assumption: Aluminum-filled, so conservatively not counted as electrical insulation.
- Assumption: Pump-out and ageing are not modeled.

### Gap pad TGP 5000

- All properties: [BERGQUIST GAP PAD TGP 5000](https://www.henkel-adhesives.com/ca/en/product/thermal-gap-pad-materials/bergquist_gap_padtgp5000.html), Henkel, Accessed Dec 2026. 5.0 W/m·K, 3.6 g/cm³, 1000 J/kg·K, 0.508 to 3.175 mm, −60 to 200 °C.
- Joint resistance: Assumption: 10 mm²·K/W. The product page gives no contact value.
- Assumption: Compression under load is not modeled.

### Indium solder TIM

- Conductivity, melting point: [Indium Based Solder Thermal Interface Materials, PDS 100407 R0](https://www.indium.com/wp-content/uploads/2025/08/Indium-Based-Solder-Thermal-Interface-Materials-PDS-100407-R0.pdf), Indium Corporation, 2025. 86 W/m·K, melting point about 157 °C.
- Interface resistance: [Thermal interface materials (product page)](https://www.indium.com/tw/products/thermal-interface-materials/), Indium Corporation, Accessed Dec 2026. Metal TIM interface resistance figure of 0.02 cm²·°C/W, i.e. 2 mm²·K/W.
- Density: [X-Ray Mass Attenuation Coefficients, Table 1](https://physics.nist.gov/PhysRefData/XrayMassCoef/tab1.html), NIST, Accessed Dec 2026. Elemental densities: Cu 8.960, In 7.310 g/cm³. Aluminum entry used for 6061.
- Price: [Mineral Commodity Summaries 2026](https://pubs.usgs.gov/periodicals/mcs2026/mcs2026.pdf), U.S. Geological Survey, Feb 2026. 2025 estimated U.S. averages: copper cathode 490 ¢/lb, aluminum ingot 180 ¢/lb, indium $370/kg (table value; the text of the same chapter says $390).
- Joint resistance: Derived estimate: supplier figure of 2 mm²·K/W total, minus about 1 mm²·K/W for a 90 µm bond line at 86 W/m·K.
- Assumption: Void-free joint assumed.
- Assumption: Between a lid and a cold plate this would normally be a compressible foil, whose joint resistance may differ.

### Boron nitride–epoxy, densified

- Conductivity, density: [Densification: A Route towards Enhanced Thermal Conductivity of Epoxy Composites](https://pubmed.ncbi.nlm.nih.gov/33477305/), Moradi et al. Polymers 13(2), 286, 17 Jan 2021. BN-filled epoxy: about 3 W/m·K cured at ambient pressure, about 7 W/m·K densified; density 1.55 to 1.72 g/cm³.
- Joint resistance: Assumption: 5 mm²·K/W. Not reported in the source.
- Assumption: Laboratory result; the same mixture cured without pressure gave about 3 W/m·K, which sets the lower range.

## How each source was read

"Full" means the document or data page itself was opened. "Excerpt" means only an abstract, search extract or page summary was available, so those are the first to re-check.

| Source | Publisher | Read |
|---|---|---|
| [Thermal Conductivity: What is it and Why You Should Care](https://www.digikey.hk/en/articles/thermal-conductivity-what-is-it-and-why-you-should-care) | DigiKey | Excerpt |
| [Introduction to Copper: Fact Sheets](https://copper.org/publications/newsletters/innovations/2001/08/intro_fac.php) | Copper Development Association | Excerpt |
| [Material Properties: 6061-T6 Aluminum (UNS A96061)](https://trc.nist.gov/cryogenics/materials/6061%20Aluminum/6061_T6Aluminum_rev.htm) | NIST Cryogenics | Full |
| [X-Ray Mass Attenuation Coefficients, Table 1](https://physics.nist.gov/PhysRefData/XrayMassCoef/tab1.html) | NIST | Full |
| [Thermal Characterization and Properties of a Copper-Diamond Composite (SAND2014-17329)](https://www.osti.gov/servlets/purl/1322267) | Sandia National Laboratories | Full |
| [Thermal conductivity enhancement of copper–diamond composites by sintering with chromium additive](https://link.springer.com/doi/10.1007/s10973-013-3604-3) | Mańkowski et al. J. Therm. Anal. Calorim. 116, 881–885 | Excerpt |
| [“PGS” Graphite Sheets, type EYG](https://www.farnell.com/datasheets/3228294.pdf) | Panasonic Industry | Full |
| [Pyrolytic Graphite Sheet (PGS) product deck](https://www.sierraic.com/buy_online/download/datasheet/664117/EYGS131810) | Panasonic Industrial Company | Excerpt |
| [Typical Properties of Industrial Graphite Grades](https://poco.entegris.com/en/home/resources/reference-materials/spec-sheet/industrial-graphite-grade-chart.html?download=1) | Entegris POCO Materials | Full |
| [Si: Thermal properties; Mechanical properties](https://www.ioffe.ru/SVA/NSM/Semicond/Si/thermal.html) | Ioffe Institute NSM Archive | Excerpt |
| [Property Data Summary: Sintered Silicon Carbide](https://srdata.nist.gov/CeramicDataPortal/Pds/Scdscs) | NIST Ceramics Data Portal (SRD 30) | Full |
| [Silicon Carbide, SiC Ceramic Properties](https://accuratus.com/silicar.html) | Accuratus | Full |
| [Property Data Summary: Sintered Alumina (99.5% or purer)](https://srdata.nist.gov/CeramicDataPortal/Pds/Scdaos) | NIST Ceramics Data Portal | Full |
| [Aluminum Oxide, Al2O3 Ceramic Properties](https://accuratus.com/alumox.html) | Accuratus | Full |
| [Aluminum Nitride, AlN Ceramic Properties](https://accuratus.com/alumni.html) | Accuratus | Full |
| [Boron Nitride, BN Ceramic Properties (hot-pressed grade BO)](https://accuratus.com/boron.html) | Accuratus | Full |
| [Densification: A Route towards Enhanced Thermal Conductivity of Epoxy Composites](https://pubmed.ncbi.nlm.nih.gov/33477305/) | Moradi et al. Polymers 13(2), 286 | Excerpt |
| [Thermal Conductivity and Cure Kinetics of Epoxy-Boron Nitride Composites: A Review](https://pmc.ncbi.nlm.nih.gov/articles/PMC7476057) | Materials (MDPI) 13, 3634 | Excerpt |
| [Diamond is Precious for Thermal Dissipation](https://www.mwrf.com/technologies/article/21848133/diamond-is-precious-for-thermal-dissipation) | Microwaves & RF (Element Six Diafilm TM grades) | Full |
| [X23-7921-5 Technical Data Sheet](https://cdn.microsi.com/wp-content/uploads/2019/07/X23-7921-5-TDS-July-2019-.pdf) | Shin-Etsu MicroSi | Full |
| [BERGQUIST GAP PAD TGP 5000](https://www.henkel-adhesives.com/ca/en/product/thermal-gap-pad-materials/bergquist_gap_padtgp5000.html) | Henkel | Excerpt |
| [Indium Based Solder Thermal Interface Materials, PDS 100407 R0](https://www.indium.com/wp-content/uploads/2025/08/Indium-Based-Solder-Thermal-Interface-Materials-PDS-100407-R0.pdf) | Indium Corporation | Full |
| [Thermal interface materials (product page)](https://www.indium.com/tw/products/thermal-interface-materials/) | Indium Corporation | Excerpt |
| [Mineral Commodity Summaries 2026](https://pubs.usgs.gov/periodicals/mcs2026/mcs2026.pdf) | U.S. Geological Survey | Full |
| [Copper Cathode Life Cycle Assessment Summary Report, Global 2026](https://internationalcopper.org/wp-content/uploads/2026/10/ICA-LCA-Global-Summary-2026.pdf) | International Copper Association | Full |
| [Low carbon aluminium factsheet](https://international-aluminium.org/landing/low-carbon-aluminium-factsheet/) | International Aluminium Institute | Full |
| [NVIDIA Hopper Architecture In-Depth](https://developer.nvidia.com/blog/nvidia-hopper-architecture-in-depth/) | NVIDIA Developer Blog | Excerpt |
| [Cooling Channel Design Optimization for High Power Multi-Chip Packages (DETC2026-195024)](https://arxiv.org/pdf/2605.20657) | arXiv 2605.20657 | Full |
| [Thermal Spreading Resistance of Eccentric Heat Sources on Rectangular Flux Channels](https://uwaterloo.ca/microelectronics-heat-transfer-laboratory/sites/default/files/uploads/documents/spreading_resistance_3-mhtl03-1.pdf) | Muzychka, Culham, Yovanovich. J. Electronic Packaging 125 | Excerpt |
| [Thermal Spreading Resistance in Compound and Orthotropic Systems](https://uwaterloo.ca/microelectronics-heat-transfer-laboratory/sites/default/files/uploads/documents/spreading_resistance_3-mhtl04-27.pdf) | Muzychka, Yovanovich, Culham. J. Thermophysics and Heat Transfer 18(1) | Excerpt |
| [The Heat Transfer in Solids Interface, COMSOL 6.3](https://doc.comsol.com/6.3/doc/com.comsol.help.heat/heat_ug_interfaces.08.31.html) | COMSOL | Excerpt |
| [Best Practices Guide for Energy-Efficient Data Center Design](https://www.energy.gov/sites/default/files/2024-07/best-practice-guide-data-center-design_0.pdf) | U.S. DOE / NREL | Full |
| [eGRID Summary Data, eGRID2023](https://www.epa.gov/egrid/summary-data) | U.S. EPA | Excerpt |

## Two conflicts worth knowing about

- **Copper–diamond.** Sandia measured a commercial part at 223 W/(m·K), below copper. Mańkowski et al. reached 658 W/(m·K) in the lab with chromium. Both are in the library, because choosing only the flattering one would mislead.
- **Indium price.** USGS lists $370/kg in its table and $390/kg in the text of the same chapter. We use the table.
