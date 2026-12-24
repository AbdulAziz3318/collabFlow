"""Editable domain and technology relationship hints for resume analysis."""

DOMAIN_TAXONOMY = {
    "Frontend Development": ["frontend", "front end", "react", "angular", "vue", "javascript", "typescript", "css", "html"],
    "Backend Development": ["backend", "back end", "api", "server", "node.js", "express", "django", "spring boot"],
    "Full Stack Development": ["full stack", "frontend", "backend", "web application"],
    "AI and Machine Learning": ["machine learning", "deep learning", "tensorflow", "pytorch", "llm", "nlp", "computer vision"],
    "Data Science": ["data science", "data scientist", "statistical modeling", "scikit-learn", "pandas", "numpy"],
    "Data Analytics and Business Intelligence": ["data analytics", "business intelligence", "power bi", "tableau", "data visualization", "analytics"],
    "Cloud Engineering": ["cloud engineer", "aws", "azure", "google cloud", "cloud architecture"],
    "DevOps": ["devops", "ci/cd", "jenkins", "docker", "kubernetes", "terraform", "github actions"],
    "Cybersecurity": ["cybersecurity", "penetration testing", "siem", "vulnerability assessment", "security operations"],
    "Mobile Application Development": ["mobile development", "flutter", "react native", "android", "ios", "swift", "kotlin"],
    "Microsoft Power Platform": ["power apps", "power automate", "power bi", "dataverse", "power pages"],
    "Microsoft Dynamics 365": ["dynamics 365", "dynamics", "power apps component framework", "pcf"],
    "Enterprise Application Development": ["enterprise application", "enterprise integration", "business application", "sap", "salesforce", "servicenow"],
    "CRM Development": ["crm", "customer relationship management", "dynamics 365 sales", "salesforce", "customer service"],
    "ERP Development": ["erp", "enterprise resource planning", "sap", "abap", "oracle erp", "dynamics 365 finance"],
    "Salesforce Development": ["salesforce", "apex", "lightning", "visualforce", "salesforce flow"],
    "SAP Development": ["sap", "abap", "fiori", "s/4hana", "sap hana"],
    "ServiceNow Development": ["servicenow", "service now", "servicenow development", "servicenow flow designer"],
    "RPA and Business Process Automation": ["rpa", "uipath", "automation anywhere", "blue prism", "business process automation", "power automate"],
    "Low-Code/No-Code Development": ["low-code", "low code", "no-code", "no code", "power apps", "mendix", "outsystems", "appian"],
    "UI/UX Design": ["ui/ux", "user experience", "user interface design", "figma", "wireframing", "prototyping"],
    "Embedded Systems and IoT": ["embedded systems", "iot", "internet of things", "firmware", "microcontroller", "arduino", "raspberry pi"],
    "Blockchain Development": ["blockchain", "solidity", "smart contract", "web3", "ethereum"],
    "Software Testing and QA": ["software testing", "quality assurance", "test automation", "selenium", "cypress", "playwright", "qa"],
    "Database Administration": ["database administration", "dba", "database administrator", "database performance", "database backup"],
}

SKILL_CATEGORIES = {
    "frontend": ["HTML", "CSS", "JavaScript", "TypeScript", "React", "Angular", "Vue.js", "Bootstrap", "Tailwind CSS", "Next.js", "PCF"],
    "backend": ["Python", "Java", "Node.js", "Express.js", "Django", "Flask", "Spring Boot", "PHP", "REST API", "GraphQL"],
    "database": ["SQL", "MySQL", "PostgreSQL", "MongoDB", "Redis", "Dataverse", "Oracle Database", "SQL Server", "SAP HANA"],
    "ai_ml": ["Python", "Machine Learning", "Deep Learning", "TensorFlow", "PyTorch", "Scikit-learn", "NLP", "Computer Vision", "OpenCV", "Keras", "Generative AI", "Large Language Models"],
    "data_science": ["Python", "Pandas", "NumPy", "Matplotlib", "Seaborn", "Statistics", "Data Analysis"],
    "business_intelligence": ["Power BI", "Tableau", "Excel", "Data Visualization"],
    "cloud_devops": ["AWS", "Azure", "Microsoft Azure", "Google Cloud", "Docker", "Kubernetes", "Jenkins", "GitHub Actions", "CI/CD", "Terraform", "Ansible", "Linux"],
    "microsoft_power_platform": ["Power Apps", "Power Automate", "Power BI", "Dataverse", "Power Pages", "PCF", "Power Platform"],
    "crm_erp": ["Dynamics 365", "Salesforce", "SAP", "ServiceNow", "Oracle ERP", "Mendix", "OutSystems", "Appian", "Apex", "Lightning", "ABAP", "Fiori"],
    "automation": ["Power Automate", "UiPath", "Automation Anywhere", "Blue Prism", "RPA"],
    "cybersecurity": ["Network Security", "Cryptography", "Ethical Hacking", "Penetration Testing", "Vulnerability Assessment", "SIEM", "Security Operations"],
    "mobile": ["Flutter", "Dart", "Kotlin", "Swift", "React Native", "Android Studio", "Firebase"],
    "ui_ux": ["Figma", "UI/UX", "Wireframing", "Prototyping", "Responsive Design"],
    "testing": ["Software Testing", "Quality Assurance", "Selenium", "Cypress", "Playwright", "Jest", "JUnit"],
    "embedded_iot": ["Embedded Systems", "IoT", "Firmware", "Arduino", "Raspberry Pi"],
    "blockchain": ["Blockchain", "Solidity", "Smart Contracts", "Web3", "Ethereum"],
    "other": ["Git", "GitHub"],
}

