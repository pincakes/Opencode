// Verbatim study data from the original reviewer.html (questions, answers, quizzes).
const S={cell:'Cell biology',chem:'Basic chemistry',sci:'Chemistry proficiency',verb:'Verbal reasoning',abs:'Abstract reasoning'};
const C=`cell|Four molecular components inside a cell?|Proteins, carbohydrates, lipids, nucleic acids
cell|What makes up 70% of intracellular space?|Water
cell|Why is the nucleus critical to eukaryotes?|It houses DNA and is where transcription begins
cell|What separates DNA from the translation machinery?|The nuclear envelope
cell|Process mitochondria use to make ATP with oxygen?|Oxidative phosphorylation
cell|Membrane property allowing selective passage?|Semi-permeable
cell|Two small energy-storing molecules?|ATP and NADH
cell|Three energy pathways when oxygen is present?|Glycolysis, citric acid cycle, oxidative phosphorylation
cell|Proteins that lower activation energy?|Enzymes
cell|A pathway product blocks an earlier step. Name it.|Feedback inhibition
cell|How do the two DNA strands hold the helix?|Complementary base pairing (A–T, G–C)
cell|Are both DNA strands transcribed into RNA?|No. Only one strand; RNA is single-stranded
cell|Which RNA is translated into protein?|Messenger RNA (mRNA)
cell|Proteins that package DNA into nucleosomes?|Histones
cell|Which chromatin region is transcribed often?|Euchromatin (loose). Heterochromatin is condensed and inactive
cell|Modification that makes mature mRNA?|RNA splicing: introns removed, exons joined
cell|What do tRNAs carry?|Amino acids, matched to 3-nucleotide codons
cell|Which protein structure has alpha helices and beta sheets?|Secondary structure
cell|Three cytoskeletal element classes?|Microtubules, actin filaments, intermediate filaments
cell|Three parts of a glycerophospholipid?|Glycerol, a phosphate group, fatty acid chains
cell|Organelle outside the endomembrane system?|Mitochondria (also chloroplasts)
cell|Where are the cis-Golgi and trans-Golgi?|cis is nearest the ER (receives vesicles); trans is farthest (sorts cargo)
cell|Organelle full of hydrolases for digestion?|Lysosome
cell|Two unique features of mitochondria?|Two membranes and their own genome
cell|What gradient drives ATP synthase?|A hydrogen ion (H⁺, proton) gradient
cell|True or false: most mitochondrial proteins come from the mitochondrial genome.|False. Most come from nuclear genes and are imported
cell|Three classes of cell-surface receptors?|GPCRs, ion channel receptors, enzyme-linked receptors (RTKs)
cell|Active vs inactive G protein?|GTP-bound is active; GDP-bound is inactive
cell|Second messengers and their enzymes?|cAMP (adenylate cyclase); DAG and IP3 (phospholipase C); Ca²⁺ (released)
cell|Why are ion channels faster than GPCR signalling?|Electrical signals travel faster than diffusing chemicals
cell|What makes RTKs different from other receptors?|Intrinsic tyrosine kinase activity; dimerize and cross-phosphorylate
cell|Cell junctions that influence signalling?|Gap junctions, desmosomes, adherens junctions, integrins
cell|What are gap junctions?|Pores between adjacent cells passing small molecules and ions
cell|Phases of interphase, in order?|G1, S, G2
cell|In which phase does DNA replicate?|S phase
cell|How do CDKs control the cell cycle?|They phosphorylate substrates (e.g. condensin, lamin) and need cyclins
cell|Five phases of mitosis, in order?|Prophase, prometaphase, metaphase, anaphase, telophase
cell|Chromosomes align at the cell equator in?|Metaphase
cell|Process that physically splits the parent cell?|Cytokinesis
cell|Stem cell division that yields a specific cell type?|Asymmetric cell division
cell|Normal function of p53?|Senses DNA damage and activates checkpoint control genes
chem|Oxygen: electron configuration and valence electrons?|1s² 2s² 2p⁴; 6 valence electrons; forms O²⁻
chem|Anion vs cation?|Anion: negative, gained electrons. Cation: positive, lost electrons
chem|Ionic vs covalent bond?|Ionic: electrons transferred (NaCl). Covalent: shared (CO)
chem|The seven diatomic molecules?|H₂ N₂ O₂ F₂ Cl₂ Br₂ I₂
chem|Polyatomic ions: sulfate, ammonium, nitrate, hydroxide?|SO₄²⁻, NH₄⁺, NO₃⁻, OH⁻
chem|Polyatomic ions: phosphate, carbonate, chromate, dichromate?|PO₄³⁻, CO₃²⁻, CrO₄²⁻, Cr₂O₇²⁻
chem|Formulas: ammonium sulfate, lead(II) phosphate, calcium hydroxide?|(NH₄)₂SO₄, Pb₃(PO₄)₂, Ca(OH)₂
chem|Molar masses of H₂O, CaCO₃, (NH₄)₃PO₄, Al(OH)₃?|18.0, 100.1, 149.0, 78.0 g/mol
chem|Water formation releases 286 kJ per mole. Full equation?|2 H₂ + O₂ → 2 H₂O + 572 kJ (exothermic)
chem|Balance: Fe₂(SO₄)₃ + KOH → K₂SO₄ + Fe(OH)₃|Fe₂(SO₄)₃ + 6 KOH → 3 K₂SO₄ + 2 Fe(OH)₃
chem|Balance: Fe + O₂ → Fe₂O₃|4 Fe + 3 O₂ → 2 Fe₂O₃
chem|Net ionic equation: Cu + AgNO₃?|Cu + 2 Ag⁺ → Cu²⁺ + 2 Ag (NO₃⁻ is the spectator)
chem|Stoichiometry route?|Grams → moles → mole ratio → moles → grams (moles are the bridge)
chem|Mass of Ag from 40.0 g Cu with excess AgNO₃?|136 g (0.630 mol Cu → 1.26 mol Ag)
chem|Mass of ethyl alcohol, 25.0 mL at 0.789 g/mL?|19.7 g (mass = density × volume)`.trim().split('\n').map(l=>l.split('|'));
const M=`sci|Cyanogen forms from HCN + NO₂ → C₂N₂ + NO + H₂O. Balanced equation?|4 HCN + 2 NO₂ → 2 C₂N₂ + 4 NO + 2 H₂O~2 HCN + NO₂ → C₂N₂ + NO + H₂O~4 HCN + NO₃ → 2 C₂N₂ + NO + 2 H₂O~2 HCN + 3 NO₂ → C₂N₂ + 3 NO + H₂O|1|Both sides have 2 C, 2 H, 3 N, 2 O.
sci|Which bond is the electrostatic attraction between positive and negative ions?|Ionic bond~Crystal lattice~Covalent bond~Polar covalent bond|0|Electrons are transferred.
sci|FeCl₂ + Na₃PO₄ → Fe₃(PO₄)₂ + NaCl is a…|Combination~Decomposition~Single replacement~Double replacement|3|Two compounds swap partners.
sci|CaCO₃ → CaO + CO₂ is a…|Combination~Decomposition~Single replacement~Double replacement|1|One compound splits into simpler ones.
sci|Mg + N₂ → Mg₃N₂ is a…|Combination~Decomposition~Single replacement~Double replacement|0|Elements join into one product.
sci|Zn + H₂SO₄ → ZnSO₄ + H₂ is a…|Combination~Decomposition~Single replacement~Double replacement|2|Zn displaces hydrogen.
sci|Volume of 6 M HCl needed to make 3 L of 3 M HCl?|1.0 L~1.5 L~2.0 L~2.5 L|1|C₁V₁ = C₂V₂, so 6V = 3 × 3 and V = 1.5 L.
sci|N₂ + 3 H₂ → 2 NH₃. Moles of H₂ for 2.5 mol N₂?|2.5~5.0~7.5~10.0|2|Ratio 1:3, so 2.5 × 3 = 7.5.
sci|Constant moles and volume: lowering temperature makes pressure…|increase~decrease~increase then decrease~decrease then increase|1|Gay-Lussac: P is proportional to T.
sci|Pressure of a confined gas doubles at constant temperature. Volume…|increases~decreases~stays the same~all of the above|1|Boyle’s law: P × V is constant.
sci|Which does not belong: molarity, molality, normality, acidity?|Molarity~Molality~Normality~Acidity|3|The other three are concentration units.
sci|Which is NOT a chemical reaction?|Burning paper~Rusting of metal~Ripening of fruit~Freezing carbon dioxide|3|Freezing is a physical change.
sci|Atoms of one element with different mass numbers are…|neutrons~protons~isotopes~isomers|2|Same atomic number, different neutron count.
sci|Electrons in an incomplete outer shell are called…|electronegativity~electron configuration~lone pair~valence electrons|3|Outer-shell electrons take part in bonding.
sci|Sum of all oxidation numbers in a neutral compound?|0~1~2~3|0|Positive and negative charges cancel.
sci|50 g of reactants are used up. Mass of the products?|25 g~30 g~45 g~50 g|3|Conservation of mass.
verb|“Particular” is closest in meaning to…|special~simple~careful~specific~obvious|3|Specific.
verb|“Outgoing” is closest in meaning to…|extraverted~contained~outside~exit~introverted|0|Sociable and energetic.
verb|BIRDS are to FLY as HORSE is to…|speed~grass~legs~paddock~trot|4|Each animal’s typical movement.
verb|AIRCRAFT is to TRANSPORT as NEWSPAPER is to…|typing~publishing~editor~newsroom~media|4|Each is an example of the category.
verb|PAEDIATRICIAN is to CHILDREN as PODIATRIST is to…|heart~feet~adult~bones|1|Specialist and what they treat.
verb|GLASS is to IMPENETRABLE as CLAY is to…|deplorable~malleable~kiln~plate|1|Glass can’t be shaped; clay can.
verb|Opposite in meaning to “commotion”|bustle~serene~movement~locomotion~miniature|1|Serene means calm.
verb|Similar in meaning to “terminate”|use-by~cease~uncontinue~maintain~discount|1|Cease.
verb|NOT similar in meaning to “blunder”|inaccuracy~gaffe~mistake~error~detour|4|A detour is not an error.
verb|Five trucks: A before C; D after A, before C; B is 3 after A and 2 after D; E after B. Last?|A~B~C~D~E|4|Order: A, D, C, B, E.
verb|Planes: C before B; B before A and D; E after A, before D. Last?|A~B~C~D~E|3|Order: C, B, A, E, D.
verb|Early Roman: “hypt juna bolla” = today is Friday; “juna bolla toho” = Friday is tomorrow. Word for “today”?|juna~rum~bolla~toho~hypt|4|Only “hypt” is absent from the tomorrow sentences.
verb|Bert > Annie, Bert < Judy; Sally > Annie, Sally < Bert; Rob > Bert and Judy. Second heaviest?|Bert~Sally~Annie~Judy~Rob|3|Rob > Judy > Bert > Sally > Annie.
abs|Triangles (top, left, right → centre): 13, 8, 3 → 6; 17, 19, 6 → 10; 23, 15, 5 → ?|7~8~9~11|3|(top + left − right) ÷ 3: (23 + 15 − 5) ÷ 3 = 11.
abs|Sunflower, among, statuette, Sweden, enthusiasm, befriend, ___|abbreviated~Denmark~hopelessness~insatiable|3|Each hides a day abbreviation: SUN, MON, TUE, WED, THU, FRI, SAT.
abs|Boxes hold alternate letters: N P R T / G I K M / F H ? L. What is ?|I~J~K~G|1|F, H, J, L are alternate letters.
abs|WAVE = 13, TAXI = 8, HALT = 10, LINK = 9. FAIL = ?|4~11~7~9|3|Count straight lines in each letter: F3 + A3 + I1 + L2 = 9.
abs|3829718 → 87283 and 642735 → 5346. 6917 → ?|532~4813~76~39|2|Reverse (7196), drop the highest and lowest digits (9 and 1): 76.
abs|ENEI = 78, URON = 41, NESE = 97. Which letters equal 86?|EISI~BUTH~HTSI~SONM|2|Letters hidden across number words: eigHT SIx = HTSI.`.trim().split('\n').map(l=>{const[s,q,o,i,e]=l.split('|');return{s,q,o:o.split('~'),i:+i,e:e||''}});
const all=[...C.map(([s,q,a])=>({s,q,a})),...M.map(m=>({s:m.s,q:m.q,a:m.o[m.i]+(m.e?' — '+m.e:''),m}))].map((x,id)=>({...x,id}));
