import re
import urllib.parse
import urllib.request


def _q(
    qid: str,
    subject: str,
    chapter: str,
    question: str,
    marks: str,
    difficulty: str,
    answer_hint: str,
    youtube_url: str,
) -> dict:
    return {
        "id": qid,
        "question": question,
        "marks": marks,
        "difficulty": difficulty,
        "answer_hint": answer_hint,
        "youtube_topic": f"{subject} · {chapter}",
        "youtube_url": youtube_url,
    }


SYLLABUS_DATA = [
    # ==================== CLASS 9 ====================
    {
        "class_level": "Class 9",
        "subject": "Mathematics",
        "description": "Set Language, Real Numbers, Algebra, Geometry, Coordinate Geometry, and Trigonometry.",
        "chapters": [
            {
                "id": "m9-ch1",
                "title": "Set Language & Real Numbers",
                "summary": "Set operations, De Morgan's laws, surds, and scientific notation.",
                "key_formulas": [
                    "n(A ∪ B) = n(A) + n(B) - n(A ∩ B)",
                    "De Morgan's Laws: (A ∪ B)' = A' ∩ B' and (A ∩ B)' = A' ∪ B'",
                ],
                "questions": [
                    _q(
                        "m9-q1",
                        "Mathematics",
                        "Set Language",
                        "Verify De Morgan's law for complementation (A ∪ B)' = A' ∩ B' using Venn diagrams or given sets.",
                        "5 Marks",
                        "Medium",
                        "Compute A ∪ B first, take its complement in U, then compare with A' ∩ B'.",
                        "https://www.youtube.com/watch?v=n8xPtYJYjwE",
                    ),
                    _q(
                        "m9-q2",
                        "Mathematics",
                        "Real Numbers",
                        "Rationalize the denominator and simplify: 1 / (√5 + √3).",
                        "2 Marks",
                        "Easy",
                        "Multiply numerator and denominator by the conjugate (√5 - √3) to get (√5 - √3) / 2.",
                        "https://www.youtube.com/watch?v=-C-IUctVelg",
                    ),
                ],
            },
            {
                "id": "m9-ch2",
                "title": "Algebra, Geometry & Coordinate Geometry",
                "summary": "Polynomials, remainder theorem, circle theorems, distance & midpoint formulas.",
                "key_formulas": [
                    "Distance d = √((x₂ - x₁)² + (y₂ - y₁)²)",
                    "Midpoint M = ((x₁ + x₂)/2, (y₁ + y₂)/2)",
                ],
                "questions": [
                    _q(
                        "m9-q3",
                        "Mathematics",
                        "Algebra",
                        "Find the remainder when p(x) = x³ - 3x² + 4x + 5 is divided by (x - 2) using the Remainder Theorem.",
                        "2 Marks",
                        "Easy",
                        "Evaluate p(2) = 8 - 12 + 8 + 5 = 9.",
                        "https://www.youtube.com/watch?v=n6Zpxy7gBzE",
                    ),
                    _q(
                        "m9-q4",
                        "Mathematics",
                        "Geometry",
                        "Prove that the angle subtended by an arc at the centre is double the angle subtended by it at any point on the remaining part of the circle.",
                        "5 Marks",
                        "Medium",
                        "Join the centre to the vertex and use exterior angle property of isosceles triangles.",
                        "https://www.youtube.com/watch?v=uXGJWZeaD_g",
                    ),
                    _q(
                        "m9-q5",
                        "Mathematics",
                        "Coordinate Geometry",
                        "Find the distance between the points A(4, -3) and B(8, 5).",
                        "2 Marks",
                        "Easy",
                        "d = √((8 - 4)² + (5 - (-3))²) = √(16 + 64) = √80 = 4√5.",
                        "https://www.youtube.com/watch?v=JDi_j_TPTA4",
                    ),
                    _q(
                        "m9-q6",
                        "Mathematics",
                        "Trigonometry",
                        "If sin θ = 3/5, find the values of cos θ and tan θ.",
                        "2 Marks",
                        "Easy",
                        "By Pythagoras, adjacent = 4, so cos θ = 4/5 and tan θ = 3/4.",
                        "https://www.youtube.com/watch?v=oH0CCN1Xewk",
                    ),
                ],
            },
        ],
    },
    {
        "class_level": "Class 9",
        "subject": "Science",
        "description": "Motion, Light & Optics, Atomic Structure, and Cell Biology.",
        "chapters": [
            {
                "id": "s9-ch1",
                "title": "Motion, Light & Atomic Structure",
                "summary": "Equations of motion, Snell's law of refraction, and Bohr's atomic model.",
                "key_formulas": [
                    "v = u + at | s = ut + ½at² | v² = u² + 2as",
                    "Snell's Law: sin i / sin r = μ",
                ],
                "questions": [
                    _q(
                        "s9-q1",
                        "Science",
                        "Motion",
                        "Derive the second equation of motion s = ut + ½at² using a velocity-time graph.",
                        "5 Marks",
                        "Medium",
                        "Area under the v-t graph is a rectangle (ut) plus a triangle (½ × t × (v-u)).",
                        "https://www.youtube.com/watch?v=O9l9K3FfPc4",
                    ),
                    _q(
                        "s9-q2",
                        "Science",
                        "Light",
                        "State the laws of refraction of light and define refractive index.",
                        "2 Marks",
                        "Easy",
                        "Incident ray, refracted ray, and normal lie in the same plane; sin i / sin r = constant.",
                        "https://www.youtube.com/watch?v=F9XeVXT3sbs",
                    ),
                    _q(
                        "s9-q3",
                        "Science",
                        "Atomic Structure",
                        "Explain Bohr's postulates of atomic structure and write the electronic configuration of Chlorine (Z=17).",
                        "5 Marks",
                        "Medium",
                        "Electrons revolve in discrete stationary orbits; Cl (17) = 2, 8, 7.",
                        "https://www.youtube.com/watch?v=cwa_t67cR9I",
                    ),
                    _q(
                        "s9-q4",
                        "Science",
                        "Cell Biology",
                        "Differentiate between Mitosis and Meiosis cell division.",
                        "5 Marks",
                        "Medium",
                        "Mitosis yields 2 identical diploid cells; Meiosis yields 4 haploid gametes.",
                        "https://www.youtube.com/watch?v=gQk4HZOZIdw",
                    ),
                ],
            },
        ],
    },
    {
        "class_level": "Class 9",
        "subject": "Social Science",
        "description": "World History, Lithosphere, and Civics.",
        "chapters": [
            {
                "id": "ss9-ch1",
                "title": "Modern History & Lithosphere",
                "summary": "Causes of the French Revolution and endogenic/exogenic earth processes.",
                "key_formulas": [
                    "Key Dates: French Revolution (1789), Declaration of Rights of Man",
                ],
                "questions": [
                    _q(
                        "ss9-q1",
                        "Social Science",
                        "History",
                        "Explain the social, economic, and political causes of the French Revolution of 1789.",
                        "5 Marks",
                        "Medium",
                        "Cover the Three Estates system, tax burden on the Third Estate, and Enlightenment ideas.",
                        "https://www.youtube.com/watch?v=3DHzVq_Ec5A",
                    ),
                    _q(
                        "ss9-q2",
                        "Social Science",
                        "Geography",
                        "Describe the internal structure of the Earth: Crust, Mantle, and Core.",
                        "5 Marks",
                        "Easy",
                        "Crust (SIAL/SIMA), Mantle (magma/convection), Core (NIFE - Nickel & Iron).",
                        "https://www.youtube.com/watch?v=BWTBAeKHaf0",
                    ),
                ],
            },
        ],
    },
    {
        "class_level": "Class 9",
        "subject": "English",
        "description": "Tenses, Parts of Speech, and Active/Passive Voice.",
        "chapters": [
            {
                "id": "e9-ch1",
                "title": "Grammar Foundations",
                "summary": "Tenses, auxiliaries, and voice transformation.",
                "key_formulas": [
                    "Present Perfect: Subject + has/have + V3",
                ],
                "questions": [
                    _q(
                        "e9-q1",
                        "English",
                        "Tenses",
                        "Explain the 12 English tenses with one example sentence for each.",
                        "5 Marks",
                        "Easy",
                        "Group into Past, Present, Future × Simple, Continuous, Perfect, Perfect Continuous.",
                        "https://www.youtube.com/watch?v=wsrecb3dV9g",
                    ),
                    _q(
                        "e9-q2",
                        "English",
                        "Voice",
                        "Change into passive voice: 'She writes a letter to her friend.'",
                        "2 Marks",
                        "Easy",
                        "'A letter is written to her friend by her.'",
                        "https://www.youtube.com/watch?v=QpFdeCA26bk",
                    ),
                ],
            },
        ],
    },

    # ==================== CLASS 10 ====================
    {
        "class_level": "Class 10",
        "subject": "Mathematics",
        "description": "Relations & Functions, Quadratic Equations, Trigonometry, Statistics, and Probability.",
        "chapters": [
            {
                "id": "m10-ch1",
                "title": "Relations, Functions & Quadratic Equations",
                "summary": "Composition of functions and solving quadratic equations using formula and factorization.",
                "key_formulas": [
                    "Quadratic Formula: x = (-b ± √(b² - 4ac)) / 2a",
                    "Sum of roots: α + β = -b/a | Product: αβ = c/a",
                ],
                "questions": [
                    _q(
                        "m10-q1",
                        "Mathematics",
                        "Relations & Functions",
                        "Let f(x) = 2x + 5 and g(x) = x² - 1. Find f∘g(x) and g∘f(x) and check whether they are equal.",
                        "5 Marks",
                        "Medium",
                        "f(g(x)) = 2(x² - 1) + 5 = 2x² + 3; g(f(x)) = (2x + 5)² - 1 = 4x² + 20x + 24.",
                        "https://www.youtube.com/watch?v=DCPT4EDpS1g",
                    ),
                    _q(
                        "m10-q2",
                        "Mathematics",
                        "Quadratic Equations",
                        "Solve 2x² - 7x + 3 = 0 using the quadratic formula and verify the nature of roots.",
                        "2 Marks",
                        "Easy",
                        "Δ = 49 - 24 = 25 > 0, so roots are real and distinct: x = 3 and x = 1/2.",
                        "https://www.youtube.com/watch?v=uMmOn1zAjhg",
                    ),
                ],
            },
            {
                "id": "m10-ch2",
                "title": "Trigonometry, Statistics & Probability",
                "summary": "Trigonometric identities, heights & distances, standard deviation, and probability.",
                "key_formulas": [
                    "sin²θ + cos²θ = 1 | 1 + tan²θ = sec²θ",
                    "Standard Deviation σ = √(Σ(xᵢ - x̄)² / n)",
                ],
                "questions": [
                    _q(
                        "m10-q3",
                        "Mathematics",
                        "Trigonometry",
                        "Prove that (sin θ / (1 - cos θ)) = cosec θ + cot θ.",
                        "5 Marks",
                        "Medium",
                        "Multiply numerator and denominator by (1 + cos θ) and use 1 - cos²θ = sin²θ.",
                        "https://www.youtube.com/watch?v=NAc3nV-iPYs",
                    ),
                    _q(
                        "m10-q4",
                        "Mathematics",
                        "Heights and Distances",
                        "From the top of a 50 m tower, the angle of depression of a car is 30°. Find the distance of the car from the base.",
                        "5 Marks",
                        "Medium",
                        "tan 30° = 50 / d => d = 50√3 ≈ 86.6 m.",
                        "https://www.youtube.com/watch?v=PIqmOpI7WWE",
                    ),
                    _q(
                        "m10-q5",
                        "Mathematics",
                        "Statistics",
                        "Find the standard deviation and variance of the first 10 natural numbers.",
                        "5 Marks",
                        "Medium",
                        "σ = √((n² - 1)/12) = √(99/12) = √8.25 ≈ 2.87.",
                        "https://www.youtube.com/watch?v=loVPVbIVa4s",
                    ),
                    _q(
                        "m10-q6",
                        "Mathematics",
                        "Probability",
                        "Two dice are rolled together. Find the probability of getting a doublet or a sum of 8.",
                        "2 Marks",
                        "Easy",
                        "P(A∪B) = (6 + 5 - 1)/36 = 10/36 = 5/18.",
                        "https://www.youtube.com/watch?v=EEUxoFGQZDM",
                    ),
                ],
            },
        ],
    },
    {
        "class_level": "Class 10",
        "subject": "Science",
        "description": "Laws of Motion, Electricity, Chemical Reactions, and Genetics.",
        "chapters": [
            {
                "id": "s10-ch1",
                "title": "Physics, Chemistry & Biology Core",
                "summary": "Newton's laws, parallel circuits, reaction types, and Mendel's genetics.",
                "key_formulas": [
                    "F = ma | V = IR | 1/Rₚ = 1/R₁ + 1/R₂ + 1/R₃",
                ],
                "questions": [
                    _q(
                        "s10-q1",
                        "Science",
                        "Laws of Motion",
                        "State Newton's second law of motion and derive F = ma.",
                        "5 Marks",
                        "Easy",
                        "Rate of change of momentum is directly proportional to applied force: F = ma.",
                        "https://www.youtube.com/watch?v=IMQwAAjKz18",
                    ),
                    _q(
                        "s10-q2",
                        "Science",
                        "Electricity",
                        "Three resistors of 2 Ω, 3 Ω, and 6 Ω are connected in parallel. Find the equivalent resistance.",
                        "2 Marks",
                        "Easy",
                        "1/R = 1/2 + 1/3 + 1/6 = 1 => R = 1 Ω.",
                        "https://www.youtube.com/watch?v=2eL_QFquomI",
                    ),
                    _q(
                        "s10-q2b",
                        "Science",
                        "Electricity",
                        "State Ohm's law and define one ohm.",
                        "2 Marks",
                        "Easy",
                        "At constant temperature, current I is directly proportional to potential difference V (V = I·R). 1 ohm = 1 V / 1 A.",
                        "https://www.youtube.com/watch?v=HsLLq6Rm5tU",
                    ),
                    _q(
                        "s10-q3",
                        "Science",
                        "Chemical Reactions",
                        "Explain combination, decomposition, displacement, and double displacement reactions with balanced equations.",
                        "5 Marks",
                        "Medium",
                        "Give one balanced equation for each of the four reaction types.",
                        "https://www.youtube.com/watch?v=KQ2bRb5j1jo",
                    ),
                    _q(
                        "s10-q4",
                        "Science",
                        "Genetics",
                        "Explain Mendel's monohybrid cross and state the Law of Segregation with a Punnett square.",
                        "5 Marks",
                        "Medium",
                        "Cross TT × tt -> F1 all Tt; F2 phenotypic ratio 3:1, genotypic ratio 1:2:1.",
                        "https://www.youtube.com/watch?v=yYvtNSjjpzA",
                    ),
                ],
            },
        ],
    },
    {
        "class_level": "Class 10",
        "subject": "Social Science",
        "description": "World Wars, Indian Freedom Movement, and Indian Geography.",
        "chapters": [
            {
                "id": "ss10-ch1",
                "title": "World War I & Geography of India",
                "summary": "Causes and results of WWI, and physiographic divisions of India.",
                "key_formulas": [
                    "WWI Period: 1914 – 1918 | Treaty of Versailles (1919)",
                ],
                "questions": [
                    _q(
                        "ss10-q1",
                        "Social Science",
                        "History",
                        "Discuss the main causes and consequences of the First World War (1914–1918).",
                        "5 Marks",
                        "Medium",
                        "Cover European alliances, militarism, Sarajevo incident, and Treaty of Versailles.",
                        "https://www.youtube.com/watch?v=zPD3Q-s8Bek",
                    ),
                    _q(
                        "ss10-q2",
                        "Social Science",
                        "Geography",
                        "Explain the major physiographic divisions of India: Himalayas, Northern Plains, and Peninsular Plateau.",
                        "5 Marks",
                        "Easy",
                        "Describe Himadri, Himachal, Siwaliks, Indo-Gangetic Plains, and Deccan Plateau.",
                        "https://www.youtube.com/watch?v=lY5evHBcdw0",
                    ),
                ],
            },
        ],
    },
    {
        "class_level": "Class 10",
        "subject": "English",
        "description": "Active/Passive Voice and Reported Speech.",
        "chapters": [
            {
                "id": "e10-ch1",
                "title": "Voice & Reported Speech",
                "summary": "Transformation of sentences for board exams.",
                "key_formulas": [
                    "Passive: Object + be-form + V3 + by + Subject",
                ],
                "questions": [
                    _q(
                        "e10-q1",
                        "English",
                        "Active & Passive Voice",
                        "Convert into passive voice: 'The students completed the science project on time.'",
                        "2 Marks",
                        "Easy",
                        "'The science project was completed on time by the students.'",
                        "https://www.youtube.com/watch?v=7Aytli8_HOg",
                    ),
                    _q(
                        "e10-q2",
                        "English",
                        "Reported Speech",
                        "Change into indirect speech: He said to me, 'Where are you going tomorrow?'",
                        "2 Marks",
                        "Medium",
                        "'He asked me where I was going the next day.'",
                        "https://www.youtube.com/watch?v=-yIo219yrHU",
                    ),
                ],
            },
        ],
    },

    # ==================== CLASS 11 ====================
    {
        "class_level": "Class 11",
        "subject": "Mathematics",
        "description": "Sets & Functions, Trigonometry, and Differential Calculus.",
        "chapters": [
            {
                "id": "m11-ch1",
                "title": "Sets, Trigonometry & Calculus",
                "summary": "Equivalence relations, compound angles, and limits/derivatives.",
                "key_formulas": [
                    "sin(A + B) = sin A cos B + cos A sin B",
                    "d/dx (xⁿ) = n · xⁿ⁻¹",
                ],
                "questions": [
                    _q(
                        "m11-q1",
                        "Mathematics",
                        "Sets & Relations",
                        "Check whether the relation R = {(a, b) : a - b is divisible by 5} on integers Z is an equivalence relation.",
                        "5 Marks",
                        "Medium",
                        "Verify Reflexive (a-a=0), Symmetric (a-b => b-a), and Transitive properties.",
                        "https://www.youtube.com/watch?v=tkCdO-RqTIg",
                    ),
                    _q(
                        "m11-q2",
                        "Mathematics",
                        "Trigonometry",
                        "Prove that sin 3x = 3 sin x - 4 sin³x.",
                        "5 Marks",
                        "Medium",
                        "Expand sin(2x + x) = sin 2x cos x + cos 2x sin x and substitute double-angle identities.",
                        "https://www.youtube.com/watch?v=cEaJWsO1TZU",
                    ),
                    _q(
                        "m11-q3",
                        "Mathematics",
                        "Differential Calculus",
                        "Find the derivative of f(x) = x² + 3x using the first principle of differentiation.",
                        "5 Marks",
                        "Medium",
                        "Compute lim(h→0) [f(x+h) - f(x)] / h = 2x + 3.",
                        "https://www.youtube.com/watch?v=7ac71xaHyk0",
                    ),
                ],
            },
        ],
    },
    {
        "class_level": "Class 11",
        "subject": "Physics",
        "description": "Kinematics and Laws of Motion.",
        "chapters": [
            {
                "id": "p11-ch1",
                "title": "Kinematics & Laws of Motion",
                "summary": "Projectile motion, vectors, friction, and banking of roads.",
                "key_formulas": [
                    "Range of projectile R = (u² sin 2θ) / g",
                    "Banking angle: tan θ = v² / rg",
                ],
                "questions": [
                    _q(
                        "p11-q1",
                        "Physics",
                        "Kinematics",
                        "Derive the expressions for time of flight, maximum height, and horizontal range of a projectile.",
                        "5 Marks",
                        "Medium",
                        "Resolve velocity into u cos θ (horizontal) and u sin θ (vertical) components.",
                        "https://www.youtube.com/watch?v=llPtSLdnzTM",
                    ),
                    _q(
                        "p11-q2",
                        "Physics",
                        "Laws of Motion",
                        "State the law of conservation of linear momentum and derive it from Newton's third law.",
                        "5 Marks",
                        "Medium",
                        "F₁₂ = -F₂₁ => Δp₁ + Δp₂ = 0 => total momentum remains constant.",
                        "https://www.youtube.com/watch?v=Ggr42HZjlJ4",
                    ),
                ],
            },
        ],
    },
    {
        "class_level": "Class 11",
        "subject": "Chemistry",
        "description": "Atomic Structure, Quantum Numbers, and Thermodynamics.",
        "chapters": [
            {
                "id": "c11-ch1",
                "title": "Quantum Numbers & Thermodynamics",
                "summary": "Four quantum numbers, Pauli exclusion principle, and First Law of Thermodynamics.",
                "key_formulas": [
                    "First Law of Thermodynamics: ΔU = q + w",
                ],
                "questions": [
                    _q(
                        "c11-q1",
                        "Chemistry",
                        "Atomic Structure",
                        "Explain the four quantum numbers (n, l, m, s) and their significance.",
                        "5 Marks",
                        "Medium",
                        "Principal (shell), Azimuthal (subshell), Magnetic (orbital orientation), Spin (±½).",
                        "https://www.youtube.com/watch?v=_yH7Qeq9wco",
                    ),
                    _q(
                        "c11-q2",
                        "Chemistry",
                        "Thermodynamics",
                        "State the First Law of Thermodynamics and derive the relation between Cp and Cv (Cp - Cv = R).",
                        "5 Marks",
                        "Medium",
                        "Use ΔH = ΔU + PΔV and PV = RT for 1 mole of an ideal gas.",
                        "https://www.youtube.com/watch?v=-5N4GorL0EU",
                    ),
                ],
            },
        ],
    },
    {
        "class_level": "Class 11",
        "subject": "Biology",
        "description": "Cell Cycle, Mitosis, and Meiosis.",
        "chapters": [
            {
                "id": "b11-ch1",
                "title": "Cell Cycle & Cell Division",
                "summary": "Interphase (G1, S, G2), mitotic stages, and prophase-I of meiosis.",
                "key_formulas": [
                    "Prophase I stages: Leptotene → Zygotene → Pachytene → Diplotene → Diakinesis",
                ],
                "questions": [
                    _q(
                        "b11-q1",
                        "Biology",
                        "Cell Division",
                        "Describe the five sub-stages of Prophase-I in Meiosis with neat labelled diagrams.",
                        "5 Marks",
                        "Medium",
                        "Highlight synapsis in Zygotene and crossing over in Pachytene.",
                        "https://www.youtube.com/watch?v=nuzYej75MSU",
                    ),
                ],
            },
        ],
    },
    {
        "class_level": "Class 11",
        "subject": "Computer Science",
        "description": "Number Systems, Boolean Algebra, and Python Programming.",
        "chapters": [
            {
                "id": "cs11-ch1",
                "title": "Number Systems & Python Fundamentals",
                "summary": "Binary/Octal/Hexadecimal conversions and Python control structures.",
                "key_formulas": [
                    "De Morgan's Laws: (A + B)' = A'·B' and (A·B)' = A' + B'",
                ],
                "questions": [
                    _q(
                        "cs11-q1",
                        "Computer Science",
                        "Number Systems",
                        "Convert the decimal number 156 into Binary, Octal, and Hexadecimal.",
                        "5 Marks",
                        "Easy",
                        "156₁₀ = 10011100₂ = 234₈ = 9C₁₆.",
                        "https://www.youtube.com/watch?v=UqkkGSLVhgE",
                    ),
                    _q(
                        "cs11-q2",
                        "Computer Science",
                        "Python Programming",
                        "Write a Python program to check whether a given number is a palindrome or prime.",
                        "5 Marks",
                        "Medium",
                        "Use s == s[::-1] for palindrome and check divisors up to √n for prime.",
                        "https://www.youtube.com/watch?v=hmahQbUXvjQ",
                    ),
                ],
            },
        ],
    },
    {
        "class_level": "Class 11",
        "subject": "English",
        "description": "Modals, Reported Speech, and Clause Transformation.",
        "chapters": [
            {
                "id": "e11-ch1",
                "title": "Modals & Reported Speech",
                "summary": "Modal auxiliaries and direct-to-indirect speech conversion.",
                "key_formulas": [
                    "Modals: can, could, may, might, must, shall, should, will, would",
                ],
                "questions": [
                    _q(
                        "e11-q1",
                        "English",
                        "Grammar",
                        "Fill in with suitable modals and convert direct statements into reported speech.",
                        "2 Marks",
                        "Easy",
                        "Use 'must' for obligation, 'could/would' for polite requests.",
                        "https://www.youtube.com/watch?v=AVU0oGZ42GU",
                    ),
                ],
            },
        ],
    },

    # ==================== CLASS 12 ====================
    {
        "class_level": "Class 12",
        "subject": "Mathematics",
        "description": "Matrices, Differential Calculus, and Integral Calculus.",
        "chapters": [
            {
                "id": "m12-ch1",
                "title": "Matrices, Maxima/Minima & Integration",
                "summary": "Matrix inversion, applications of derivatives, and integration by parts.",
                "key_formulas": [
                    "A⁻¹ = (1 / |A|) · adj(A), provided |A| ≠ 0",
                    "Integration by parts: ∫u dv = uv - ∫v du",
                ],
                "questions": [
                    _q(
                        "m12-q1",
                        "Mathematics",
                        "Matrices",
                        "Solve 2x + 3y = 5 and x - 2y = -1 using the Matrix Inversion method.",
                        "5 Marks",
                        "Medium",
                        "|A| = -7 ≠ 0, compute X = A⁻¹B to obtain x = 1, y = 1.",
                        "https://www.youtube.com/watch?v=k7YE3hU1Ty0",
                    ),
                    _q(
                        "m12-q2",
                        "Mathematics",
                        "Differential Calculus",
                        "Find the local maximum and local minimum values of f(x) = 2x³ - 15x² + 36x + 1.",
                        "5 Marks",
                        "Medium",
                        "Solve f'(x) = 0 -> x = 2, 3; check sign of f''(x) = 12x - 30.",
                        "https://www.youtube.com/watch?v=7ac71xaHyk0",
                    ),
                    _q(
                        "m12-q3",
                        "Mathematics",
                        "Integral Calculus",
                        "Evaluate ∫ x · eˣ dx using integration by parts.",
                        "2 Marks",
                        "Easy",
                        "Take u = x, dv = eˣ dx => eˣ(x - 1) + C.",
                        "https://www.youtube.com/watch?v=WopT4GtJ9Ls",
                    ),
                ],
            },
        ],
    },
    {
        "class_level": "Class 12",
        "subject": "Physics",
        "description": "Electrostatics and Current Electricity.",
        "chapters": [
            {
                "id": "p12-ch1",
                "title": "Electrostatics & Current Electricity",
                "summary": "Gauss's law, Kirchhoff's rules, and Wheatstone bridge.",
                "key_formulas": [
                    "Gauss's Law: Φ = q_enclosed / ε₀",
                    "Wheatstone Bridge Balance: P/Q = R/S",
                ],
                "questions": [
                    _q(
                        "p12-q1",
                        "Physics",
                        "Electrostatics",
                        "State Gauss's law and derive the electric field due to an infinitely long charged straight wire.",
                        "5 Marks",
                        "Hard",
                        "Use a cylindrical Gaussian surface: E(2πrl) = λl/ε₀ => E = λ/(2πε₀r).",
                        "https://www.youtube.com/watch?v=l5Xl13k38eU",
                    ),
                    _q(
                        "p12-q2",
                        "Physics",
                        "Current Electricity",
                        "Derive the condition for balance in a Wheatstone bridge using Kirchhoff's laws.",
                        "5 Marks",
                        "Medium",
                        "Set galvanometer current Ig = 0 and apply KVL to both loops to get P/Q = R/S.",
                        "https://www.youtube.com/watch?v=Ew9til0w2Ko",
                    ),
                ],
            },
        ],
    },
    {
        "class_level": "Class 12",
        "subject": "Chemistry",
        "description": "Electrochemistry and Coordination Compounds.",
        "chapters": [
            {
                "id": "c12-ch1",
                "title": "Electrochemistry & Coordination Chemistry",
                "summary": "Nernst equation, electrode potential, and Werner's theory.",
                "key_formulas": [
                    "Nernst Equation: E = E° - (0.0591 / n) log Q (at 298 K)",
                ],
                "questions": [
                    _q(
                        "c12-q1",
                        "Chemistry",
                        "Electrochemistry",
                        "Derive the Nernst equation and calculate the EMF of a Daniell cell at 298 K.",
                        "5 Marks",
                        "Medium",
                        "Use E_cell = E°_cell - (0.0591/2) log([Zn²⁺]/[Cu²⁺]).",
                        "https://www.youtube.com/watch?v=PmkCQByFR8A",
                    ),
                    _q(
                        "c12-q2",
                        "Chemistry",
                        "Coordination Compounds",
                        "State the postulates of Werner's theory of coordination compounds with examples.",
                        "5 Marks",
                        "Easy",
                        "Explain primary (ionizable) and secondary (non-ionizable, directional) valencies.",
                        "https://www.youtube.com/watch?v=O5Oa9DEdSDs",
                    ),
                ],
            },
        ],
    },
    {
        "class_level": "Class 12",
        "subject": "Biology",
        "description": "Molecular Genetics and DNA Replication.",
        "chapters": [
            {
                "id": "b12-ch1",
                "title": "Molecular Genetics",
                "summary": "Semi-conservative DNA replication, transcription, and lac operon.",
                "key_formulas": [
                    "Central Dogma: DNA → (Transcription) → mRNA → (Translation) → Protein",
                ],
                "questions": [
                    _q(
                        "b12-q1",
                        "Biology",
                        "Molecular Genetics",
                        "Explain the mechanism of semi-conservative DNA replication with enzymes involved.",
                        "5 Marks",
                        "Medium",
                        "Cover Helicase, DNA Polymerase III, Leading/Lagging strands, Okazaki fragments, Ligase.",
                        "https://www.youtube.com/watch?v=gcWWoO6B-0s",
                    ),
                ],
            },
        ],
    },
    {
        "class_level": "Class 12",
        "subject": "Computer Science",
        "description": "Python with SQL Database Integration & Data Visualization.",
        "chapters": [
            {
                "id": "cs12-ch1",
                "title": "Python & SQL Database Connectivity",
                "summary": "SQLite3 in Python, CRUD queries, and CSV handling.",
                "key_formulas": [
                    "SELECT col FROM table WHERE condition ORDER BY col;",
                ],
                "questions": [
                    _q(
                        "cs12-q1",
                        "Computer Science",
                        "Python & SQL",
                        "Write a Python program using sqlite3 to create a Student table, insert records, and display marks > 80.",
                        "5 Marks",
                        "Medium",
                        "Use sqlite3.connect(), cursor.execute(), and fetchall().",
                        "https://www.youtube.com/watch?v=hVvArNtRXcQ",
                    ),
                ],
            },
        ],
    },
    {
        "class_level": "Class 12",
        "subject": "English",
        "description": "Synthesis of Sentences & Simple/Compound/Complex Transformation.",
        "chapters": [
            {
                "id": "e12-ch1",
                "title": "Sentence Transformation",
                "summary": "Converting between Simple, Compound, and Complex sentences.",
                "key_formulas": [
                    "Simple: 1 finite verb | Compound: FANBOYS | Complex: subordinating conjunction",
                ],
                "questions": [
                    _q(
                        "e12-q1",
                        "English",
                        "Transformation",
                        "Transform into Complex and Compound: 'In spite of his illness, he attended the exam.'",
                        "2 Marks",
                        "Easy",
                        "Complex: 'Although he was ill, he attended the exam.' Compound: 'He was ill, yet he attended the exam.'",
                        "https://www.youtube.com/watch?v=34k4ueol5Rg",
                    ),
                ],
            },
        ],
    },
]


