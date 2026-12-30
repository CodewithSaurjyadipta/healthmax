export interface BlogSection {
  readonly heading: string;
  readonly paragraphs: readonly string[];
  readonly bullets?: readonly string[];
}

export interface BlogPost {
  readonly slug: string;
  readonly title: string;
  readonly excerpt: string;
  readonly category:
    | "Cardiology"
    | "Radiology & Imaging"
    | "Blood & Pathology"
    | "Digestive & Liver"
    | "Pulmonary"
    | "Patient Guides";
  readonly author: "HEALTH MAX Main Centre";
  readonly authorRole: string;
  readonly publishedAt: string; // YYYY-MM-DD
  readonly readTimeMinutes: number;
  readonly image: string;
  readonly imageAlt: string;
  readonly tags: readonly string[];
  readonly featured?: boolean;
  readonly keyTakeaway: string;
  readonly relatedTestQuery?: string;
  readonly ctaMode: "whatsapp" | "doctor";
  readonly ctaLabel?: string;
  readonly sections: readonly BlogSection[];
}

export const BLOG_AUTHOR = "HEALTH MAX Main Centre" as const;

export const BLOG_CATEGORIES = [
  "All",
  "Cardiology",
  "Radiology & Imaging",
  "Blood & Pathology",
  "Digestive & Liver",
  "Pulmonary",
  "Patient Guides",
] as const;

