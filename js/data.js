// Default syllabus, quotes and constants for PROJECT AIR.
// Chapter lists follow the CS Executive (2022 syllabus) study material and are fully editable in the app.

export const SUBJECTS = [
  {
    id: 'jigl', short: 'JIGL', group: 1, color: '#3f78b8',
    name: 'Jurisprudence, Interpretation & General Laws',
    chapters: [
      'Sources of Law', 'Constitution of India', 'Interpretation of Statutes', 'General Clauses Act, 1897',
      'Administrative Laws', 'Law of Torts', 'Law relating to Civil Procedure', 'Law relating to Crimes & its Procedure',
      'Law relating to Evidence', 'Law relating to Specific Relief', 'Law relating to Limitation',
      'Arbitration, Mediation & Conciliation', 'Indian Stamp Law', 'Registration of Documents',
      'Right to Information Law', 'Law relating to Information Technology', 'Contract Law',
      'Law relating to Sale of Goods', 'Law relating to Negotiable Instruments',
    ],
  },
  {
    id: 'cl', short: 'Company Law', group: 1, color: '#c9734a',
    name: 'Company Law & Practice',
    chapters: [
      'Introduction to Company Law', 'Legal Status & Types of Registered Companies', 'Memorandum & Articles of Association',
      'Incorporation of Company & Matters Incidental', 'Shares & Share Capital – Concepts', 'Share Capital – Procedures',
      'Members & Shareholders', 'Debt Instruments', 'Charges', 'Directors', 'Board Composition & Powers',
      'Key Managerial Personnel', 'Meetings of Board & its Committees', 'General Meetings', 'Distribution of Profits (Dividend)',
      'Accounts & Audit', 'Compromise, Arrangements & Amalgamations', 'Dormant Company', 'Inspection, Inquiry & Investigation',
      'Compounding, Adjudication & Special Courts', 'NCLT & NCLAT', 'Corporate Social Responsibility', 'Secretarial Standards',
    ],
  },
  {
    id: 'sbil', short: 'SBIL', group: 1, color: '#16a08a',
    name: 'Setting Up of Business, Industrial & Labour Laws',
    chapters: [
      'Sole Proprietorship, HUF & Partnership', 'Limited Liability Partnership', 'Companies, Co-operatives & Producer Companies',
      'Trusts, Societies & Section 8 Companies', 'Start-ups & MSMEs', 'Business by Non-Residents (Branch / Liaison / Project Office)',
      'Registrations, Licences & Approvals', 'Constitutional Framework of Labour Laws', 'Code on Wages, 2019',
      'Industrial Relations Code, 2020', 'Code on Social Security, 2020', 'Occupational Safety, Health & Working Conditions Code, 2020',
      'Other Labour Legislations',
    ],
  },
  {
    id: 'cafm', short: 'CAFM', group: 1, color: '#b8891a',
    name: 'Corporate Accounting & Financial Management',
    chapters: [
      'Accounting Standards / Ind AS Overview', 'Accounting for Share Capital', 'Buy-back & Redemption of Preference Shares',
      'Issue & Redemption of Debentures', 'Bonus & Right Issue', 'Final Accounts of Companies (Schedule III)',
      'Valuation of Shares & Goodwill', 'Amalgamation & Internal Reconstruction', 'Consolidated Financial Statements',
      'Cash Flow Statement', 'Financial Statement & Ratio Analysis', 'Introduction to Financial Management',
      'Time Value of Money', 'Capital Budgeting', 'Cost of Capital', 'Capital Structure & Leverages',
      'Dividend Decisions', 'Working Capital Management', 'Sources of Finance',
    ],
  },
  {
    id: 'cmsl', short: 'CMSL', group: 2, color: '#c76b8e',
    name: 'Capital Market & Securities Laws',
    chapters: [
      'Capital Market – Overview & Instruments', 'Money Market & Debt Market', 'Securities Contracts (Regulation) Act & Rules',
      'SEBI Act, 1992', 'Depositories Act, 1996', 'Securities Market Intermediaries', 'ICDR Regulations',
      'LODR Regulations', 'SAST (Takeover) Regulations', 'Buy-back of Securities', 'Delisting of Equity Shares',
      'Prohibition of Insider Trading', 'Fraudulent & Unfair Trade Practices', 'Share Based Employee Benefits & Sweat Equity',
      'Issue & Listing of Non-Convertible Securities', 'Mutual Funds', 'Collective Investment Schemes',
      'AIFs, REITs & InvITs', 'Investor Protection & Grievance Redressal',
    ],
  },
  {
    id: 'ecipl', short: 'ECIPL', group: 2, color: '#5b8c3a',
    name: 'Economic, Commercial & Intellectual Property Laws',
    chapters: [
      'Foreign Exchange Management Act, 1999', 'Foreign Direct Investment', 'Overseas Investment',
      'ECB & Trade Credit', 'Foreign Trade Policy & Procedures', 'Competition Act, 2002', 'Consumer Protection Act, 2019',
      'Prevention of Money Laundering Act, 2002', 'Benami & Fugitive Economic Offenders', 'IPR – Introduction',
      'Law of Trademarks', 'Law of Patents', 'Law of Copyright', 'Law of Designs', 'Geographical Indications',
    ],
  },
  {
    id: 'tax', short: 'Tax', group: 2, color: '#7a63b8',
    name: 'Tax Laws & Practice',
    chapters: [
      ['Income Tax', 'Basic Concepts & Residential Status'], ['Income Tax', 'Incomes Exempt from Tax'],
      ['Income Tax', 'Salaries'], ['Income Tax', 'Income from House Property'],
      ['Income Tax', 'Profits & Gains of Business or Profession'], ['Income Tax', 'Capital Gains'],
      ['Income Tax', 'Income from Other Sources'], ['Income Tax', 'Clubbing of Income'],
      ['Income Tax', 'Set-off & Carry Forward of Losses'], ['Income Tax', 'Deductions from Gross Total Income'],
      ['Income Tax', 'Computation of Total Income & Tax (Individuals)'], ['Income Tax', 'Taxation of Companies, Firms & Others'],
      ['Income Tax', 'TDS, TCS & Advance Tax'], ['Income Tax', 'Returns, Assessment & Procedures'],
      ['Income Tax', 'International Taxation Basics'],
      ['GST', 'GST – Introduction & Constitutional Framework'], ['GST', 'Supply under GST'],
      ['GST', 'Levy & Collection (RCM, Composition)'], ['GST', 'Exemptions'], ['GST', 'Time & Value of Supply'],
      ['GST', 'Place of Supply'], ['GST', 'Input Tax Credit'], ['GST', 'Registration'],
      ['GST', 'Tax Invoice, Credit / Debit Notes & E-way Bill'], ['GST', 'Payment, Returns & Refunds'],
      ['GST', 'Assessment, Audit, Demand & Recovery'], ['GST', 'IGST & Miscellaneous'],
      ['Customs', 'Customs – Basic Concepts & Levy'], ['Customs', 'Classification & Valuation'],
      ['Customs', 'Procedures, Duty Drawback & Baggage'],
    ],
  },
];

