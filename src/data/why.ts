// Each figure was checked against its source on December 22, 2026.
export const whyFacts = [
  {
    id: 'money', book: 'MONEY', figure: '18%',
    text: 'of 15 year olds, on average across OECD countries, scored at or below the lowest level in financial literacy.',
    source: 'OECD, PISA 2022 Results (Volume IV), 2024', url: 'https://www.oecd.org/en/publications/2024/06/pisa-2022-results-volume-iv_125a58b3/full-report/component-9.html',
  },
  {
    id: 'people', book: 'PEOPLE', figure: '+11 points',
    text: 'on the percentile scale for school achievement. That is how much students gained when schools also taught social and emotional skills, in a review of 213 programs.',
    source: 'Durlak and others, Child Development, 2011', url: 'https://ojp.gov/ncjrs/virtual-library/abstracts/impact-enhancing-students-social-and-emotional-learning-meta',
  },
  {
    id: 'next', book: 'WHAT’S NEXT', figure: 'Under 30%',
    text: 'of US high school students feel very prepared for the paths they are thinking about after graduation.',
    source: 'Gallup and Walton Family Foundation, 2025', url: 'https://www.waltonfamilyfoundation.org/about-us/newsroom/most-gen-z-high-schoolers-feel-unprepared-for-life-after-graduation',
  },
  {
    id: 'work', book: 'WORK', figure: 'Nearly 3 in 4',
    text: 'young people aged 15 to 24, across 92 countries, are off track to gain the skills they need for work.',
    source: 'UNICEF and the Education Commission, 2022', url: 'https://www.unicef.org/press-releases/around-3-4-youth-lack-skills-needed-employment-new-report-says',
  },
] as const;