export const BLOG_POSTS: readonly BlogPost[] = [
  {
    slug: "ecg-2d-echo-or-holter-which-heart-test",
    title: "ECG, 2D ECHO, or Holter Monitor: Which Heart Test Do You Actually Need?",
    excerpt:
      "Confused when a doctor writes ECG, 2D ECHO, or 24-hour Holter on your prescription? Here is a plain-language guide to what each cardiac test checks and when it is advised.",
    category: "Cardiology",
    author: BLOG_AUTHOR,
    authorRole: "Math Chowmuhani, Agartala",
    publishedAt: "2026-12-28",
    readTimeMinutes: 5,
    image: "/images/blog/cardiology-heart-tests.jpg",
    imageAlt:
      "Cardiac ECG waveform monitor and diagnostic heart screening equipment",
    tags: ["12-Channel ECG", "2D ECHO", "Holter Monitor", "Heart Health Agartala"],
    featured: true,
    keyTakeaway:
      "An ECG takes a quick snapshot of your heart's electrical rhythm, a 2D ECHO shows heart structure and pumping strength using ultrasound, and a 24/48-hour Holter tracks rhythm continuously as you go about your day.",
    relatedTestQuery: "ECG",
    ctaMode: "whatsapp",
    ctaLabel: "Enquire About Cardiac Tests",
    sections: [
      {
        heading: "1. 12-Channel ECG — The First Step",
        paragraphs: [
          "A 12-Channel ECG (electrocardiogram) is a fast, painless, 5-minute test that records the electrical signals traveling through your heart. Small sticky electrodes are placed on your chest, wrists, and ankles while you lie flat.",
          "Doctors usually advise an ECG as the first check for chest discomfort, palpitations, dizziness, high blood pressure screening, or before a planned surgery.",
        ],
      },
      {
        heading: "2. 2D ECHO — Seeing the Heart in Motion",
        paragraphs: [
          "A 2D Echocardiogram uses gentle ultrasound waves — with zero radiation — to create live moving pictures of your heart valves, chambers, and muscle wall thickness.",
        ],
        bullets: [
          "Checks pumping efficiency (ejection fraction).",
          "Detects valve narrowing, leakage, or fluid around the heart.",
          "Often paired with ECG for shortness of breath, swelling in the legs, or longstanding hypertension.",
        ],
      },
      {
        heading: "3. 24-Hour & 48-Hour Holter Monitoring",
        paragraphs: [
          "Some irregular heartbeats only happen briefly at night, during work, or after exercise — so they can be missed on a 5-minute clinic ECG.",
          "A Holter monitor is a compact wearable recorder you take home for 24 or 48 hours. It logs every single heartbeat continuously so your physician can match symptoms like sudden fluttering or light-headedness with the exact rhythm trace.",
        ],
      },
      {
        heading: "Visit Timing & Preparation",
        paragraphs: [
          "All cardiac tests (12-Channel ECG, 2D ECHO, 24-hour and 48-hour Holter) are performed at HEALTH MAX Main Centre, Math Chowmuhani, opposite SBI Bank, Agartala. No fasting is needed — simply wear a comfortable two-piece outfit and bring your previous prescriptions.",
        ],
      },
    ],
  },
  {
    slug: "preparing-for-ct-scan-ultrasound-xray",
    title: "Preparing for Your CT Scan, Ultrasound, or X-Ray: A Simple Patient Checklist",
    excerpt:
      "Simple steps to follow before your radiology scan — including when to fast, when to drink water, and what documents to carry so your visit runs smoothly.",
    category: "Radiology & Imaging",
    author: BLOG_AUTHOR,
    authorRole: "Math Chowmuhani, Agartala",
    publishedAt: "2026-12-24",
    readTimeMinutes: 4,
    image: "/images/blog/radiology-imaging-prep.jpg",
    imageAlt:
      "Clean modern CT scan radiology room with calm lighting and white diagnostic scanner",
    tags: ["CT Scan", "Ultrasound", "X-Ray", "Radiology Agartala"],
    keyTakeaway:
      "Because radiology scans depend on what is being imaged, checking your exact preparation note ahead of time saves waiting and helps produce sharper, more accurate images.",
    relatedTestQuery: "CT Scan",
    ctaMode: "whatsapp",
    ctaLabel: "Confirm Scan Prep on WhatsApp",
    sections: [
      {
        heading: "Before an Ultrasound (USG)",
        paragraphs: [
          "Different ultrasound scans require slightly different preparation:",
        ],
        bullets: [
          "Whole Abdomen Ultrasound: Usually 6–8 hours of fasting so gas does not obscure the liver, gallbladder, or pancreas.",
          "Pelvic / KUB Ultrasound: Drink 4–5 glasses of plain water about 1 hour before the scan and avoid emptying your bladder until advised.",
          "Neck, Thyroid, or Musculoskeletal Ultrasound: No special fasting required.",
        ],
      },
      {
        heading: "Before a CT Scan",
        paragraphs: [
          "Plain (non-contrast) CT scans are typically quick and require minimal preparation. If your doctor has requested a contrast CT scan, you may be asked to fast for 4–6 hours and share a recent serum creatinine (kidney function) report.",
          "Remove metal jewelry, watches, belts, and hairpins around the area being scanned. Always inform our technician if you are pregnant, have known dye allergies, or take diabetes medication such as metformin.",
        ],
      },
      {
        heading: "Before a Digital X-Ray",
        paragraphs: [
          "Most digital X-rays require no fasting or advance preparation. Wear loose cotton clothing without metal zippers or buttons when possible.",
          "Bring your doctor's referral slip and any earlier X-ray or scan films so the reporting radiologist can compare changes accurately.",
        ],
      },
    ],
  },
  {
    slug: "understanding-cbc-lipid-profile-hba1c-reports",
    title: "Understanding Your CBC, Lipid Profile & HbA1c Report Before Your Doctor Visit",
    excerpt:
      "A clear overview of the three most common blood tests — what the numbers measure, why fasting matters for some panels, and why trends matter more than a single flag.",
    category: "Blood & Pathology",
    author: BLOG_AUTHOR,
    authorRole: "Math Chowmuhani, Agartala",
    publishedAt: "2026-12-20",
    readTimeMinutes: 6,
    image: "/images/blog/blood-test-guide.jpg",
    imageAlt:
      "Diagnostic blood sample tubes neatly arranged beside an automated hematology analyzer in a pathology lab",
    tags: ["CBC", "Lipid Profile", "HbA1c", "Blood Test Agartala"],
    keyTakeaway:
      "Reference ranges are guidelines, not diagnoses. Always review slightly high or low flags alongside your physician, who interprets them with your age, history, and symptoms.",
    relatedTestQuery: "CBC",
    ctaMode: "doctor",
    ctaLabel: "Consult a General Physician",
    sections: [
      {
        heading: "Complete Blood Count (CBC)",
        paragraphs: [
          "A CBC looks at the three major cell types in your bloodstream: red blood cells (oxygen carriers), white blood cells (immune defenders), and platelets (clotting cells).",
        ],
        bullets: [
          "Hemoglobin (Hb): Helps screen for anemia, fatigue, or nutritional deficiencies.",
          "Total WBC & Differential: Often rises during bacterial or viral infections or inflammation.",
          "Platelet Count: Essential during seasonal fevers, dengue evaluation, and routine pre-op checks.",
        ],
      },
      {
        heading: "Lipid Profile",
        paragraphs: [
          "A lipid panel evaluates cholesterol and fat levels linked to long-term cardiovascular risk, including Total Cholesterol, LDL ('bad' cholesterol), HDL ('good' cholesterol), and Triglycerides.",
          "For accurate triglyceride readings, doctors commonly prefer a 10–12 hour overnight fast with only plain water allowed.",
        ],
      },
      {
        heading: "HbA1c (3-Month Blood Sugar Average)",
        paragraphs: [
          "Unlike a single fasting sugar reading that reflects just one morning, HbA1c measures the percentage of hemoglobin coated with glucose over the past 2–3 months.",
          "Best of all, HbA1c does not require fasting and can be drawn at any time of day — making it convenient for both routine diabetes screening and tracking treatment progress.",
        ],
      },
    ],
  },
  {
    slug: "fibroscan-endoscopy-colonoscopy-early-detection",
    title: "Why Doctors Recommend FibroScan, Endoscopy & Colonoscopy for Early Detection",
    excerpt:
      "Persistent acidity, fatty liver, or unexplained stomach discomfort should not be ignored. Learn how these modern diagnostic tools spot issues early and comfortably.",
    category: "Digestive & Liver",
    author: BLOG_AUTHOR,
    authorRole: "Math Chowmuhani, Agartala",
    publishedAt: "2026-12-16",
    readTimeMinutes: 5,
    image: "/images/blog/liver-digestive-care.jpg",
    imageAlt:
      "Doctor explaining a liver and abdominal scan on a tablet to a patient in a bright clinic consultation room",
    tags: ["FibroScan", "Endoscopy", "Colonoscopy", "Liver Health"],
    keyTakeaway:
      "Many liver and digestive conditions are silent in their early stages. Timely, targeted diagnostics help doctors treat fatty liver, ulcers, and inflammation well before complications develop.",
    relatedTestQuery: "FibroScan",
    ctaMode: "whatsapp",
    ctaLabel: "Ask About Procedure Timing",
    sections: [
      {
        heading: "FibroScan: Painless Fatty Liver Assessment",
        paragraphs: [
          "FibroScan is a quick, non-invasive scan (similar to an ultrasound probe resting on your upper right abdomen) that measures both liver stiffness and fat content.",
          "It is widely recommended for people with fatty liver seen on ultrasound, diabetes, elevated LFT enzymes, or obesity — and helps avoid unnecessary biopsies.",
        ],
      },
      {
        heading: "Upper GI Endoscopy",
        paragraphs: [
          "If you experience persistent acidity, difficulty swallowing, nausea, or upper abdominal pain, your physician may suggest an upper GI endoscopy to visually inspect the food pipe, stomach, and upper small intestine.",
        ],
        bullets: [
          "Identifies gastritis, acid reflux damage, ulcers, and H. pylori infection.",
          "Typically requires 6–8 hours of fasting beforehand.",
          "Bring an adult attendant if light sedation is planned.",
        ],
      },
      {
        heading: "Colonoscopy for Lower Digestive Health",
        paragraphs: [
          "A colonoscopy lets doctors clearly examine the lining of the large intestine to investigate prolonged bowel habit changes, unexplained anemia, or bleeding, and to screen for polyps early.",
          "Our team shares clear day-before bowel preparation instructions over WhatsApp when you book your appointment slot.",
        ],
      },
    ],
  },
  {
    slug: "when-to-get-pft-spirometry-lung-test",
    title: "When Should You Get a PFT (Spirometry) Lung Function Test?",
    excerpt:
      "Shortness of breath, chronic cough, or wheezing can have many causes. Discover how a simple breathing test helps diagnose asthma, COPD, and allergic airway conditions.",
    category: "Pulmonary",
    author: BLOG_AUTHOR,
    authorRole: "Math Chowmuhani, Agartala",
    publishedAt: "2026-12-11",
    readTimeMinutes: 4,
    image: "/images/blog/lung-spirometry-test.jpg",
    imageAlt:
      "Physician guiding an adult patient through a digital spirometry lung function test in a spotless clinic",
    tags: ["PFT Test", "Spirometry", "Asthma", "Respiratory Medicine"],
    keyTakeaway:
      "Spirometry (PFT) is a safe, needle-free breathing test that takes around 15 minutes and gives your doctor objective measurements of airflow and lung capacity.",
    relatedTestQuery: "PFT",
    ctaMode: "doctor",
    ctaLabel: "Book Respiratory Consultation",
    sections: [
      {
        heading: "Who Benefits from a PFT / Spirometry Test?",
        paragraphs: [
          "A Pulmonary Function Test measures how much air your lungs can hold and how quickly you can exhale it. Doctors commonly recommend it if you experience:",
        ],
        bullets: [
          "Lingering cough lasting more than 3–4 weeks.",
          "Wheezing, chest tightness, or breathlessness during stairs or brisk walking.",
          "Suspected or diagnosed asthma, COPD, or seasonal allergic airway disease.",
          "Pre-surgery respiratory clearance or long-term exposure to dust or smoke.",
        ],
      },
      {
        heading: "How to Prepare for Best Accuracy",
        paragraphs: [
          "Avoid heavy meals, smoking, and strenuous exercise for at least 2 hours before the test. Wear loose clothing that lets your chest expand comfortably.",
          "If you regularly use inhalers, check with your prescribing doctor or our reception team on WhatsApp whether to pause them briefly before testing.",
        ],
      },
    ],
  },
  {
    slug: "home-sample-collection-agartala-guide",
    title: "How Home Sample Collection Works in Agartala (and Which Tests Need a Centre Visit)",
    excerpt:
      "Save travel time for routine blood tests with trained home phlebotomy across Agartala — plus a clear breakdown of charges and which tests must be done at our Math Chowmuhani centre.",
    category: "Patient Guides",
    author: BLOG_AUTHOR,
    authorRole: "Math Chowmuhani, Agartala",
    publishedAt: "2026-12-06",
    readTimeMinutes: 3,
    image: "/images/healthmax-centre.jpg",
    imageAlt:
      "HEALTH MAX Main Centre reception and diagnostic facility at Math Chowmuhani, Agartala",
    tags: ["Home Collection", "Agartala", "Blood Tests", "Patient Guide"],
    keyTakeaway:
      "Home sample collection is available for blood and pathology tests up to 5 km from our centre (₹100 single visit, ₹150 double visit). Imaging, cardiac, endoscopy, PFT, and uroflowmetry tests require a centre visit.",
    ctaMode: "whatsapp",
    ctaLabel: "Schedule Home Collection",
    sections: [
      {
        heading: "Simple Charges Within 5 km",
        paragraphs: [
          "For patients who prefer not to travel early in the morning — including seniors, fasting patients, and busy families — our trained phlebotomist can visit your home for blood and pathology sample collection.",
        ],
        bullets: [
          "Single visit (up to 5 km): ₹100/-",
          "Double visit (e.g., fasting + post-meal sugar, up to 5 km): ₹150/-",
          "Open daily from 7:30 AM to 10:00 PM.",
        ],
      },
      {
        heading: "Tests Performed Only at the Centre",
        paragraphs: [
          "Equipment-based radiology, cardiac, and specialist diagnostic tests require a visit to HEALTH MAX Main Centre at Math Chowmuhani, Traffic Point, opposite SBI Bank, Dhaleswar, Agartala:",
        ],
        bullets: [
          "Radiology & Imaging: Ultrasound, CT Scan, X-Ray, Endoscopy, Colonoscopy, FibroScan.",
          "Cardiology: 12-Channel ECG, 2D ECHO, 24-Hour & 48-Hour Holter.",
          "Pulmonary & Urology: PFT / Spirometry Test and Uroflowmetry.",
        ],
      },
      {
        heading: "How to Book & Download Reports",
        paragraphs: [
          "Simply send your prescription or test list on WhatsApp (+91 60335 15581) to confirm pricing and your preferred time slot. Once reports are ready, you can download them anytime from our website using your registered mobile number.",
        ],
      },
    ],
  },
];

export function getBlogBySlug(slug: string): BlogPost | undefined {
  return BLOG_POSTS.find((post) => post.slug === slug);
}

export function formatBlogDate(isoDate: string): string {
  const date = new Date(`${isoDate}T00:00:00Z`);
  return date.toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
}