export const TAX_AREAS = ['Income Tax', 'GST', 'Customs'];

// Placeholder paper dates (group-wise, alternate days). Set the official ICSI dates in Settings.
export const DEFAULT_PAPERS = {
  jigl: '2027-01-18', cmsl: '2027-01-19', cl: '2027-01-20', ecipl: '2027-01-21',
  sbil: '2027-01-22', tax: '2027-01-23', cafm: '2027-01-24',
};

export const DEFAULT_SUBJECT_TARGETS = {
  jigl: { hours: 120, questions: 300 }, cl: { hours: 150, questions: 300 }, sbil: { hours: 100, questions: 250 },
  cafm: { hours: 160, questions: 600 }, cmsl: { hours: 130, questions: 300 }, ecipl: { hours: 100, questions: 250 },
  tax: { hours: 200, questions: 800 },
};

export const STATUSES = [
  ['ns', 'Not Started'], ['learn', 'Learning'], ['done', 'Completed'], ['rev', 'Needs Revision'],
];

export const TEST_SLOTS = ['UT1', 'UT2', 'UT3', 'UT4', 'UT5', 'FT1', 'FT2'];

export const MISTAKE_REASONS = [
  'Concept not clear', 'Calculation error', 'Misread the question', 'Forgot provision / section',
  'Wrong format / presentation', 'Time pressure', 'Silly mistake', 'Never practised this type',
];

export const NOTE_TYPES = [
  ['provision', 'Legal provision'], ['note', 'Short note'], ['question', 'Difficult question'],
  ['mnemonic', 'Mnemonic'], ['formula', 'Formula'], ['lastminute', 'Last-minute list'],
];

export const TASK_TYPES = [
  ['study', 'Study'], ['numerical', 'Numerical practice'], ['revision', 'Revision'], ['test', 'Test / mock'], ['other', 'Other'],
];

export const PRIORITIES = [['high', 'High'], ['med', 'Medium'], ['low', 'Low']];

export const QUOTES = [
  'One chapter at a time. One revision at a time. AIR is built quietly.',
  'Discipline is choosing what you want most over what you want now.',
  'The examination hall rewards the person who practised when nobody was watching.',
  'You do not need a perfect day. You need a completed day.',
  'Revise it once more. The third revision is where confidence lives.',
  'Every section you learn today is a mark you will not lose in January.',
  'Solve it yourself first. Struggle is where tax becomes yours.',
  'Small, boring, consistent hours beat rare heroic ones.',
  'You are not behind. You are exactly where today\'s work begins.',
  'Write the answer like the examiner is tired — clear, structured, with sections quoted.',
  'Your future rank is hidden in today\'s routine.',
  'Mistakes noted are mistakes not repeated.',
  'Read less, recall more. Close the book and test yourself.',
  'Confidence is not a feeling. It is the residue of preparation.',
  'Focus on the next 50 minutes. That is all you have to win.',
  'A missed day is a comma, not a full stop.',
  'Both groups. One attempt. Full effort.',
  'Hard chapters first, while your mind is fresh.',
  'Practice questions until the method feels boring. Then you are ready.',
  'Protect your study hours like they are already marks on your scorecard.',
  'Be the student who finishes the syllabus early and revises calmly.',
  'You started this for a reason. Remember it when it gets hard.',
  'Today: fewer tabs open, more questions solved.',
  'Progress is progress, even when it is slow.',
  'Do the work that your January self will thank you for.',
  'Every mock test is a rehearsal. Take it seriously, review it honestly.',
  'If it is weak, it is next. Attack the weak topic today.',
  'Rest is part of the plan. Burnout is not.',
  'Make the syllabus smaller every single day.',
  'Calm mind, clear answers, quoted sections. That is the target.',
  'The goal is not to study more. It is to study better, every day.',
  'Show up. Log it. Improve it. Repeat.',
  'Your name on the AIR list starts with your name on today\'s timetable.',
  'Hours measure effort. Tests measure readiness. Track both.',
  'Finish the day knowing you gave your best honest effort.',
];
