from datetime import datetime, timedelta, timezone
from typing import Any, Dict, List

import bcrypt

SEED_LESSONS: List[Dict[str, Any]] = [
    {
        "slug": "human-heart",
        "category": "Human Anatomy",
        "title": "Human Heart & Circulatory Chambers",
        "subtitle": "Four-chambered muscular pump & major vessels",
        "description": (
            "Explore the oxygenated and deoxygenated pathways of the human heart, including the "
            "four chambers, aortic arch, pulmonary trunk, and coronary blood supply."
        ),
        "difficulty": "Intermediate",
        "model_url": "/models/human-heart.glb",
        "marker_index": 0,
        "marker_image_url": "/markers/marker-human-heart.png",
        "marker_code": "AR-ANAT-01",
        "estimated_minutes": 12,
        "accent_color": "#ef4444",
        "default_scale": 1.0,
        "camera_position": [0, 0.2, 3.2],
        "learning_objectives": [
            "Trace deoxygenated and oxygenated blood across all four chambers",
            "Identify the structural difference between the left and right ventricles",
            "Explain the role of the aorta, vena cava, and coronary arteries",
        ],
        "hotspots": [
            {
                "id": "left-ventricle",
                "label": "Left Ventricle",
                "position": [0.35, -0.25, 0.45],
                "short_desc": "Thickest-walled heart chamber that pumps oxygen-rich blood into the aorta.",
                "key_facts": [
                    "Myocardium is ~3x thicker than the right ventricle to generate systemic blood pressure.",
                    "Receives oxygenated blood from the left atrium through the mitral (bicuspid) valve.",
                ],
            },
            {
                "id": "right-ventricle",
                "label": "Right Ventricle",
                "position": [-0.3, -0.2, 0.5],
                "short_desc": "Pumps deoxygenated blood through the pulmonary artery to the lungs.",
                "key_facts": [
                    "Operates at lower pressure than the left ventricle for pulmonary circulation.",
                    "Separated from the right atrium by the tricuspid valve.",
                ],
            },
            {
                "id": "aorta",
                "label": "Aortic Arch",
                "position": [0.05, 1.05, 0.1],
                "short_desc": "The largest artery in the body, distributing oxygenated blood systemically.",
                "key_facts": [
                    "Branches into brachiocephalic, left common carotid, and left subclavian arteries.",
                    "Elastic walls dampen pressure spikes from left ventricular systole.",
                ],
            },
            {
                "id": "pulmonary-artery",
                "label": "Pulmonary Artery",
                "position": [0.12, 0.65, 0.42],
                "short_desc": "Carries deoxygenated blood from the right ventricle to the lungs for gas exchange.",
                "key_facts": [
                    "One of the only arteries in the body that carries deoxygenated blood.",
                    "Splits into left and right pulmonary arteries beneath the aortic arch.",
                ],
            },
            {
                "id": "superior-vena-cava",
                "label": "Superior Vena Cava",
                "position": [-0.54, 0.82, 0.08],
                "short_desc": "Returns deoxygenated blood from the upper body into the right atrium.",
                "key_facts": [
                    "Drains the head, neck, arms, and upper thorax.",
                    "Works alongside the inferior vena cava to fill the right atrium.",
                ],
            },
        ],
    },
    {
        "slug": "solar-system",
        "category": "Solar System",
        "title": "Our Solar System & Planetary Orbits",
        "subtitle": "Heliocentric orbital mechanics & planet taxonomy",
        "description": (
            "Inspect the Sun and all eight planets in 3D space, comparing rocky terrestrial worlds "
            "against gas and ice giants along concentric orbital planes."
        ),
        "difficulty": "Beginner",
        "model_url": "/models/solar-system.glb",
        "marker_index": 1,
        "marker_image_url": "/markers/marker-solar-system.png",
        "marker_code": "AR-ASTRO-02",
        "estimated_minutes": 10,
        "accent_color": "#f59e0b",
        "default_scale": 1.0,
        "camera_position": [0, 1.5, 3.0],
        "learning_objectives": [
            "Distinguish inner terrestrial planets from outer gas and ice giants",
            "Understand how gravitational pull governs Keplerian orbital periods",
            "Compare atmospheric and ring compositions across Jupiter and Saturn",
        ],
        "hotspots": [
            {
                "id": "sun",
                "label": "The Sun",
                "position": [0, 0.22, 0],
                "short_desc": "G-type main-sequence star holding 99.86% of the Solar System mass.",
                "key_facts": [
                    "Fuses ~600 million tons of hydrogen into helium every second in its core.",
                    "Surface photosphere temperature averages 5,500 °C.",
                ],
            },
            {
                "id": "earth",
                "label": "Earth & Moon",
                "position": [-0.44, 0.14, -0.27],
                "short_desc": "Third planet from the Sun, located within the circumstellar habitable zone.",
                "key_facts": [
                    "Only known body with liquid surface oceans and active plate tectonics.",
                    "Its relatively large Moon stabilizes Earth's 23.4° axial tilt.",
                ],
            },
            {
                "id": "jupiter",
                "label": "Jupiter",
                "position": [0.44, 0.18, 0.68],
                "short_desc": "Largest planet in the Solar System, a hydrogen-helium gas giant.",
                "key_facts": [
                    "More than twice as massive as all other planets combined.",
                    "Rotates in under 10 hours, creating prominent equatorial cloud bands.",
                ],
            },
            {
                "id": "saturn",
                "label": "Saturn & Rings",
                "position": [-0.32, 0.2, -0.97],
                "short_desc": "Gas giant renowned for its expansive icy ring system.",
                "key_facts": [
                    "Rings consist of billions of water-ice and rocky particles.",
                    "Saturn's average density is lower than liquid water.",
                ],
            },
        ],
    },
    {
        "slug": "electromagnetic-generator",
        "category": "Physics",
        "title": "Electromagnetic Induction Generator",
        "subtitle": "Faraday's Law, magnetic flux & DC commutation",
        "description": (
            "Visualize how rotating a copper armature coil inside a magnetic field induces "
            "electromotive force (EMF) and converts mechanical energy into electrical current."
        ),
        "difficulty": "Intermediate",
        "model_url": "/models/electromagnetic-generator.glb",
        "marker_index": 2,
        "marker_image_url": "/markers/marker-electromagnetic-generator.png",
        "marker_code": "AR-PHYS-03",
        "estimated_minutes": 15,
        "accent_color": "#06b6d4",
        "default_scale": 1.0,
        "camera_position": [1.8, 1.1, 2.7],
        "learning_objectives": [
            "Apply Faraday's Law of Electromagnetic Induction to a rotating coil",
            "Trace magnetic flux lines from the North pole to the South pole",
            "Explain how a split-ring commutator rectifies alternating EMF into DC",
        ],
        "hotspots": [
            {
                "id": "stator-magnets",
                "label": "North & South Stator Magnets",
                "position": [-0.82, 0.35, 0.1],
                "short_desc": "Permanent magnets establishing a steady magnetic field across the air gap.",
                "key_facts": [
                    "Magnetic field lines point externally from the North pole to the South pole.",
                    "Stronger magnetic field density (B) increases induced voltage proportionally.",
                ],
            },
            {
                "id": "copper-coil",
                "label": "Copper Armature Coil",
                "position": [0.0, 0.3, -0.05],
                "short_desc": "Multi-turn conducting loop that cuts across magnetic flux lines as it rotates.",
                "key_facts": [
                    "Induced EMF equals -N * dPhi/dt (number of turns times rate of flux change).",
                    "Wound around a laminated iron core to concentrate magnetic flux.",
                ],
            },
            {
                "id": "magnetic-flux",
                "label": "Magnetic Flux Lines (B-Field)",
                "position": [0.35, 0.24, 0.28],
                "short_desc": "Vector field lines illustrating magnetic flux density passing through the coil.",
                "key_facts": [
                    "Flux Phi = B * A * cos(theta) varies sinusoidally as the coil rotates.",
                    "Maximum EMF occurs when the coil plane is parallel to the field lines.",
                ],
            },
            {
                "id": "commutator",
                "label": "Split-Ring Commutator & Brushes",
                "position": [0.0, 0.08, 0.72],
                "short_desc": "Mechanical rotary switch that reverses external coil connections every half-turn.",
                "key_facts": [
                    "Converts internal alternating current into unidirectional DC output.",
                    "Carbon brushes maintain low-friction sliding electrical contact.",
                ],
            },
        ],
    },
    {
        "slug": "caffeine-molecule",
        "category": "Chemistry",
        "title": "Caffeine Molecular Structure (C₈H₁₀N₄O₂)",
        "subtitle": "Xanthine alkaloid geometry, double bonds & functional groups",
        "description": (
            "Examine the 3D ball-and-stick geometry of a caffeine molecule with CPK atomic coloring, "
            "fused heterocyclic rings, carbonyl double bonds, and methyl substituents."
        ),
        "difficulty": "Intermediate",
        "model_url": "/models/caffeine-molecule.glb",
        "marker_index": 3,
        "marker_image_url": "/markers/marker-caffeine-molecule.png",
        "marker_code": "AR-CHEM-04",
        "estimated_minutes": 11,
        "accent_color": "#8b5cf6",
        "default_scale": 1.0,
        "camera_position": [0, 0.3, 3.0],
        "learning_objectives": [
            "Identify the fused pyrimidinedione and imidazole rings of the xanthine core",
            "Recognize sp2 planar vs sp3 tetrahedral carbon geometries",
            "Relate caffeine's molecular similarity to adenosine to its CNS stimulant effect",
        ],
        "hotspots": [
            {
                "id": "carbonyl-group",
                "label": "Carbonyl Oxygen (C=O)",
                "position": [-0.85, -0.42, 0.15],
                "short_desc": "Polar carbon-oxygen double bond enabling hydrogen-bond acceptance.",
                "key_facts": [
                    "Electronegative oxygen pulls electron density, creating a partial negative charge.",
                    "Key interaction site when caffeine binds to adenosine A2A receptors.",
                ],
            },
            {
                "id": "xanthine-ring",
                "label": "Pyrimidinedione Ring",
                "position": [-0.15, 0.06, 0.18],
                "short_desc": "Six-membered planar heterocyclic ring containing two nitrogen atoms.",
                "key_facts": [
                    "Conjugated pi-electron system keeps the core rings rigid and planar.",
                    "Shared structural backbone with theobromine and theophylline.",
                ],
            },
            {
                "id": "imidazole-ring",
                "label": "Imidazole Ring",
                "position": [0.78, 0.04, 0.18],
                "short_desc": "Five-membered nitrogen-containing aromatic ring fused to the core.",
                "key_facts": [
                    "Contains an sp2-hybridized basic nitrogen (N9) and methylated N7.",
                    "Gives caffeine purine-like structural mimicry of adenosine.",
                ],
            },
            {
                "id": "methyl-group",
                "label": "Methyl Substituent (-CH₃)",
                "position": [-0.88, 0.56, 0.18],
                "short_desc": "Tetrahedral sp3 carbon bonded to three hydrogens (109.5° bond angles).",
                "key_facts": [
                    "Caffeine is 1,3,7-trimethylxanthine — bearing three methyl groups.",
                    "Increases lipophilicity so caffeine rapidly crosses the blood-brain barrier.",
                ],
            },
        ],
    },
    {
        "slug": "jet-turbine",
        "category": "Engineering",
        "title": "Turbofan Jet Engine Cutaway",
        "subtitle": "Brayton cycle thermodynamics & axial turbomachinery",
        "description": (
            "Step inside a cutaway axial-flow turbofan engine to study intake air acceleration, "
            "multi-stage compression, continuous combustion, turbine extraction, and nozzle thrust."
        ),
        "difficulty": "Advanced",
        "model_url": "/models/jet-turbine.glb",
        "marker_index": 4,
        "marker_image_url": "/markers/marker-jet-turbine.png",
        "marker_code": "AR-ENG-05",
        "estimated_minutes": 16,
        "accent_color": "#f97316",
        "default_scale": 1.0,
        "camera_position": [0.4, 0.7, 3.0],
        "learning_objectives": [
            "Map the four stages of the Brayton thermodynamic cycle to physical engine sections",
            "Explain how the turbine drives the upstream compressor via the central shaft",
            "Understand bypass ratio and convergent nozzle thrust generation",
        ],
        "hotspots": [
            {
                "id": "intake-fan",
                "label": "Intake Fan Blades",
                "position": [-0.78, 0.35, 0.35],
                "short_desc": "Draws in high volumes of ambient air, splitting bypass and core flows.",
                "key_facts": [
                    "In modern high-bypass turbofans, the fan generates over 75% of total thrust.",
                    "Engineered from titanium or carbon-fiber composites with twisted airfoil profiles.",
                ],
            },
            {
                "id": "compressor",
                "label": "Multi-Stage Axial Compressor",
                "position": [-0.2, 0.32, 0.32],
                "short_desc": "Progressively squeezes core air to 30-50x atmospheric pressure.",
                "key_facts": [
                    "Alternating rotating blades and stationary stators raise pressure and temperature.",
                    "High pressure ratio directly improves thermodynamic cycle efficiency.",
                ],
            },
            {
                "id": "combustion-chamber",
                "label": "Annular Combustion Chamber",
                "position": [0.3, 0.28, 0.3],
                "short_desc": "Injects atomized jet fuel into compressed air for continuous combustion.",
                "key_facts": [
                    "Operates at near-constant pressure while gas temperatures exceed 1,700 °C.",
                    "Dilution cooling air protects metal liners from melting.",
                ],
            },
            {
                "id": "turbine-stage",
                "label": "High-Pressure Turbine",
                "position": [0.64, 0.3, 0.28],
                "short_desc": "Extracts rotational work from hot expanding gases to spin the compressor.",
                "key_facts": [
                    "Single-crystal nickel superalloy blades withstand extreme centrifugal & thermal loads.",
                    "Mechanically coupled to the compressor and fan through the central drive shaft.",
                ],
            },
            {
                "id": "exhaust-nozzle",
                "label": "Convergent Exhaust Nozzle",
                "position": [1.06, 0.22, 0.25],
                "short_desc": "Accelerates remaining hot gases rearward to produce reaction thrust.",
                "key_facts": [
                    "Follows Newton's Third Law: rearward momentum flux creates forward thrust.",
                    "Converging area trades residual gas pressure for high exhaust velocity.",
                ],
            },
        ],
    },
    {
        "slug": "dna-helix",
        "category": "Biology",
        "title": "DNA Double Helix & Base Pairing",
        "subtitle": "Antiparallel strands, Chargaff's rules & genetic encoding",
        "description": (
            "Inspect the iconic right-handed double helix of deoxyribonucleic acid, highlighting "
            "antiparallel sugar-phosphate backbones and complementary A-T and C-G base pairs."
        ),
        "difficulty": "Beginner",
        "model_url": "/models/dna-helix.glb",
        "marker_index": 5,
        "marker_image_url": "/markers/marker-dna-helix.png",
        "marker_code": "AR-BIO-06",
        "estimated_minutes": 10,
        "accent_color": "#10b981",
        "default_scale": 1.0,
        "camera_position": [0, 0.1, 3.0],
        "learning_objectives": [
            "Identify antiparallel 5'->3' and 3'->5' sugar-phosphate backbones",
            "Recall complementary base pairing: Adenine-Thymine and Cytosine-Guanine",
            "Explain how hydrogen bonds stabilize the helix yet allow unzipping during replication",
        ],
        "hotspots": [
            {
                "id": "backbone",
                "label": "Sugar-Phosphate Backbone",
                "position": [0.46, 0.65, 0.2],
                "short_desc": "Structural outer rails made of alternating deoxyribose sugars and phosphate groups.",
                "key_facts": [
                    "Linked by strong covalent phosphodiester bonds.",
                    "The two strands run antiparallel (5'->3' opposite 3'->5').",
                ],
            },
            {
                "id": "at-pair",
                "label": "Adenine – Thymine (A–T) Pair",
                "position": [0.0, 0.34, 0.18],
                "short_desc": "Complementary purine-pyrimidine base pair linked by two hydrogen bonds.",
                "key_facts": [
                    "Adenine always pairs with Thymine in DNA.",
                    "Two hydrogen bonds make AT-rich regions easier to unwind during replication.",
                ],
            },
            {
                "id": "cg-pair",
                "label": "Cytosine – Guanine (C–G) Pair",
                "position": [0.0, -0.25, 0.18],
                "short_desc": "Complementary base pair stabilized by three hydrogen bonds.",
                "key_facts": [
                    "Cytosine pairs strictly with Guanine.",
                    "Higher GC content increases DNA thermal melting stability.",
                ],
            },
            {
                "id": "phosphate-node",
                "label": "Phosphate Group (PO₄⁻)",
                "position": [-0.46, -0.58, 0.22],
                "short_desc": "Negatively charged group giving DNA its acidic character and hydrophilic exterior.",
                "key_facts": [
                    "Causes DNA to migrate toward the positive anode during gel electrophoresis.",
                    "Interacts with positively charged histone proteins to pack chromatin.",
                ],
            },
        ],
    },
]