def _norm_search(text: str) -> str:
    return re.sub(r"[^a-z0-9]+", " ", text.replace("’", "'").casefold()).strip()


def _matches_query(q_filter: str, q_norm: str, q_words: list[str], q: dict, chapter_title: str) -> bool:
    haystack_raw = f"{q['question']} {q['answer_hint']} {chapter_title}".casefold()
    if q_filter in haystack_raw:
        return True
    haystack_norm = _norm_search(haystack_raw)
    if q_norm and q_norm in haystack_norm:
        return True
    return bool(q_words) and all(word in haystack_norm for word in q_words)


def get_matriculation_syllabus(
    class_level: str = "",
    subject: str = "",
    query: str = "",
) -> dict:
    """Return filtered matriculation syllabus chapters with direct YouTube video links."""
    cls_filter = class_level.strip().casefold()
    subj_filter = subject.strip().casefold()
    q_filter = query.strip().casefold()
    q_norm = _norm_search(query)
    q_words = [w for w in q_norm.split() if len(w) >= 2]

    classes = sorted(
        {item["class_level"] for item in SYLLABUS_DATA},
        key=lambda c: int(c.split()[-1]),
    )
    subjects = sorted({item["subject"] for item in SYLLABUS_DATA})

    filtered_units = []
    total_questions = 0
    for unit in SYLLABUS_DATA:
        if cls_filter and unit["class_level"].casefold() != cls_filter:
            continue
        if subj_filter and unit["subject"].casefold() != subj_filter:
            continue

        matched_chapters = []
        for ch in unit["chapters"]:
            questions = ch["questions"]
            if q_filter:
                questions = [
                    q
                    for q in questions
                    if _matches_query(q_filter, q_norm, q_words, q, ch["title"])
                ]
            if questions or not q_filter:
                total_questions += len(questions)
                matched_chapters.append({**ch, "questions": questions})

        if matched_chapters:
            filtered_units.append({**unit, "chapters": matched_chapters})

    return {
        "classes": classes,
        "subjects": subjects,
        "total_questions": total_questions,
        "units": filtered_units,
    }


