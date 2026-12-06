import json
import logging
import uuid
from typing import Any, Dict, List, Optional

from google import genai
from google.genai import types

from app.core.config import get_settings

logger = logging.getLogger("eduar.gemini")

# Curriculum-accurate fallback quiz bank used only if GEMINI_API_KEY is unset or unreachable
FALLBACK_QUIZ_BANK: Dict[str, List[Dict[str, Any]]] = {
    "human-heart": [
        {
            "question": "Which chamber of the human heart has the thickest muscular wall (myocardium) to pump blood throughout the entire systemic circulation?",
            "options": ["Right Atrium", "Right Ventricle", "Left Atrium", "Left Ventricle"],
            "correct_index": 3,
            "explanation": "The left ventricle must generate high pressure (~120 mmHg systolic) to propel oxygenated blood through the aorta to the entire body, making its myocardium roughly three times thicker than the right ventricle.",
        },
        {
            "question": "Which blood vessel is unique among major arteries because it carries deoxygenated blood away from the heart toward the lungs?",
            "options": ["Aorta", "Pulmonary Artery", "Superior Vena Cava", "Coronary Artery"],
            "correct_index": 1,
            "explanation": "Arteries carry blood away from the heart. The pulmonary artery transports deoxygenated blood from the right ventricle to the lungs for oxygenation.",
        },
        {
            "question": "Deoxygenated blood returning from the head, neck, and arms enters the right atrium through which vessel?",
            "options": ["Pulmonary Vein", "Aortic Arch", "Superior Vena Cava", "Carotid Artery"],
            "correct_index": 2,
            "explanation": "The superior vena cava drains deoxygenated venous blood from the upper half of the body directly into the right atrium.",
        },
        {
            "question": "What is the primary role of the coronary arteries visible on the surface of the heart?",
            "options": [
                "Deliver oxygen-rich blood to the heart muscle itself",
                "Pump blood from the lungs to the left atrium",
                "Filter metabolic waste from venous blood",
                "Regulate heart valve opening electrically",
            ],
            "correct_index": 0,
            "explanation": "Even though blood flows through the heart chambers, the thick myocardium requires its own dedicated oxygen supply delivered by the left and right coronary arteries branching off the ascending aorta.",
        },
        {
            "question": "Which valve separates the left atrium from the left ventricle to prevent backflow during systole?",
            "options": ["Tricuspid valve", "Pulmonary semilunar valve", "Mitral (bicuspid) valve", "Aortic semilunar valve"],
            "correct_index": 2,
            "explanation": "The mitral (bicuspid) valve allows oxygenated blood to flow from the left atrium into the left ventricle and snaps shut during ventricular contraction.",
        },
        {
            "question": "What happens to blood immediately after it leaves the right ventricle?",
            "options": [
                "It enters the aorta to supply the brain",
                "It travels via the pulmonary artery to the lungs for gas exchange",
                "It flows directly into the left ventricle",
                "It returns to the inferior vena cava",
            ],
            "correct_index": 1,
            "explanation": "Right ventricular contraction sends deoxygenated blood through the pulmonary valve and pulmonary artery into the pulmonary capillaries of the lungs.",
        },
        {
            "question": "Why are the walls of the aortic arch rich in elastic connective tissue?",
            "options": [
                "To exchange gases directly with surrounding ribs",
                "To absorb systolic pressure pulses and maintain continuous blood flow",
                "To store red blood cells during exercise",
                "To slow blood velocity before entering the lungs",
            ],
            "correct_index": 1,
            "explanation": "The Windkessel effect of the elastic aortic wall expands during systole and recoils during diastole, smoothing pulsatile blood flow into steady systemic perfusion.",
        },
        {
            "question": "Which chamber first receives freshly oxygenated blood returning from the lungs?",
            "options": ["Right Atrium", "Right Ventricle", "Left Atrium", "Left Ventricle"],
            "correct_index": 2,
            "explanation": "Four pulmonary veins deliver freshly oxygenated blood from the lungs directly into the left atrium.",
        },
    ],
    "solar-system": [
        {
            "question": "Approximately what percentage of the entire Solar System's mass is contained within the Sun?",
            "options": ["About 50%", "About 75%", "About 99.86%", "About 88%"],
            "correct_index": 2,
            "explanation": "The Sun contains 99.86% of the Solar System's total mass, creating the gravitational well that keeps all planets, asteroids, and comets in orbit.",
        },
        {
            "question": "Which planet is a gas giant whose average density is actually lower than liquid water?",
            "options": ["Jupiter", "Saturn", "Neptune", "Mars"],
            "correct_index": 1,
            "explanation": "Saturn's mean density is roughly 0.687 g/cm³ — less than liquid water (1.0 g/cm³) — because it is composed primarily of light hydrogen and helium gases.",
        },
        {
            "question": "What nuclear process powers the Sun's immense energy output in its core?",
            "options": [
                "Uranium nuclear fission",
                "Chemical combustion of oxygen",
                "Nuclear fusion of hydrogen into helium",
                "Radioactive decay of iron",
            ],
            "correct_index": 2,
            "explanation": "Under extreme core pressure and temperature (~15 million °C), the Sun fuses roughly 600 million tons of hydrogen nuclei into helium every second.",
        },
        {
            "question": "Which four planets are classified as rocky terrestrial planets?",
            "options": [
                "Mercury, Venus, Earth, Mars",
                "Jupiter, Saturn, Uranus, Neptune",
                "Earth, Mars, Jupiter, Saturn",
                "Mercury, Earth, Uranus, Neptune",
            ],
            "correct_index": 0,
            "explanation": "The four inner planets (Mercury, Venus, Earth, and Mars) have solid silicate crusts and metallic cores, unlike the outer gas and ice giants.",
        },
        {
            "question": "What are Saturn's prominent rings primarily made of?",
            "options": [
                "Solid iron bands",
                "Glowing plasma currents",
                "Billions of water-ice and rocky particles",
                "Condensed methane clouds",
            ],
            "correct_index": 2,
            "explanation": "Saturn's rings are composed of countless individual water-ice chunks and dust-coated rock particles ranging from micrometers to meters across.",
        },
        {
            "question": "How does Earth's relatively large Moon help stabilize our planet's long-term climate?",
            "options": [
                "By blocking all solar radiation",
                "By gravitationally stabilizing Earth's 23.4° axial tilt",
                "By heating Earth's oceans through nuclear decay",
                "By increasing Earth's orbital speed",
            ],
            "correct_index": 1,
            "explanation": "The Moon's gravitational torque dampens chaotic swings in Earth's obliquity (axial tilt), helping keep seasonal cycles relatively stable over millions of years.",
        },
        {
            "question": "According to Kepler's Third Law, how does a planet's orbital period change as its distance from the Sun increases?",
            "options": [
                "Outer planets take significantly longer to complete one orbit",
                "All planets orbit in the same 365-day period",
                "Outer planets orbit faster than inner planets",
                "Distance has no effect on orbital period",
            ],
            "correct_index": 0,
            "explanation": "Orbital period squared is proportional to semi-major axis cubed (T² ∝ a³), so planets farther from the Sun experience weaker gravity and travel much longer paths more slowly.",
        },
        {
            "question": "Which planet has the fastest rotation period in the Solar System (under 10 hours), producing strong equatorial cloud bands?",
            "options": ["Venus", "Mercury", "Jupiter", "Mars"],
            "correct_index": 2,
            "explanation": "Despite being the largest planet, Jupiter spins once every ~9 hours 55 minutes, stretching its atmospheric storms into dramatic zonal bands.",
        },
    ],
    "electromagnetic-generator": [
        {
            "question": "According to Faraday's Law of Electromagnetic Induction, what induces an electromotive force (EMF) in the rotating copper coil?",
            "options": [
                "Keeping magnetic flux constant over time",
                "A changing magnetic flux passing through the coil loop",
                "Heating the carbon brushes with friction",
                "Insulating the stator magnets",
            ],
            "correct_index": 1,
            "explanation": "Faraday's Law states EMF = -N · dΦ/dt: voltage is induced whenever the magnetic flux Φ through the coil changes with time.",
        },
        {
            "question": "What is the specific purpose of the split-ring commutator in a DC generator?",
            "options": [
                "Increase the magnetic field strength of the stator",
                "Reverse external connections every half-turn so output current flows in one direction (DC)",
                "Cool the copper windings during high speed",
                "Store electrical charge like a battery",
            ],
            "correct_index": 1,
            "explanation": "As the armature rotates, the induced EMF reverses polarity every 180°. The split-ring commutator swaps brush contacts in sync, rectifying the output into unidirectional DC.",
        },
        {
            "question": "Outside a permanent magnet, in which direction do magnetic flux lines (B-field) point?",
            "options": [
                "From South pole to North pole",
                "From North pole to South pole",
                "Radially inward toward the center shaft",
                "In random directions independent of poles",
            ],
            "correct_index": 1,
            "explanation": "By convention, external magnetic field lines emerge from the North pole and enter the South pole.",
        },
        {
            "question": "Why is the copper armature coil wound around a laminated soft iron core?",
            "options": [
                "To make the rotor lighter",
                "To concentrate magnetic flux and reduce eddy current losses",
                "To insulate the shaft from rotation",
                "To block magnetic fields from reaching the copper",
            ],
            "correct_index": 1,
            "explanation": "Soft iron has high magnetic permeability (concentrating flux lines through the coil), and laminations break up circular eddy currents that would waste energy as heat.",
        },
        {
            "question": "Which change will directly DOUBLE the peak induced EMF in a simple generator?",
            "options": [
                "Doubling the number of turns (N) in the copper armature coil",
                "Halving the rotational angular velocity",
                "Removing one of the stator magnets",
                "Increasing the brush contact resistance",
            ],
            "correct_index": 0,
            "explanation": "Peak EMF equals N · B · A · ω, so doubling the number of coil turns (N), magnetic field (B), area (A), or angular speed (ω) doubles the peak voltage.",
        },
        {
            "question": "What role do the carbon brushes play in the generator assembly?",
            "options": [
                "They spin the iron core mechanically",
                "They provide low-friction sliding electrical contact to the rotating commutator",
                "They generate the magnetic field",
                "They convert DC into AC",
            ],
            "correct_index": 1,
            "explanation": "Stationary carbon brushes press gently against the spinning split-ring commutator, transferring generated current to the external output terminals without tangling wires.",
        },
    ],
    "caffeine-molecule": [
        {
            "question": "What is the exact molecular formula of caffeine?",
            "options": ["C6H12O6", "C8H10N4O2", "C2H5OH", "C7H8N4O2"],
            "correct_index": 1,
            "explanation": "Caffeine (1,3,7-trimethylxanthine) consists of 8 carbon, 10 hydrogen, 4 nitrogen, and 2 oxygen atoms: C₈H₁₀N₄O₂.",
        },
        {
            "question": "How does caffeine promote wakefulness at the molecular level in the brain?",
            "options": [
                "It breaks down ATP directly",
                "It competitively blocks adenosine receptors due to structural similarity",
                "It destroys neural myelin sheaths",
                "It permanently fuses hemoglobin molecules",
            ],
            "correct_index": 1,
            "explanation": "Caffeine's fused xanthine ring closely mimics the purine core of adenosine, allowing it to bind adenosine A2A receptors without activating them and blocking drowsiness signals.",
        },
        {
            "question": "What is the 3D bond geometry around the sp³-hybridized carbon in each methyl group (-CH₃)?",
            "options": ["Linear (180°)", "Trigonal planar (120°)", "Tetrahedral (109.5°)", "Octahedral (90°)"],
            "correct_index": 2,
            "explanation": "Each methyl carbon forms four single sigma bonds (sp³ hybridization), adopting a tetrahedral geometry with ~109.5° bond angles.",
        },
        {
            "question": "Why are the two fused rings of caffeine's xanthine core flat (planar)?",
            "options": [
                "Hydrogen atoms weigh them down",
                "Conjugated sp² hybridization and delocalized π-electrons lock the rings into a plane",
                "Ionic bonds pull the atoms into a cube",
                "They contain only single C-C bonds",
            ],
            "correct_index": 1,
            "explanation": "Ring atoms in the pyrimidinedione and imidazole rings share sp²-hybridized orbitals and conjugated π electrons, enforcing planarity across the core.",
        },
        {
            "question": "What chemical property do the two carbonyl oxygen atoms (C=O) contribute to caffeine?",
            "options": [
                "They act as polar hydrogen-bond acceptors",
                "They make the molecule purely nonpolar",
                "They donate protons as strong acids",
                "They form metallic bonds",
            ],
            "correct_index": 0,
            "explanation": "Oxygen's high electronegativity pulls electron density in the C=O double bond, giving lone pairs that readily accept hydrogen bonds from water and receptor residues.",
        },
        {
            "question": "In CPK molecular color coding shown in the 3D model, which color represents Nitrogen atoms?",
            "options": ["Red", "Blue", "White", "Dark Grey/Black"],
            "correct_index": 1,
            "explanation": "Standard CPK coloring uses dark grey/black for Carbon, blue for Nitrogen, red for Oxygen, and white for Hydrogen.",
        },
    ],
    "jet-turbine": [
        {
            "question": "In a modern high-bypass turbofan jet engine, which component generates the majority (often >75%) of total forward thrust?",
            "options": ["High-pressure turbine", "Large front intake fan (bypass airflow)", "Combustion liner", "Central drive shaft"],
            "correct_index": 1,
            "explanation": "Accelerating a massive volume of cool bypass air modestly via the front fan is far more propulsively efficient than accelerating a small core stream to extreme speed.",
        },
        {
            "question": "What thermodynamic cycle describes the four continuous stages of a jet engine (compression, combustion, expansion, exhaust)?",
            "options": ["Carnot cycle", "Otto cycle", "Brayton cycle", "Rankine cycle"],
            "correct_index": 2,
            "explanation": "Gas turbine and jet engines operate on the open Brayton cycle: adiabatic compression, constant-pressure heat addition (combustion), adiabatic expansion through the turbine, and exhaust.",
        },
        {
            "question": "What powers the rotation of the multi-stage axial compressor and front intake fan during flight?",
            "options": [
                "An onboard electric starter battery running continuously",
                "The downstream turbine stages connected via the central drive shaft",
                "Aerodynamic lift from the aircraft wings",
                "Ram air alone without mechanical coupling",
            ],
            "correct_index": 1,
            "explanation": "Hot, high-energy gases exiting the combustion chamber spin the turbine blades, which transfer torque forward through concentric central shafts to drive the compressor and fan.",
        },
        {
            "question": "What is the main function of the convergent exhaust nozzle at the rear of the engine?",
            "options": [
                "Compress incoming cold air",
                "Accelerate residual hot exhaust gases to high velocity to generate reaction thrust",
                "Cool the fuel lines before ignition",
                "Mix lubricating oil into the exhaust",
            ],
            "correct_index": 1,
            "explanation": "By narrowing the flow cross-section, the convergent nozzle converts remaining gas pressure energy into rearward kinetic velocity, producing forward thrust per Newton's Third Law.",
        },
        {
            "question": "Why are high-pressure turbine blades manufactured from single-crystal nickel superalloys?",
            "options": [
                "They are cheaper than aluminum",
                "Eliminating crystal grain boundaries prevents creep deformation at >1,500 °C and extreme RPM",
                "Nickel is lighter than carbon fiber",
                "To make the blades magnetic",
            ],
            "correct_index": 1,
            "explanation": "At extreme temperatures and centrifugal forces, grain boundaries are weak points for creep and cracking; single-crystal superalloys plus internal cooling channels withstand these loads.",
        },
        {
            "question": "What happens to the core airflow as it passes through successive stages of the axial compressor?",
            "options": [
                "Pressure and temperature both drop sharply",
                "Pressure and temperature rise dramatically (30-50x atmospheric pressure)",
                "Fuel ignites inside the first fan stage",
                "Airflow slows to zero velocity",
            ],
            "correct_index": 1,
            "explanation": "Each rotor-stator pair does mechanical work on the air and diffuses it, steadily raising both pressure and temperature to prepare dense air for efficient combustion.",
        },
    ],
    "dna-helix": [
        {
            "question": "According to Chargaff's complementary base-pairing rules in DNA, which base always pairs with Adenine (A)?",
            "options": ["Guanine (G)", "Cytosine (C)", "Thymine (T)", "Uracil (U)"],
            "correct_index": 2,
            "explanation": "In double-stranded DNA, the purine Adenine (A) always forms two hydrogen bonds with the pyrimidine Thymine (T). Uracil only replaces Thymine in RNA.",
        },
        {
            "question": "How many hydrogen bonds stabilize a Cytosine–Guanine (C–G) base pair compared to an A–T pair?",
            "options": [
                "C–G has 3 hydrogen bonds; A–T has 2 hydrogen bonds",
                "C–G has 1 hydrogen bond; A–T has 4",
                "Both pairs have exactly 2 covalent bonds",
                "C–G has 2 hydrogen bonds; A–T has 3",
            ],
            "correct_index": 0,
            "explanation": "C–G base pairs share three hydrogen bonds versus two for A–T pairs, which is why GC-rich DNA regions have higher thermal melting temperatures.",
        },
        {
            "question": "What two chemical components alternate to form the outer structural rails (backbone) of the DNA double helix?",
            "options": [
                "Amino acids and lipids",
                "Deoxyribose sugars and phosphate groups",
                "Glucose rings and nitrogen gas",
                "Histone proteins and fatty acids",
            ],
            "correct_index": 1,
            "explanation": "Strong covalent phosphodiester bonds link alternating deoxyribose 5-carbon sugars and negatively charged phosphate groups along each outer strand.",
        },
        {
            "question": "Why are the two strands of DNA described as 'antiparallel'?",
            "options": [
                "They repel each other magnetically",
                "One strand runs 5'→3' while its complementary partner runs in the opposite 3'→5' direction",
                "They never form hydrogen bonds",
                "One strand is made of protein and the other of sugar",
            ],
            "correct_index": 1,
            "explanation": "The chemical orientation of the deoxyribose sugar-phosphate linkages runs in opposite directions on the two strands so the complementary bases align properly for hydrogen bonding.",
        },
        {
            "question": "Why is it biologically advantageous that base pairs are held together by hydrogen bonds rather than covalent bonds?",
            "options": [
                "Hydrogen bonds are individually weak enough for helicase to unzip DNA during replication yet collectively very stable",
                "Hydrogen bonds glow under microscopes",
                "Covalent bonds cannot form between carbon and nitrogen",
                "Hydrogen bonds make DNA positively charged",
            ],
            "correct_index": 0,
            "explanation": "Millions of hydrogen bonds give DNA great overall stability, while allowing enzymes like helicase to cleanly separate strands locally for replication and transcription.",
        },
        {
            "question": "What electrical charge do the phosphate groups (PO₄⁻) give to the DNA molecule at physiological pH?",
            "options": ["Strongly positive", "Neutral", "Net negative charge", "Alternating positive and neutral"],
            "correct_index": 2,
            "explanation": "Each phosphate group carries a negative charge at cellular pH, making DNA hydrophilic and causing it to migrate toward the positive electrode in gel electrophoresis.",
        },
    ],
}