async def seed_database(db: Any) -> None:
    # Upsert all 6 lessons idempotently
    for lesson in SEED_LESSONS:
        await db.lessons.update_one(
            {"slug": lesson["slug"]},
            {"$set": lesson},
            upsert=True,
        )

    # Seed demo student account if absent
    existing_demo = await db.users.find_one({"email": "demo@eduar.ai"})
    if not existing_demo:
        now = datetime.now(timezone.utc)
        hashed = bcrypt.hashpw(b"student123", bcrypt.gensalt()).decode("utf-8")
        demo_user_id = "user-demo-student"
        await db.users.insert_one(
            {
                "id": demo_user_id,
                "email": "demo@eduar.ai",
                "name": "Alex Rivera",
                "hashed_password": hashed,
                "grade_level": "Undergraduate STEM",
                "learning_goal": "Master anatomy, astrophysics, and engineering through AR labs",
                "preferred_theme": "dark",
                "streak_days": 5,
                "total_xp": 320,
                "created_at": (now - timedelta(days=7)).isoformat(),
            }
        )

        # Seed realistic progress records so dashboard visualizations shine out of the box
        await db.progress.insert_many(
            [
                {
                    "user_id": demo_user_id,
                    "lesson_slug": "human-heart",
                    "category": "Human Anatomy",
                    "status": "completed",
                    "explored_hotspots": [
                        "left-ventricle",
                        "right-ventricle",
                        "aorta",
                        "pulmonary-artery",
                        "superior-vena-cava",
                    ],
                    "time_spent_seconds": 780,
                    "last_accessed_at": (now - timedelta(hours=18)).isoformat(),
                    "completed_at": (now - timedelta(hours=18)).isoformat(),
                },
                {
                    "user_id": demo_user_id,
                    "lesson_slug": "solar-system",
                    "category": "Solar System",
                    "status": "completed",
                    "explored_hotspots": ["sun", "earth", "jupiter", "saturn"],
                    "time_spent_seconds": 640,
                    "last_accessed_at": (now - timedelta(days=1)).isoformat(),
                    "completed_at": (now - timedelta(days=1)).isoformat(),
                },
                {
                    "user_id": demo_user_id,
                    "lesson_slug": "dna-helix",
                    "category": "Biology",
                    "status": "in_progress",
                    "explored_hotspots": ["backbone", "at-pair"],
                    "time_spent_seconds": 360,
                    "last_accessed_at": (now - timedelta(hours=4)).isoformat(),
                    "completed_at": None,
                },
            ]
        )

        await db.quiz_attempts.insert_many(
            [
                {
                    "id": "seed-attempt-1",
                    "user_id": demo_user_id,
                    "lesson_slug": "solar-system",
                    "category": "Solar System",
                    "topic_title": "Our Solar System & Planetary Orbits",
                    "difficulty": "Beginner",
                    "score": 4,
                    "total_questions": 5,
                    "percentage": 80.0,
                    "completed_at": (now - timedelta(days=2)).isoformat(),
                },
                {
                    "id": "seed-attempt-2",
                    "user_id": demo_user_id,
                    "lesson_slug": "human-heart",
                    "category": "Human Anatomy",
                    "topic_title": "Human Heart & Circulatory Chambers",
                    "difficulty": "Intermediate",
                    "score": 5,
                    "total_questions": 5,
                    "percentage": 100.0,
                    "completed_at": (now - timedelta(hours=16)).isoformat(),
                },
                {
                    "id": "seed-attempt-3",
                    "user_id": demo_user_id,
                    "lesson_slug": "dna-helix",
                    "category": "Biology",
                    "topic_title": "DNA Double Helix & Base Pairing",
                    "difficulty": "Beginner",
                    "score": 3,
                    "total_questions": 4,
                    "percentage": 75.0,
                    "completed_at": (now - timedelta(hours=3)).isoformat(),
                },
            ]
        )

