import { ExamTrack, QuizQuestion } from '../types/fedprep';

export interface PracticeQuizPreset {
  id: string;
  title: string;
  examTrack: ExamTrack;
  subject: string;
  topic: string;
  difficulty: 'easy' | 'medium' | 'hard';
  questions: QuizQuestion[];
}

export const PRACTICE_QUIZZES: PracticeQuizPreset[] = [
  {
    id: 'hssc_physics_core',
    title: 'Electrostatics & Current Electricity',
    examTrack: 'FBISE_HSSC',
    subject: 'Physics',
    topic: 'Coulomb Law & Ohm Law',
    difficulty: 'medium',
    questions: [
      {
        question: 'If the distance between two point charges is doubled, the electrostatic force between them becomes:',
        options: ['Half', 'One-fourth', 'Double', 'Four times'],
        correctIndex: 1,
        explanation: 'By Coulomb law, F is inversely proportional to r². Doubling r makes F become 1/4 of the original value.',
      },
      {
        question: 'The SI unit of electric field intensity is:',
        options: ['Newton-Coulomb', 'Joule/Coulomb', 'Newton/Coulomb', 'Volt-meter'],
        correctIndex: 2,
        explanation: 'E = F/q, so electric field intensity has SI unit N/C (also equivalent to V/m).',
      },
      {
        question: 'When resistors are connected in parallel, the equivalent resistance is always:',
        options: [
          'Greater than the largest resistor',
          'Equal to the sum of resistances',
          'Smaller than the smallest resistor',
          'Equal to the average resistance',
        ],
        correctIndex: 2,
        explanation: 'In parallel, 1/R_eq = 1/R1 + 1/R2 + ..., so R_eq is strictly less than the smallest branch resistance.',
      },
      {
        question: 'Which law represents the conservation of energy in an electrical circuit?',
        options: ['Kirchhoff Current Law', 'Kirchhoff Voltage Law', 'Coulomb Law', 'Faraday Law'],
        correctIndex: 1,
        explanation: 'Kirchhoff Voltage Law (KVL) states that the algebraic sum of potential changes around a closed loop is zero, expressing conservation of energy.',
      },
      {
        question: 'A 10 Ω resistor carries a current of 2 A. What is the power dissipated?',
        options: ['5 W', '20 W', '40 W', '100 W'],
        correctIndex: 2,
        explanation: 'Power P = I²R = (2)² × 10 = 40 W.',
      },
    ],
  },
  {
    id: 'hssc_chem_equilibrium',
    title: 'Chemical Equilibrium & Acids',
    examTrack: 'FBISE_HSSC',
    subject: 'Chemistry',
    topic: 'Le Chatelier Principle & pH',
    difficulty: 'medium',
    questions: [
      {
        question: 'According to Le Chatelier principle, increasing temperature shifts an exothermic equilibrium:',
        options: ['Toward products', 'Toward reactants', 'No shift occurs', 'Only increases pressure'],
        correctIndex: 1,
        explanation: 'Heat acts like a product in an exothermic reaction; adding heat drives equilibrium backward toward reactants.',
      },
      {
        question: 'What is the pH of a 0.01 M HCl aqueous solution at 25°C?',
        options: ['1', '2', '3', '12'],
        correctIndex: 1,
        explanation: 'HCl is a strong monoprotic acid: [H⁺] = 10⁻² M, so pH = -log(10⁻²) = 2.',
      },
      {
        question: 'A catalyst changes the value of the equilibrium constant (Kc) by:',
        options: ['Increasing it', 'Decreasing it', 'Leaving it unchanged', 'Doubling it'],
        correctIndex: 2,
        explanation: 'A catalyst accelerates both forward and reverse rates equally, helping reach equilibrium faster without altering Kc.',
      },
      {
        question: 'Which pair represents a Brønsted-Lowry conjugate acid-base pair?',
        options: ['HCl and NaOH', 'NH4⁺ and NH3', 'H2O and O2', 'CO2 and CO'],
        correctIndex: 1,
        explanation: 'Conjugate acid-base pairs differ by exactly one proton (H⁺): NH4⁺ loses H⁺ to form NH3.',
      },
      {
        question: 'Which condition favors a higher yield of ammonia in the Haber process (N2 + 3H2 ⇌ 2NH3, ΔH < 0)?',
        options: ['High pressure and moderate-low temperature', 'Low pressure and high temperature', 'Removing catalyst', 'Adding more NH3'],
        correctIndex: 0,
        explanation: 'Forward reaction produces fewer moles of gas (4 → 2) and is exothermic, so high pressure and lower temperature favor yield.',
      },
    ],
  },
  {
    id: 'css_pak_affairs',
    title: 'Pakistan Affairs & Constitutional Milestones',
    examTrack: 'CSS_PMS',
    subject: 'Pakistan Affairs',
    topic: 'History & Governance',
    difficulty: 'medium',
    questions: [
      {
        question: 'The Objectives Resolution was passed by the Constituent Assembly of Pakistan on:',
        options: ['14 August 1947', '12 March 1949', '23 March 1956', '14 August 1973'],
        correctIndex: 1,
        explanation: 'Prime Minister Liaquat Ali Khan moved the Objectives Resolution, adopted on 12 March 1949.',
      },
      {
        question: 'The 18th Constitutional Amendment to the 1973 Constitution was enacted in:',
        options: ['2006', '2008', '2010', '2013'],
        correctIndex: 2,
        explanation: 'Passed in April 2010, the 18th Amendment restored parliamentary supremacy and devolved major powers to provinces.',
      },
      {
        question: 'The Indus Waters Treaty between Pakistan and India was brokered by the World Bank in:',
        options: ['1954', '1960', '1965', '1971'],
        correctIndex: 1,
        explanation: 'Signed in Karachi on 19 September 1960, allocating Indus, Jhelum, and Chenab to Pakistan.',
      },
      {
        question: 'Under the 1973 Constitution, the Upper House of Parliament is known as:',
        options: ['National Assembly', 'Council of Ministers', 'Senate', 'Federal Shariat Court'],
        correctIndex: 2,
        explanation: 'The Senate provides equal provincial representation in Pakistan’s bicameral Parliament.',
      },
      {
        question: 'The Lahore Resolution (Pakistan Resolution) was presented by:',
        options: ['Allama Iqbal', 'A.K. Fazlul Huq', 'Sir Syed Ahmed Khan', 'Chaudhry Rahmat Ali'],
        correctIndex: 1,
        explanation: 'A.K. Fazlul Huq moved the Lahore Resolution on 23 March 1940 at Minto Park, Lahore.',
      },
    ],
  },
];

