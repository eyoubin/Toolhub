import type { TransliterationStandard } from "../../engine/types";
import { russianGostB } from "./russian.gost-b";
import { russianIso9 } from "./russian.iso-9";
import { russianBgnPcgn } from "./russian.bgn-pcgn";
import { russianScientific } from "./russian.scientific";
import { russianInformal } from "./russian.informal";
import { ukrainianNational2010 } from "./ukrainian.national-2010";
import { ukrainianBgnPcgn } from "./ukrainian.bgn-pcgn";
import { bulgarianStreamlined2009 } from "./bulgarian.streamlined-2009";
import { serbianGaj, serbianGajAscii } from "./serbian.gaj";

export const standards: readonly TransliterationStandard[] = [
  russianGostB,
  russianIso9,
  russianBgnPcgn,
  russianScientific,
  russianInformal,
  ukrainianNational2010,
  ukrainianBgnPcgn,
  bulgarianStreamlined2009,
  serbianGaj,
  serbianGajAscii,
];

export const DEFAULT_STANDARD_ID = "ru-gost-b";

export const getStandard = (id: string): TransliterationStandard | undefined =>
  standards.find((standard) => standard.meta.id === id);
