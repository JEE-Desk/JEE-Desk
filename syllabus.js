/* Default chapter list, organised by subject/group.
   Based on the NTA JEE Main chapter structure plus common JEE Advanced additions (flagged adv:true).
   The official JEE 2028 syllabus is NOT published yet — every chapter is editable/deletable in the app. Verify against NTA / JEE Advanced notices. */
const SUBJECTS = { P: 'Physics', C: 'Chemistry', M: 'Mathematics' };
const SYLLABUS = [
  ['P', 'Class 11', ['Units & Measurements', 'Kinematics', 'Laws of Motion', 'Work, Energy & Power', 'Rotational Motion', 'Gravitation', 'Properties of Solids & Liquids', 'Thermodynamics', 'Kinetic Theory of Gases', 'Oscillations & Waves']],
  ['P', 'Class 12', ['Electrostatics', 'Current Electricity', 'Magnetic Effects of Current & Magnetism', 'Electromagnetic Induction & AC', 'Electromagnetic Waves', 'Optics (Ray & Wave)', 'Dual Nature of Matter & Radiation', 'Atoms & Nuclei', 'Electronic Devices', 'Experimental Skills']],
  ['C', 'Physical Chemistry', ['Some Basic Concepts of Chemistry', 'Atomic Structure', 'States of Matter (Gaseous & Liquid)', 'Chemical Thermodynamics', 'Chemical Equilibrium', 'Ionic Equilibrium', 'Redox & Electrochemistry', 'Chemical Kinetics', 'Solutions', 'Solid State (Adv)', 'Surface Chemistry (Adv)']],
  ['C', 'Organic Chemistry', ['Basic Principles & GOC', 'Isomerism', 'Hydrocarbons', 'Haloalkanes & Haloarenes', 'Alcohols, Phenols & Ethers', 'Aldehydes, Ketones & Carboxylic Acids', 'Amines & Nitrogen Compounds', 'Biomolecules', 'Polymers (Adv)', 'Practical Organic Chemistry']],
  ['C', 'Inorganic Chemistry', ['Periodic Table & Periodicity', 'Chemical Bonding & Molecular Structure', 'Hydrogen & s-Block (Adv)', 'p-Block Elements', 'd & f Block Elements', 'Coordination Compounds', 'Metallurgy (Adv)', 'Qualitative Analysis / Salt Analysis', 'Environmental Chemistry (Adv)']],
  ['M', 'Class 11', ['Sets, Relations & Functions', 'Complex Numbers', 'Quadratic Equations & Inequalities', 'Sequences & Series', 'Permutations & Combinations', 'Binomial Theorem', 'Trigonometry', 'Straight Lines', 'Circles', 'Conic Sections', 'Statistics', 'Mathematical Reasoning']],
  ['M', 'Class 12', ['Matrices & Determinants', 'Limits', 'Continuity & Differentiability', 'Application of Derivatives', 'Indefinite & Definite Integrals', 'Area Under Curves', 'Differential Equations', 'Vector Algebra', '3D Geometry', 'Probability']]
];
const STATUSES = ['Not started', 'Learning', 'Completed', 'Revision pending', 'Needs improvement'];
const TRACKS = [['theory', 'Theory'], ['notes', 'Notes'], ['practice', 'Question practice'], ['ncert', 'NCERT'], ['pyqMain', 'JEE Main PYQs'], ['pyqAdv', 'JEE Adv PYQs']];
function seedChapters() {
  const out = []; let n = 0;
  SYLLABUS.forEach(([s, g, list]) => list.forEach(name => out.push({
    id: 'ch' + (++n), subj: s, group: g, name: name.replace(' (Adv)', ''), adv: /\(Adv\)/.test(name), status: 'Not started',
    theory: 0, notes: 0, practice: 0, ncert: 0, pyqMain: 0, pyqAdv: 0, revisions: 0, lastRev: null, confidence: 0, note: '', custom: false
  })));
  return out;
}
