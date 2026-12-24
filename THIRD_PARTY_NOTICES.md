# Third-party notices

The code of this repository is MIT-licensed (`LICENSE`); the licence does not cover the data files, whose terms follow.

Runtime: Preact, @preact/signals (MIT).
Dev/test oracles: lunar-typescript (MIT), astronomy-engine (MIT), fast-check (MIT), Vitest, Biome, jsdom.
Offline tools (Python): astropy and pyerfa (BSD-3-Clause; ERFA is derived from IAU SOFA).
Confirm each license text before the first public release.

## Cities, lunar calendar, 穷通宝鉴 edition

Data sources: GeoNames (CC-BY 4.0, attribution required; read through the `geonamescache` package).

《穷通宝鉴(简)》 (a book of the Qing period, attributed to 余春台) as digitised by the open project 殆知阁 (daizhige.org): only the stems named by the main sentence of each paragraph, transcribed by hand, are in `data/tiaohou.json` (`classic.edition`). The text is old enough to be in the public domain; the digitisation is not copied.

## Characters, readings, names, numerology

Offline tools (Node, read at generation time; their data is embedded in `data/chars.json` and `data/numerology81.json`):
shunshi-kangxi-core and shunshi-naming-core (MIT, (c) Shunshi.AI; the 《康熙字典》 text is public domain),
unicode-han-radical-stroke, unicode-pinyin and unicode-simplified-traditional (MIT, (c) Aviv Keller; Unicode Han Database, Unicode License).
Include their MIT license texts in the release notices.
ChineseNames 2025.8 (Bao, H. W. S., 2021; https://github.com/psychbruce/ChineseNames, commit dd948e7): the table `data-csv/givenname.csv` (2,614 characters of given names with the numbers of men and women who carry them, from the national citizen identity database, about 1.2 billion Han Chinese born 1930 to 2008) gives `data/chars-names.json`, which is a derived file. The package is GPL-3; its datasets must follow the Creative Commons licence CC BY-NC-SA 4.0, with a citation of the package, and only for non-commercial purposes. So `data/chars-names.json` is licensed CC BY-NC-SA 4.0 too (attribution, non-commercial, share-alike), and so is every copy of its content. Citation: Bao, H. W. S. (2021). ChineseNames: Chinese Name Database 1930-2008. https://doi.org/10.32614/CRAN.package.ChineseNames. The app names the source next to the suggestions.
The earlier source of this file, @faker-js/faker (MIT, (c) Faker contributors), and the hand-written gender labels built on it are no longer used.
《穷通宝鉴(简)》 (a book of the Qing period, attributed to 余春台) as digitised by the open project 殆知阁: only the stems named by the main sentence of each paragraph, transcribed by hand, are in `data/tiaohou.json` (`classic.edition`); no text of the project is copied.
The element schools (`data/chars-elements*`) were supplied by the project owner, who confirms that they may be published; no terms came with them.
pinyin-data (MIT, (c) 2016 mozillazg): `data/chars-readings-*.txt`.
cjk-unihan 0.0.3 (MIT, (c) texh; its SQLite file is an old Unihan release, Unicode License), OpenCC ver.1.4.2 (Apache-2.0, (c) Carbo Kuo and contributors) and kangxiDictText (MIT, (c) 7468696e6b; a digitised Kangxi dictionary): read by `tools/gen_chars_strokes_review.py` to look up the Kangxi dictionary's radical and residual strokes and simplified-traditional forms; only the counts derived from them are in `data/chars-strokes-review.json`, none of their data is shipped.

zdic.net (汉典): the Kangxi stroke count printed on a page, read by hand-run `tools/gen_chars_zdic_kangxi.py` into `data/chars-strokes-zdic.json`; only the counts are kept, none of the site's text.

pinyin-pro and pypinyin (both MIT): used only to compare readings (`data/chars-surnames.json`, `data/chars-readings-fixes.json`); none of their data is in the repository.
CHGAT dataset "58M Names" (https://github.com/ZhangDataLab/CHGAT, commit a2e73c6; Pan, Peng, Ling and Zhang, 2023): `data/chars-names-whole.json` is built from its `gd_origin_firstname.csv` (the given names of companies registered with China's State Administration for Industry and Commerce, with the numbers of men and women from a Guangdong government service). The repository has no licence file. The authors answered (relayed by the project owner, 2026-12-19) that there is no licence, that the data is for scientific research, that anyone may use it as they want, that it may be shipped and copied, and that the paper must be cited: Zihao Pan, Kai Peng, Shuai Ling, and Haipeng Zhang. 2023. For the Underrepresented in Gender Bias Research: Chinese Name Gender Prediction with Heterogeneous Graph Attention Network. Proceedings of the AAAI Conference on Artificial Intelligence, V37, 12 (June 2023), 14436-14443. The app names the source next to the suggestions.

`data/chars-luck*`: flags from a character list of zidian.txcx.com (supplied by the project owner), the 吉 lists of kangxizidian.cn (no terms on the pages) and the `lucky` column of the babyname/fate v3.5.4 database (repository MIT, (c) godcong; the origin of the data is not stated). Confirm that they may be published.