def _extract_json(text: str) -> Any:
    cleaned = text.strip()
    if cleaned.startswith("```"):
        cleaned = cleaned.split("\n", 1)[-1]
        if cleaned.endswith("```"):
            cleaned = cleaned[:-3]
    return json.loads(cleaned.strip())


class GeminiTutorService:
    def __init__(self) -> None:
        self._client: Optional[genai.Client] = None

    def _get_client(self) -> Optional[genai.Client]:
        settings = get_settings()
        if not settings.has_real_gemini_key:
            return None
        if self._client is None:
            self._client = genai.Client(api_key=settings.gemini_api_key)
        return self._client

    async def ask_tutor(
        self,
        lesson: Dict[str, Any],
        question: str,
        component_id: Optional[str] = None,
        component_label: Optional[str] = None,
        mode: str = "chat",
        grade_level: str = "High School",
        history: Optional[List[Dict[str, str]]] = None,
    ) -> Dict[str, Any]:
        hotspot = None
        if component_id:
            hotspot = next((h for h in lesson.get("hotspots", []) if h["id"] == component_id), None)

        client = self._get_client()
        settings = get_settings()

        if client is not None:
            try:
                mode_instruction = {
                    "simple": "Explain in crystal-clear, beginner-friendly language with an intuitive everyday analogy.",
                    "examples": "Focus on 2-3 vivid real-world applications or biological/engineering examples.",
                    "summary": "Provide a structured, concise learning summary covering key concepts and takeaways.",
                    "chat": "Answer the student's question accurately, engagingly, and clearly.",
                }.get(mode, "Answer clearly and concisely.")

                hotspot_ctx = ""
                if hotspot:
                    hotspot_ctx = (
                        f"Selected 3D Component: {hotspot['label']}\n"
                        f"Component Summary: {hotspot['short_desc']}\n"
                        f"Component Key Facts: {'; '.join(hotspot.get('key_facts', []))}\n"
                    )
                elif component_label:
                    hotspot_ctx = f"Selected 3D Component: {component_label}\n"

                recent_history = ""
                if history:
                    turns = history[-6:]
                    recent_history = "\n".join(
                        f"{t.get('role', 'user').upper()}: {t.get('content', '')}" for t in turns
                    )

                prompt = f"""You are EduAR AI, an expert interactive STEM tutor assisting a {grade_level} student inspecting a 3D Augmented Reality model.

Active 3D Model: {lesson['title']} ({lesson['category']})
Model Overview: {lesson['description']}
Learning Objectives: {'; '.join(lesson.get('learning_objectives', []))}
{hotspot_ctx}
Mode Directive: {mode_instruction}

Recent Conversation:
{recent_history}

Student Question: {question}

Respond strictly as valid JSON matching this exact schema:
{{
  "reply": "Clear, engaging explanation in 2-5 concise sentences tailored to the student's level.",
  "key_takeaways": ["2 to 3 crisp bullet takeaways"],
  "examples": ["1 to 2 memorable real-world examples or analogies"],
  "suggested_questions": ["2 to 3 short follow-up questions the student could click next"]
}}"""

                response = client.models.generate_content(
                    model=settings.gemini_model,
                    contents=prompt,
                    config=types.GenerateContentConfig(
                        response_mime_type="application/json",
                        temperature=0.5,
                    ),
                )
                parsed = _extract_json(response.text or "{}")
                if isinstance(parsed, dict) and parsed.get("reply"):
                    return {
                        "reply": str(parsed["reply"]),
                        "key_takeaways": list(parsed.get("key_takeaways", []))[:4],
                        "examples": list(parsed.get("examples", []))[:3],
                        "suggested_questions": list(parsed.get("suggested_questions", []))[:3],
                        "provider": "gemini",
                    }
            except Exception as exc:
                logger.warning("Gemini chat request failed; using curriculum fallback: %s", exc)

        return self._fallback_tutor_response(lesson, hotspot, component_label, question, mode)

    def _fallback_tutor_response(
        self,
        lesson: Dict[str, Any],
        hotspot: Optional[Dict[str, Any]],
        component_label: Optional[str],
        question: str,
        mode: str,
    ) -> Dict[str, Any]:
        target_name = hotspot["label"] if hotspot else (component_label or lesson["title"])
        facts = hotspot["key_facts"] if hotspot else lesson.get("learning_objectives", [])
        desc = hotspot["short_desc"] if hotspot else lesson["description"]

        if mode == "summary":
            reply = (
                f"**{lesson['title']} ({lesson['category']}) — Quick Study Summary**\n\n"
                f"{lesson['description']} When inspecting the 3D model, pay attention to how "
                f"its {len(lesson.get('hotspots', []))} core structures work together as a unified system."
            )
            takeaways = lesson.get("learning_objectives", [])[:3]
            examples = [
                f"Use the AR marker ({lesson['marker_code']}) to rotate the model and trace how {target_name} connects to neighboring parts."
            ]
        elif mode == "examples":
            reply = (
                f"Here is how **{target_name}** in **{lesson['title']}** connects to real life: "
                f"{desc} Understanding this mechanism helps engineers, scientists, and clinicians solve practical problems every day."
            )
            takeaways = facts[:2]
            examples = [
                f"Real-world parallel: {target_name} operates on the same physical/biological principles studied in {lesson['category']} labs.",
                f"Try zooming into {target_name} in AR Studio and comparing it with adjacent components to spot cause-and-effect relationships.",
            ]
        elif mode == "simple":
            reply = (
                f"In simple terms, **{target_name}** is a vital part of {lesson['title']}: {desc} "
                f"Think of it as a specialized component with one clear job that keeps the entire {lesson['category'].lower()} system running smoothly."
            )
            takeaways = facts[:2]
            examples = [
                f"Tip: Tap other numbered labels on the 3D model to see how {target_name} interacts with the rest of {lesson['title']}."
            ]
        else:
            reply = (
                f"Great question about **{target_name}**! {desc} "
                f"Specifically regarding \"{question}\": {facts[0] if facts else lesson['description']} "
                "(Note: Add your GEMINI_API_KEY in backend/.env to enable live Google Gemini generative responses.)"
            )
            takeaways = facts[:3]
            examples = [
                f"Inspect {target_name} from multiple angles in 3D/AR to reinforce spatial understanding."
            ]

        other_hotspots = [
            h["label"] for h in lesson.get("hotspots", []) if h["label"] != target_name
        ]
        suggested = [
            f"Explain {other_hotspots[0]} simply" if other_hotspots else f"Summarize {lesson['title']}",
            f"Give real-world examples of {target_name}",
            f"Quiz me on {lesson['category']} key concepts",
        ]

        return {
            "reply": reply,
            "key_takeaways": takeaways,
            "examples": examples,
            "suggested_questions": suggested,
            "provider": "curriculum_fallback",
        }

    async def generate_quiz(
        self,
        lesson: Dict[str, Any],
        difficulty: str = "Intermediate",
        num_questions: int = 5,
    ) -> Dict[str, Any]:
        num_questions = max(2, min(10, num_questions))
        client = self._get_client()
        settings = get_settings()

        if client is not None:
            try:
                hotspot_summary = "\n".join(
                    f"- {h['label']}: {h['short_desc']} ({'; '.join(h.get('key_facts', []))})"
                    for h in lesson.get("hotspots", [])
                )
                prompt = f"""Create a {difficulty}-level multiple-choice quiz with exactly {num_questions} questions for a student who just studied this 3D AR lesson.

Topic: {lesson['title']}
Category: {lesson['category']}
Description: {lesson['description']}
Key Structures:
{hotspot_summary}

Return strictly valid JSON with this exact schema:
{{
  "questions": [
    {{
      "question": "Clear unambiguous multiple-choice question?",
      "options": ["Option A", "Option B", "Option C", "Option D"],
      "correct_index": 0,
      "explanation": "Concise 1-2 sentence explanation of why the correct answer is right."
    }}
  ]
}}"""

                response = client.models.generate_content(
                    model=settings.gemini_model,
                    contents=prompt,
                    config=types.GenerateContentConfig(
                        response_mime_type="application/json",
                        temperature=0.4,
                    ),
                )
                parsed = _extract_json(response.text or "{}")
                raw_qs = parsed.get("questions", []) if isinstance(parsed, dict) else []
                valid_qs = []
                for q in raw_qs[:num_questions]:
                    opts = q.get("options", [])
                    c_idx = int(q.get("correct_index", 0))
                    if len(opts) == 4 and 0 <= c_idx < 4 and q.get("question"):
                        valid_qs.append(
                            {
                                "id": f"q-{uuid.uuid4().hex[:8]}",
                                "question": str(q["question"]),
                                "options": [str(o) for o in opts],
                                "correct_index": c_idx,
                                "explanation": str(
                                    q.get("explanation", "Review the 3D lesson model for details.")
                                ),
                            }
                        )
                if len(valid_qs) >= min(2, num_questions):
                    return {
                        "questions": valid_qs,
                        "provider": "gemini",
                    }
            except Exception as exc:
                logger.warning("Gemini quiz generation failed; using curriculum quiz bank: %s", exc)

        # Fallback to curriculum-accurate bank
        bank = FALLBACK_QUIZ_BANK.get(lesson["slug"], FALLBACK_QUIZ_BANK["human-heart"])
        selected = bank[:num_questions]
        questions = [
            {
                "id": f"q-{idx + 1}-{uuid.uuid4().hex[:6]}",
                "question": item["question"],
                "options": list(item["options"]),
                "correct_index": int(item["correct_index"]),
                "explanation": item["explanation"],
            }
            for idx, item in enumerate(selected)
        ]
        return {"questions": questions, "provider": "curriculum_fallback"}


gemini_service = GeminiTutorService()

