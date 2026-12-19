# Third-party notices: Dev B

> Owner: Dev B. Only Dev B edits this file.

Offline tools (Node, read at generation time; their data is embedded in `data/chars.json` and `data/numerology81.json`):
shunshi-kangxi-core and shunshi-naming-core (MIT, (c) Shunshi.AI; the 《康熙字典》 text is public domain),
unicode-han-radical-stroke, unicode-pinyin and unicode-simplified-traditional (MIT, (c) Aviv Keller; Unicode Han Database, Unicode License).
Include their MIT license texts in the release notices.
ChineseNames 2025.8 (Bao, H. W. S., 2021; https://github.com/psychbruce/ChineseNames, commit dd948e7): the table `data-csv/givenname.csv` (2,614 characters of given names with the numbers of men and women who carry them, from the national citizen identity database, about 1.2 billion Han Chinese born 1930 to 2008) gives `data/chars-names.json`, which is a derived file. The package is GPL-3; its datasets must follow the Creative Commons licence CC BY-NC-SA 4.0, with a citation of the package, and only for non-commercial purposes. So `data/chars-names.json` is licensed CC BY-NC-SA 4.0 too (attribution, non-commercial, share-alike), and so is every copy of its content. Citation: Bao, H. W. S. (2021). ChineseNames: Chinese Name Database 1930-2008. https://doi.org/10.32614/CRAN.package.ChineseNames. The app names the source next to the suggestions.
The earlier source of this file, @faker-js/faker (MIT, (c) Faker contributors), and the hand-written gender labels built on it are no longer used.
《穷通宝鉴(简)》 (a book of the Qing period, attributed to 余春台) as digitised by the open project 殆知阁: only the stems named by the main sentence of each paragraph, transcribed by Dev A, are in `data/tiaohou.json` (`classic.edition`); no text of the project is copied.
The element schools (`data/chars-elements*`) were supplied by the project owner, who confirms that they may be published; no terms came with them.
pinyin-data (MIT, (c) 2016 mozillazg): `data/chars-readings-*.txt`.
pinyin-pro and pypinyin (both MIT): used only to compare readings (`data/chars-surnames.json`, `data/chars-readings-fixes.json`); none of their data is in the repository.