SKILL_ALIASES = {
    "js": "JavaScript",
    "reactjs": "React",
    "react.js": "React",
    "python3": "Python",
    "node": "Node.js",
    "nodejs": "Node.js",
    "express": "Express.js",
    "expressjs": "Express.js",
    "vuejs": "Vue.js",
    "ml": "Machine Learning",
    "dl": "Deep Learning",
    "natural language processing": "NLP",
    "sklearn": "Scikit-learn",
    "scikit learn": "Scikit-learn",
    "powerbi": "Power BI",
    "powerapps": "Power Apps",
    "power automate": "Power Automate",
    "d365": "Dynamics 365",
    "microsoft dynamics": "Dynamics 365",
    "power apps component framework": "PCF",
    "salesforce lightning": "Lightning",
    "abap": "ABAP",
    "servicenow": "ServiceNow",
    "service now": "ServiceNow",
    "oracle e-business suite": "Oracle ERP",
    "out systems": "OutSystems",
    "github actions": "GitHub Actions",
    "ci cd": "CI/CD",
    "rpa": "RPA",
    "iot": "IoT",
}

DOMAIN_SKILL_MAP = {
    "Frontend Development": ["HTML", "CSS", "JavaScript", "TypeScript", "React", "Angular", "Vue.js", "Next.js", "Tailwind CSS"],
    "Backend Development": ["Python", "Java", "Node.js", "Express.js", "Django", "Flask", "Spring Boot", "REST API", "GraphQL"],
    "Full Stack Development": ["HTML", "CSS", "JavaScript", "React", "Angular", "Node.js", "Express.js", "Django", "MongoDB", "MySQL"],
    "AI and Machine Learning": ["Python", "Machine Learning", "Deep Learning", "TensorFlow", "PyTorch", "Scikit-learn", "NLP", "Computer Vision", "OpenCV", "Generative AI"],
    "Data Science": ["Python", "Pandas", "NumPy", "Scikit-learn", "Statistics", "Data Analysis", "Matplotlib", "Seaborn"],
    "Data Analytics and Business Intelligence": ["SQL", "Power BI", "Tableau", "Excel", "Data Visualization", "Data Analysis"],
    "Cloud Engineering": ["AWS", "Azure", "Microsoft Azure", "Google Cloud", "Docker", "Kubernetes", "Terraform"],
    "DevOps": ["Docker", "Kubernetes", "Jenkins", "GitHub Actions", "CI/CD", "Terraform", "Ansible", "Linux"],
    "Cybersecurity": ["Network Security", "Cryptography", "Ethical Hacking", "Penetration Testing", "Vulnerability Assessment", "SIEM", "Security Operations"],
    "Mobile Application Development": ["Flutter", "Dart", "Kotlin", "Swift", "React Native", "Android Studio", "Firebase"],
    "Microsoft Power Platform": ["Power Apps", "Power Automate", "Power BI", "Dataverse", "Power Pages", "PCF"],
    "Microsoft Dynamics 365": ["Dynamics 365", "Dataverse", "PCF"],
    "Enterprise Application Development": ["Power Apps", "Dynamics 365", "Salesforce", "SAP", "ServiceNow", "Oracle ERP", "Mendix", "OutSystems"],
    "CRM Development": ["Dynamics 365", "Salesforce", "ServiceNow", "Apex", "Lightning"],
    "ERP Development": ["SAP", "ABAP", "Fiori", "Oracle ERP", "Dynamics 365"],
    "Salesforce Development": ["Salesforce", "Apex", "Lightning"],
    "SAP Development": ["SAP", "ABAP", "Fiori", "SAP HANA"],
    "ServiceNow Development": ["ServiceNow"],
    "RPA and Business Process Automation": ["UiPath", "Automation Anywhere", "Blue Prism", "RPA", "Power Automate"],
    "Low-Code/No-Code Development": ["Power Apps", "Mendix", "OutSystems", "Appian"],
    "UI/UX Design": ["Figma", "UI/UX", "Wireframing", "Prototyping", "Responsive Design"],
    "Embedded Systems and IoT": ["Embedded Systems", "IoT", "Firmware", "Arduino", "Raspberry Pi"],
    "Blockchain Development": ["Blockchain", "Solidity", "Smart Contracts", "Web3", "Ethereum"],
    "Software Testing and QA": ["Software Testing", "Quality Assurance", "Selenium", "Cypress", "Playwright", "Jest", "JUnit"],
    "Database Administration": ["SQL", "MySQL", "PostgreSQL", "MongoDB", "Oracle Database", "SQL Server", "SAP HANA"],
}

