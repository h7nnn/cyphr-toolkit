export interface SourceEdition {
  id: string;
  title: string;
  year: string;
  copy: string;
  url: string;
}

export interface SourceReading {
  id: string;
  edition: string;
  subject: string;
  title: string;
  locator: string;
  access:
    | 'Printed chart and commentary'
    | 'Edition text'
    | 'Course transcription'
    | 'Contents entry';
  observation: string;
  convention: string;
  check: string;
  links: { label: string; url: string }[];
  methods: string[];
}

const tape = 'https://books.google.com/books?id=DddbfyuHAuwC';
const scan = (leaf: number) =>
  'https://archive.org/details/in.ernet.dli.2015.166248/page/n' + leaf + '/mode/1up';
const commodities = 'https://books.google.com/books?id=sUKR5EC_BBMC';
const wallStreet = 'https://books.google.com/books?id=is2acP3Lm7EC';
const course =
  'https://www.ganngrids.com/__static/2b536c0c314d2829b2ca9a708a53e0f2/w-d-gannmastercommoditiescourse.pdf';

export const sourceEditions: SourceEdition[] = [
  {
    id: 'tape',
    title: 'Truth of the Stock Tape',
    year: '1923',
    copy: 'Financial Guardian Publishing Company. University of Georgia Libraries copy digitized by Google Books.',
    url: tape,
  },
  {
    id: 'selector',
    title: 'Wall Street Stock Selector',
    year: '1930',
    copy: 'Financial Guardian Publishing Company, New York. Edition record and a searchable transcription of the printing.',
    url: 'https://openlibrary.org/books/OL6744369M/Wall_street_stock_selector',
  },
  {
    id: 'commodities',
    title: 'How to Make Profits Trading in Commodities',
    year: '1941',
    copy: 'First publication, W. D. Gann & Son, 1941. The seasonal locator uses the separate Health Research copy cataloged as 1942.',
    url: 'https://books.google.com/books?id=JYm-QQAACAAJ',
  },
  {
    id: 'wall-street',
    title: '45 Years in Wall Street',
    year: '1949',
    copy: 'W. D. Gann, 1949. Chapter titles are cross-checked against the Health Research edition.',
    url: wallStreet,
  },
  {
    id: 'course',
    title: 'Master Commodities Course',
    year: 'Collected lessons',
    copy: 'Wheels in the Sky transcription. Lesson numbers, compilation folios and PDF positions can differ. The records below identify the copy used.',
    url: course,
  },
];