export const STARTER_DECK = {
  title: 'Physics Formula Essentials',
  subject: 'Physics',
  description: 'Core high-yield FBISE & MDCAT formulas for rapid active recall.',
  cards: [
    {
      front: 'State Ohm’s Law and its SI units.',
      back: 'V = I × R, where Voltage V is in Volts (V), Current I in Amperes (A), and Resistance R in Ohms (Ω).',
      hint: 'Linear relation at constant temperature.',
    },
    {
      front: 'Kinetic Energy formula & work-energy theorem',
      back: 'KE = ½mv². Net work done on a body equals its change in kinetic energy: W_net = ΔKE.',
      hint: 'Depends on square of velocity.',
    },
    {
      front: 'Time period of a simple pendulum',
      back: 'T = 2π √(L / g). Independent of mass; depends on length L and gravitational acceleration g.',
      hint: 'Square root of length over g.',
    },
    {
      front: 'Ideal Gas Equation',
      back: 'PV = nRT, where R = 8.314 J·mol⁻¹·K⁻¹.',
      hint: 'Pressure × Volume equals moles × R × T.',
    },
  ],
};

export const STARTER_NOTES = [
  {
    title: 'Newton’s Laws — High-Yield Revision Sheet',
    subject: 'Physics',
    tags: ['FBISE', 'Mechanics', 'Formulas'],
    pinned: true,
    content: [
      '1. First Law (Inertia): A body remains at rest or uniform motion unless acted on by a net external force.',
      '2. Second Law: F_net = dp/dt = ma (for constant mass). 1 N = 1 kg·m/s².',
      '3. Third Law: Action and reaction forces are equal in magnitude, opposite in direction, and act on different bodies.',
      'Exam Tip: Always draw a Free-Body Diagram before writing equilibrium equations along x and y axes.',
    ].join('\n'),
  },
  {
    title: 'CSS Essay Outline Template (5-Part)',
    subject: 'English Essay',
    tags: ['CSS', 'Structure'],
    pinned: false,
    content: [
      'I. Hook & Thesis Statement: Define key terms and state one defensible central claim.',
      'II. Context & Root Causes: Economic, institutional, social, and historical dimensions.',
      'III. Consequences / Implications: Quantified national and global impacts.',
      'IV. Counterarguments & Nuance: Briefly address opposing views objectively.',
      'V. Way Forward & Conclusion: Actionable policy reforms linked directly back to your thesis.',
    ].join('\n'),
  },
];
