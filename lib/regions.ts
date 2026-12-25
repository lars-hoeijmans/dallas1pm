// Names for the region codes that come with a visit (ISO 3166-2), for the countries the band plays in and around.
const names: Record<string, string> = {
  NL: 'DR Drenthe,FL Flevoland,FR Friesland,GE Gelderland,GR Groningen,LI Limburg,NB Noord-Brabant,NH Noord-Holland,OV Overijssel,UT Utrecht,ZE Zeeland,ZH Zuid-Holland',
  BE: 'BRU Brussels,VLG Flanders,WAL Wallonia,VAN Antwerp,VBR Flemish Brabant,VLI Limburg,VOV East Flanders,VWV West Flanders,WBR Walloon Brabant,WHT Hainaut,WLG Liège,WLX Luxembourg,WNA Namur',
  DE: 'BW Baden-Württemberg,BY Bavaria,BE Berlin,BB Brandenburg,HB Bremen,HH Hamburg,HE Hesse,MV Mecklenburg-Vorpommern,NI Lower Saxony,NW North Rhine-Westphalia,RP Rhineland-Palatinate,SL Saarland,SN Saxony,ST Saxony-Anhalt,SH Schleswig-Holstein,TH Thuringia',
  GB: 'ENG England,SCT Scotland,WLS Wales,NIR Northern Ireland',
  AT: '1 Burgenland,2 Carinthia,3 Lower Austria,4 Upper Austria,5 Salzburg,6 Styria,7 Tyrol,8 Vorarlberg,9 Vienna',
  FR: 'ARA Auvergne-Rhône-Alpes,BFC Bourgogne-Franche-Comté,BRE Brittany,CVL Centre-Val de Loire,COR Corsica,GES Grand Est,HDF Hauts-de-France,IDF Île-de-France,NOR Normandy,NAQ Nouvelle-Aquitaine,OCC Occitanie,PDL Pays de la Loire,PAC Provence-Alpes-Côte d’Azur',
};
const lookup = Object.fromEntries(Object.entries(names).flatMap(([c, all]) => all.split(',').map((r) => { const i = r.indexOf(' '); return [`${c}-${r.slice(0, i)}`, r.slice(i + 1)]; })));
export const regionName = (country: string, region: string) => lookup[`${country}-${region}`] ?? (region ? `Region ${region}` : '');
const countries = new Intl.DisplayNames('en-GB', { type: 'region' });
export function countryName(code: string) { try { return /^[A-Z]{2}$/.test(code) ? countries.of(code) ?? code : 'Unknown'; } catch { return code; } }