export const sourceReadings: SourceReading[] = [
  {
    id: 'tape-range',
    edition: 'tape',
    subject: 'Period charts',
    title: 'A week on one vertical line',
    locator: 'Studebaker, chart 2 and adjoining text, pp. 76–78',
    access: 'Printed chart and commentary',
    observation:
      'Gann draws one high and low for each week of Studebaker. In the commentary he compares successive weekly ranges, prices and reported sales.',
    convention:
      'The period chart groups the attached bars by a declared local calendar. An endpoint week can contain only the observations supplied.',
    check:
      'Pick one week. Its top must be the largest observed high and its base the smallest observed low. Record how many bars contributed.',
    links: [
      { label: 'Printed chart, p. 77', url: tape + '&pg=PA77' },
      { label: 'Commentary, p. 76', url: tape + '&pg=PA76' },
    ],
    methods: ['period-range-chart', 'volume-range'],
  },
  {
    id: 'tape-swing',
    edition: 'tape',
    subject: 'Swing structure',
    title: 'Date the turning point',
    locator: 'New York Central, chart 5 and adjoining text, pp. 95–96',
    access: 'Printed chart and commentary',
    observation:
      'The New York Central chart connects selected price extremes from 1896 to 1922. Gann dates turns and compares lows reached years apart.',
    convention:
      'The close-pivot instrument requires two closes on each side of an extreme. The point becomes knowable at the close of the second following bar.',
    check:
      'Choose a marked high. Inspect its price bar, its confirmation bar and the first bar eligible for a forward test.',
    links: [
      { label: 'Printed chart, p. 96', url: tape + '&pg=PA98' },
      { label: 'Commentary, p. 95', url: tape + '&pg=PA97' },
    ],
    methods: ['swing', 'ohlc-swing'],
  },
  {
    id: 'tape-three-point',
    edition: 'tape',
    subject: 'Fixed-point reversals',
    title: 'A move measured in points',
    locator: 'U.S. Steel, text p. 104 and chart 7, p. 105',
    access: 'Edition text',
    observation:
      'Gann describes a chart of U.S. Steel movements of three points or more. His example covers October 1916 through December 1917.',
    convention:
      'The instrument uses a stated threshold and closes. It records the extreme and the later close that confirms the reversal. Intrabar paths cannot be recovered from closes.',
    check:
      'Set the threshold to 3 price units. A two-unit retreat leaves the leg open. A retreat of exactly three from the running extreme reaches the threshold.',
    links: [
      { label: 'Commentary, p. 104', url: scan(124) },
      { label: 'U.S. Steel, plate 7', url: scan(125) },
    ],
    methods: ['three-point-chart'],
  },
  {
    id: 'tape-retests',
    edition: 'tape',
    subject: 'Prior extremes',
    title: 'Return to an earlier level',
    locator: 'Chapter XXII, pp. 121–122',
    access: 'Edition text',
    observation:
      'Gann compares a later movement with earlier highs and lows, including how closely prices return to a previous level.',
    convention:
      'The retest instrument identifies earlier extrema with a fixed confirmation rule and checks later observations against a declared tolerance.',
    check:
      'Record both the original extreme and when it was confirmed. A touch recorded before confirmation would use information that was still unavailable.',
    links: [
      { label: 'Printed p. 121', url: scan(141) },
      { label: 'Printed p. 122', url: scan(142) },
    ],
    methods: ['prior-extreme-retests', 'swing'],
  },
  {
    id: 'selector-time',
    edition: 'selector',
    subject: 'Time scale',
    title: 'One instrument, four time scales',
    locator: 'Chapter IV, pp. 44–47, U.S. Cast Iron Pipe',
    access: 'Edition text',
    observation:
      'Gann compares daily, weekly, monthly and yearly charts of the same stock. Similar-looking drawn ranges span very different lengths of elapsed time.',
    convention:
      'The period chart displays actual observation dates and calendar buckets. Explicit session lists can also be used to compare a trading-session count with civil days.',
    check:
      'Aggregate one series by week, then month. Compare how many trades or bars each mark represents before comparing the shape of the two plots.',
    links: [
      { label: 'Read chapter IV', url: scan(256) },
      { label: 'Four charts, p. 46', url: scan(257) },
    ],
    methods: ['period-range-chart', 'count'],
  },
  {
    id: 'selector-strength',
    edition: 'selector',
    subject: 'Comparative strength',
    title: 'Two stocks in the same group',
    locator: 'Chapter IV, pp. 49–50 and chapter VII, pp. 189–190',
    access: 'Edition text',
    observation:
      'Gann compares individual members of a group. The motor-stock discussion names General Motors and White Motors. Later he contrasts tobacco stocks within their industry.',
    convention:
      'Relative strength starts two supplied price series at a common base and compares matched observations. Dividend and split treatment belong to the supplied series.',
    check:
      'At the common starting observation both indexed lines should equal the base. Check both source series and identify the later observation used.',
    links: [
      { label: 'Motor-stock comparison', url: scan(260) },
      { label: 'Tobacco-group example', url: scan(400) },
    ],
    methods: ['relative-strength'],
  },
  {
    id: 'selector-volume',
    edition: 'selector',
    subject: 'Volume and range',
    title: 'Read price alongside turnover',
    locator: 'Chapter V, U.S. Steel volume, pp. 77–78',
    access: 'Edition text',
    observation:
      'Gann compares the duration, size and trading volume of U.S. Steel movements. The quantities describe specific intervals in the stock record.',
    convention:
      'A local volume ratio requires comparable bar units and a historical comparison window. Missing volume and a zero denominator must remain visible.',
    check:
      'Inspect the latest bar and the prior comparison observations. Keep the current bar outside its own baseline and record which volumes are present.',
    links: [{ label: 'Read the U.S. Steel example', url: scan(288) }],
    methods: ['volume-range', 'campaign-comparison'],
  },
  {
    id: 'selector-balance',
    edition: 'selector',
    subject: 'Closing-price record',
    title: 'Count successive closing changes',
    locator: 'Chapter V, pp. 67–73, debit and credit record',
    access: 'Edition text',
    observation:
      'Gann tracks consecutive closing credits and debits and uses a sequence of three in the worked discussion.',
    convention:
      'The instrument declares its repeat count and how an unchanged close changes the running sequence. A count becomes available when the relevant bar closes.',
    check:
      'Mark the direction from each preceding close and compare the count with the displayed ledger. Observe the policy when two closes tie.',
    links: [{ label: 'Read chapter V', url: scan(283) }],
    methods: ['close-balance'],
  },
  {
    id: 'course-half',
    edition: 'course',
    subject: 'Midpoint',
    title: 'Halfway between two extremes',
    locator: '“2-Day Chart Moves Time Turns”, compilation p. 65, PDF p. 68',
    access: 'Course transcription',
    observation:
      'In the May soybean example, the stated high is 436¾ and the low is 201½ cents per bushel. The lesson gives their halfway level as 319⅛.',
    convention:
      'The midpoint instrument takes any two explicit endpoints. It can also divide that selected span into eighths.',
    check:
      '(436.75 + 201.50) / 2 = 319.125 cents per bushel. Half of the high alone gives 218.375 and answers a different question.',
    links: [{ label: 'Read the soybean example', url: course + '#page=68' }],
    methods: ['half', 'extremes'],
  },
  {
    id: 'course-angles',
    edition: 'course',
    subject: 'Scaled angles',
    title: 'Give a diagonal its units',
    locator: 'Lesson p. 13, chart 8 discussion, compilation p. 122, PDF p. 125',
    access: 'Course transcription',
    observation:
      'Gann’s grain example draws two rays from the same low. A 45° rising ray on the stated monthly scale moves one cent per month.',
    convention:
      'The fan defines a reference slope in price units per bar. Changing quote units or elapsed bars changes the numerical scale.',
    check:
      'An anchor of 52 cents per bushel and a rise of one cent per monthly bar give 58 after six bars. Changing only screen zoom leaves the value unchanged.',
    links: [{ label: 'Read the monthly angle example', url: course + '#page=125' }],
    methods: ['fan', 'scale-lens', 'square-grid'],
  },
  {
    id: 'course-reactions',
    edition: 'course',
    subject: 'Price and duration',
    title: 'Compare a reaction in two units',
    locator: 'Lesson GrM-22, compilation p. 61, PDF p. 64',
    access: 'Course transcription',
    observation:
      'The May rye comparison records the size and duration of reactions during a longer movement. It distinguishes price distance, market days and calendar days.',
    convention:
      'The overbalance instrument compares the developing reaction with completed reactions in the same direction. Each ratio needs its own nonzero denominator.',
    check:
      'Compare like units and label the count basis. Price can exceed an earlier reaction while elapsed time is still shorter.',
    links: [{ label: 'Read the May rye comparison', url: course + '#page=64' }],
    methods: ['overbalance', 'campaign-comparison', 'count'],
  },
  {
    id: 'wall-street-percent',
    edition: 'wall-street',
    subject: 'Percentage base',
    title: 'Choose the price behind the percentage',
    locator: 'Chapter IV, percentage of high and low prices',
    access: 'Edition text',
    observation:
      'A table takes the July 1932 low of 40.56 and gives 50.70 for an increase of 25 percent. Other rows take individual highs as the point of departure.',
    convention:
      'The extreme-price instrument lets the reader select the high, low or whole interval as its base. An endpoint percentage and an addition to the endpoint are distinct operations.',
    check:
      'One quarter of 40.56 is 10.14. Add that increment to 40.56 to reproduce the book’s 50.70. Entering the high and low is a separate range construction.',
    links: [
      {
        label: 'Read chapter IV and its table',
        url: 'https://www.scribd.com/document/419520639/vdocuments-mx-gann-wd-45-years-in-wall-street-pdf',
      },
      { label: 'Edition record and contents', url: wallStreet },
    ],
    methods: ['extremes', 'half'],
  },
  {
    id: 'course-season',
    edition: 'course',
    subject: 'Seasonal history',
    title: 'Record the month of an extreme',
    locator: '“Record of High and Low Dates”, compilation p. 84, PDF p. 87',
    access: 'Course transcription',
    observation:
      'Gann asks the reader to keep separate records of the dates on which different commodity options reached extreme highs and lows.',
    convention:
      'The seasonal ledger groups observed bars by local calendar year. It records the months containing the observed yearly high and low, reports ties and exposes the first and last supplied dates.',
    check:
      'A December-only sample cannot establish a full calendar year’s extremes. Inspect each year’s recorded span and which months contributed before comparing frequencies.',
    links: [{ label: 'Read the record-keeping instruction', url: course + '#page=87' }],
    methods: ['seasonal-extremes', 'period-range-chart'],
  },
  {
    id: 'commodities-season',
    edition: 'commodities',
    subject: 'Seasonal history',
    title: 'Keep the contract and calendar attached',
    locator: 'Wheat seasonal trend, 1841–1941, p. 93 in the Health Research listing',
    access: 'Contents entry',
    observation:
      'The indexed section identifies a century of wheat history as its subject. Its particular historical frequency table and contract series have yet to be transcribed here.',
    convention:
      'The seasonal ledger summarizes observed annual extremes. Comparing historical futures contracts across years requires an explicit contract-roll policy.',
    check:
      'List the contract, year and month for each comparison. Record coverage before estimating a seasonal frequency.',
    links: [
      { label: 'Indexed wheat section', url: commodities },
      { label: '1951 edition record', url: 'https://books.google.com/books?id=nXVEAAAAIAAJ' },
    ],
    methods: ['seasonal-extremes', 'period-range-chart', 'count'],
  },
];

export const readingsForMethod = (methodId: string) =>
  sourceReadings.filter((source) => source.methods.includes(methodId));

export const editionFor = (source: SourceReading) =>
  sourceEditions.find((edition) => edition.id === source.edition)!;