_STOPWORDS = {
    "the", "and", "for", "with", "that", "this", "from", "into", "using",
    "find", "state", "explain", "prove", "what", "which", "when", "where",
    "are", "was", "were", "have", "has", "given", "show", "calculate",
}


def _tokens(text: str) -> set[str]:
    return {
        w
        for w in re.findall(r"[a-z0-9]+", text.casefold())
        if len(w) >= 3 and w not in _STOPWORDS
    }


def resolve_question_to_youtube(
    question_text: str,
    class_level: str = "",
    subject: str = "",
) -> dict:
    """Match extracted question text to syllabus or fetch a direct YouTube watch URL."""
    cleaned = " ".join(question_text.split()).strip()
    q_tokens = _tokens(cleaned)

    best_match = None
    best_score = 0.0
    for unit in SYLLABUS_DATA:
        if class_level and unit["class_level"].casefold() != class_level.strip().casefold():
            continue
        if subject and unit["subject"].casefold() != subject.strip().casefold():
            continue
        for ch in unit["chapters"]:
            for q in ch["questions"]:
                t = _tokens(q["question"] + " " + ch["title"])
                if not q_tokens or not t:
                    continue
                overlap = len(q_tokens & t) / max(1, min(len(q_tokens), len(t)))
                if overlap > best_score:
                    best_score = overlap
                    best_match = {
                        "id": q["id"],
                        "class_level": unit["class_level"],
                        "subject": unit["subject"],
                        "chapter": ch["title"],
                        "question": q["question"],
                        "answer_hint": q["answer_hint"],
                        "youtube_url": q["youtube_url"],
                    }

    if best_match and best_score >= 0.45:
        return {
            "question_text": cleaned,
            "youtube_url": best_match["youtube_url"],
            "matched_question": best_match,
            "source": "syllabus_match",
        }

    search_terms = " ".join(
        part for part in (class_level.strip(), subject.strip(), cleaned[:140]) if part
    )
    fallback_search = "https://www.youtube.com/results?search_query=" + urllib.parse.quote_plus(
        search_terms
    )
    direct_url = None
    try:
        req = urllib.request.Request(
            fallback_search,
            headers={"User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64)"},
        )
        html = urllib.request.urlopen(req, timeout=5).read().decode("utf-8", errors="ignore")
        m = re.search(r'"videoId":"([a-zA-Z0-9_-]{11})"', html)
        if m:
            direct_url = f"https://www.youtube.com/watch?v={m.group(1)}"
    except Exception:
        direct_url = None

    return {
        "question_text": cleaned,
        "youtube_url": direct_url or (best_match["youtube_url"] if best_match else fallback_search),
        "matched_question": best_match if best_score >= 0.2 else None,
        "source": "youtube_direct" if direct_url else ("syllabus_fallback" if best_match else "youtube_search"),
    }