TECHNOLOGY_ECOSYSTEMS = {
    "Microsoft Business Applications": ["power apps", "power automate", "dataverse", "dynamics 365", "power bi", "pcf"],
    "Salesforce": ["salesforce", "apex", "lightning", "visualforce"],
    "SAP": ["sap", "abap", "fiori", "s/4hana"],
    "ServiceNow": ["servicenow", "service now"],
    "UiPath RPA": ["uipath", "robotic process automation"],
    "MERN": ["react", "node.js", "express", "mongodb"],
    "MEAN": ["angular", "node.js", "express", "mongodb"],
    "Python ML": ["python", "tensorflow", "pytorch", "scikit-learn"],
}

TECHNOLOGY_CATEGORIES = {
    "low_code": ["power apps", "mendix", "outsystems", "appian"],
    "automation": ["power automate", "uipath", "automation anywhere", "blue prism"],
    "business_intelligence": ["power bi", "tableau"],
    "crm": ["dynamics 365", "salesforce", "servicenow"],
    "erp": ["sap", "abap", "oracle erp"],
    "frontend": ["react", "angular", "vue", "javascript", "typescript", "pcf"],
    "backend": ["node.js", "express", "django", "spring boot"],
    "cloud": ["aws", "azure", "google cloud"],
    "ai_ml": ["tensorflow", "pytorch", "scikit-learn", "machine learning"],
    "database": ["dataverse", "mongodb", "postgresql", "mysql", "sql"],
    "design": ["figma", "ui/ux", "wireframing", "prototyping"],
    "testing": ["selenium", "cypress", "playwright", "test automation"],
}

LLM_DOMAIN_ALIASES = {
    "ai/ml": "AI and Machine Learning",
    "data analytics": "Data Analytics and Business Intelligence",
    "business intelligence": "Data Analytics and Business Intelligence",
    "microsoft power platform & dynamics 365 development": "Microsoft Power Platform",
    "microsoft power platform and business application development": "Microsoft Power Platform",
    "business application development": "Enterprise Application Development",
    "rpa": "RPA and Business Process Automation",
    "low code": "Low-Code/No-Code Development",
    "low-code": "Low-Code/No-Code Development",
    "qa": "Software Testing and QA",
    "database administration": "Database Administration",
    "cloud/devops": "DevOps",
}


def canonical_domain(name: str) -> str:
    normalized = name.strip().casefold()
    if normalized in LLM_DOMAIN_ALIASES:
        return LLM_DOMAIN_ALIASES[normalized]
    for domain in DOMAIN_TAXONOMY:
        if domain.casefold() == normalized:
            return domain
    return name.strip()


def detect_ecosystem(skills: list[str], resume_text: str) -> str:
    haystack = " ".join(skills + [resume_text]).casefold()
    matches = [
        (sum(1 for term in terms if term in haystack), ecosystem)
        for ecosystem, terms in TECHNOLOGY_ECOSYSTEMS.items()
    ]
    score, ecosystem = max(matches, default=(0, ""))
    return ecosystem if score >= 2 else ""
