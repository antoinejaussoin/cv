import portraitImage from "../../images/claire/final_full.png";
import type { Cv } from "../../types";

const lr = "  ";

const myCv: Cv = {
  name: "Anne-Claire Jaussoin",
  bio: "Based in London, UK",
  title: "Advertising Operations & Revenue Leader",
  subtitle:
    "Advertising Operations - Revenue Operations - Account Management - AI & Automation",
  email: "claire@jaussoin.com",
  phone: "+44 7702 523443",
  website: "",
  address1: "",
  address2: "London, UK",

  portrait: [
    {
      src: portraitImage,
      width: 1017,
      height: 1360,
    },
  ],

  profile: `Operations leader with over **17 years** in **digital media and travel**, building and scaling the teams, processes and tools that turn complex, cross-functional work into reliable delivery.${lr}
Experienced across advertising, content and localisation workflows, partner management and revenue operations at **Expedia Group** and **Rome2Rio**, leading teams and vendors across EMEA, APAC and North America.${lr}
A hands-on self-starter who builds functions from scratch, manages complex multi-stakeholder projects, and uses **AI and automation** to do more without adding headcount.`,

  pdfSummary:
    "Operations leader with 17+ years in digital media and travel, scaling advertising, localisation and revenue operations across Expedia Group and Rome2Rio.",

  socials: [
    {
      label: "LinkedIn",
      href: "https://www.linkedin.com/in/anne-claire-allain-jaussoin",
      detail: "anne-claire-allain-jaussoin",
    },
  ],

  work: [
    {
      title: "Head of Ads Operations & Account Management",
      company: "Rome2Rio",
      location: "London",
      type: "Full-Time",
      dates: {
        from: "2025-01-01",
      },
      techs: [
        "Advertising Operations",
        "Revenue Operations",
        "Google Ad Manager",
        "Agentic AI",
        "BigQuery",
      ],
      website: "https://www.rome2rio.com",
      description: `Senior, hands-on leader of ads operations, account management and revenue operations at Rome2Rio. A self-starter who built the function from the ground up, owning the full campaign lifecycle from qualified lead to invoicing, and steering complex, multi-stakeholder projects with Sales, Product, Design, Engineering and Data across APAC, EMEA and the Americas.

**Notable achievements:**${lr}
- Built ad operations from scratch for direct campaigns: hired the team, defined the RACI and processes, organised workflows and negotiated provider contracts
- Launched the first microsites and takeovers, directing Design and Engineering, and helped develop a CMS so campaign managers build them without engineers
- Supported double-digit business growth with only one additional Campaign Manager by implementing agentic AI on Google Ad Manager: reclaimed ~**24%** of team capacity (9 hrs per person per week, ~**€64K** net a year); campaign set-up in under 2 minutes

**Responsibilities:**${lr}
- Hands-on delivery of complex campaigns for national tourism boards across EMEA, APAC and the Americas, from creative briefs to GAM set-up, QA, launch, optimisation and billing, plus influencers, takeovers, social pushes and CRM
- Own strategic relationships with tourism boards and travel brands, shaping campaign strategies that drive renewals and upsell
- Oversee commercial and revenue operations: IOs, contracts, invoicing, and weekly revenue reporting and forecasting, automated in BigQuery`,
      shortDescription:
        "Built Rome2Rio ads, account management and revenue operations from scratch, using agentic AI on Google Ad Manager to support double-digit growth without adding headcount.",
    },
    {
      title: "Director, Advertising Operations",
      company: "Expedia Group, Media Solutions",
      location: "London",
      type: "Full-Time",
      dates: {
        from: "2024-01-01",
        to: "2025-01-01",
      },
      techs: [
        "Account Management",
        "Advertising Operations",
        "Sales Partnership",
        "Operational Strategy",
        "OKRs",
      ],
      website: "https://www.expediagroup.com",
      description: `Led global Account Management (2 Managers, 20 Account Managers and vendor teams), delivering onsite and offsite campaigns at scale. Partnered with the Sr. Director Business Development to help sales meet and beat targets, and with the Sr. Director Operations to set global AM strategy, driving continuous improvement, scale and efficiency. Owned staffing, budget, strategy and results.

**Notable achievements:**${lr}
- EMEA onsite target supported in 2024: **$41.8M**
- Global offsite target supported in 2024: **$35M**
- Risk management: Q4, **91%** of campaigns delivered in full (target 80%)
- On-time launch: Q4, **97%** (target 95%)

**Responsibilities:**${lr}
- Led AM teams across EMEA, APAC and North America for offsite and across EMEA for onsite advertising, delivering on time and to a high standard
- Set launch, performance and revenue-at-risk targets, and coached Managers to reach them
- Partnered with sales leaders on global revenue initiatives
- Hired top talent, set OKRs and managed performance through coaching`,
      shortDescription:
        "Led global Account Management — 2 Managers, 20 Account Managers and vendor teams — supporting $41.8M EMEA onsite and $35M global offsite targets in 2024.",
    },
    {
      title: "Senior Manager, Account Management EMEA",
      company: "Expedia Group, Media Solutions",
      location: "London",
      type: "Full-Time",
      dates: {
        from: "2019-01-01",
        to: "2024-01-01",
      },
      techs: [
        "Account Management",
        "Advertising Operations",
        "Sales Partnership",
        "Localisation",
        "Jira",
      ],
      website: "https://www.expediagroup.com",
      description: `Led a team of individual contributors and Managers in EMEA, partnering with Business Development to help sales beat targets.

**Notable achievements:**${lr}
- EMEA onsite target supported in 2023: **$35M**
- Built a global Jira translation workflow across vendors and localisation teams, adopted by all AMs worldwide and still used for non-AI translation

**Responsibilities:**${lr}
- Ensured on-time execution of onsite campaigns across EMEA
- Met team targets for launch, performance and revenue at risk
- Collaborated with sales on initiatives to support revenue generation`,
      shortDescription:
        "Led EMEA Account Management, supporting a $35M onsite target in 2023 and building a global Jira translation workflow still used worldwide.",
    },
    {
      title: "Manager, Account Management EMEA",
      company: "Expedia Group, Media Solutions",
      location: "London",
      type: "Full-Time",
      dates: {
        from: "2015-01-01",
        to: "2019-01-01",
      },
      techs: [
        "Account Management",
        "Advertising Operations",
        "Client Service",
        "Team Leadership",
      ],
      website: "https://www.expediagroup.com",
      description: `Led a team of individual contributors and Managers in EMEA, partnering with Business Development to help sales beat targets.${lr}
- Ensured on-time execution of onsite campaigns across EMEA
- Met team targets for launch, performance and revenue at risk
- Collaborated with sales on initiatives to support revenue generation`,
      shortDescription:
        "Managed EMEA Account Management teams, delivering onsite campaigns on time and supporting sales revenue targets.",
    },
    {
      title: "Senior Account Manager, Account Management EMEA",
      company: "Expedia Group, Media Solutions",
      location: "London",
      type: "Full-Time",
      dates: {
        from: "2012-01-01",
        to: "2015-01-01",
      },
      techs: [
        "Account Management",
        "Display Advertising",
        "Client Service",
        "Campaign Lifecycle",
      ],
      website: "https://www.expediagroup.com",
      description: `Supported BDMs on strategic accounts across the display campaign lifecycle, led global AM projects, and supported managers with training, escalations and reporting.`,
      shortDescription:
        "Supported strategic EMEA accounts through the display campaign lifecycle and led global Account Management projects.",
    },
    {
      title: "Account Manager, Account Management FR & ES",
      company: "Expedia Group, Media Solutions",
      location: "London",
      type: "Full-Time",
      dates: {
        from: "2010-01-01",
        to: "2012-01-01",
      },
      techs: [
        "Account Management",
        "Display Advertising",
        "Client Service",
        "France",
        "Spain",
      ],
      website: "https://www.expediagroup.com",
      description: `Supported BDMs on strategic accounts in France and Spain across the display campaign lifecycle, and supported managers with training, escalations and reporting.`,
      shortDescription:
        "Supported strategic France and Spain accounts across the display campaign lifecycle.",
    },
    {
      title: "Advertising Operations Specialist - Trafficker",
      company: "Yahoo!",
      location: "London",
      type: "Full-Time",
      dates: {
        from: "2008-01-01",
        to: "2010-01-01",
      },
      techs: [
        "DFA",
        "DFP",
        "Rich Media",
        "DoubleClick",
        "QA",
      ],
      website: "https://www.yahoo.com",
      description: `Trafficked display campaigns end to end in DFA and DFP: built orders and line items, implemented creatives, third-party and rich media tags, ran QA, and monitored pacing and delivery, troubleshooting with sales, account management and technical teams to ensure accurate, on-time delivery.`,
      shortDescription:
        "Trafficked display campaigns end to end in DFA and DFP, from line items and rich media tags through QA, pacing and delivery.",
    },
  ],

  education: [
    {
      school: "Groupe NEOMA – ESC Rouen",
      diploma: "Global BBA - Bachelor of Business Studies",
      location: "Rouen (France)",
      date: "2010-06-01",
      description: `Four-year course focusing on economics, geopolitics, business development, and project management.${lr}
Ranked 3rd in France.`,
      shortDescription:
        "Four-year Global BBA focused on economics, geopolitics, business development, and project management. Ranked 3rd in France.",
    },
    {
      school: "Classes Préparatoires aux Grandes Écoles",
      diploma: "L3 in History",
      location: "France",
      date: "2006-06-01",
      description:
        "Preparatory classes for the Grandes Écoles, completing an L3 in History.",
      shortDescription:
        "CPGE pathway culminating in an L3 in History.",
    },
  ],

  skills: [
    {
      name: "Sales Partnership & Influence",
      level: "Expert",
      startYear: 2010,
      related: [
        "Business Development",
        "Renewals",
        "Upsell",
        "Tourism Boards",
      ],
      description: `Partner with sales and Business Development leaders to help teams meet and beat revenue targets globally, across EMEA, APAC and North America.${lr}
Own strategic relationships with tourism boards and travel brands, shaping campaign strategies that drive renewals and upsell.`,
      shortDescription:
        "Partner with sales leaders and tourism brands to enable revenue, renewals and upsell.",
    },
    {
      name: "Strategic Project Management",
      level: "Expert",
      startYear: 2012,
      related: [
        "Multi-stakeholder",
        "RACI",
        "CMS",
        "Global Initiatives",
      ],
      description: `Manage complex multi-stakeholder projects with Sales, Product, Design, Engineering and Data.${lr}
Built functions and workflows from scratch, including the RACI, processes and a CMS so campaign managers can launch without engineers.`,
      shortDescription:
        "Run complex cross-functional projects and stand up the processes, RACI and tools that make them repeatable.",
    },
    {
      name: "Operational Strategy & Execution",
      level: "Expert",
      startYear: 2015,
      related: [
        "Campaign Launch",
        "Campaign Performance",
        "Revenue at Risk",
        "On-time Delivery",
      ],
      description: `Define targets for campaign launch, campaign performance, and revenue at risk, and coach managers to reach them.${lr}
Track record includes Q4 performance of **91%** campaigns delivering in full against an 80% target, and **97%** on-time launch against a 95% target.`,
      shortDescription:
        "Set and deliver operational targets for campaign launch, performance and revenue risk.",
    },
    {
      name: "Vendor Management",
      level: "Advanced",
      startYear: 2015,
      related: ["Nearshore", "Offshore", "Localisation", "Contracts"],
      description: `Manage nearshore and offshore vendor relationships, including provider contracts and localisation workflows that support scalable advertising operations.`,
      shortDescription:
        "Manage nearshore and offshore vendors, contracts and localisation partners.",
    },
    {
      name: "Remote Team Management",
      level: "Expert",
      startYear: 2015,
      related: [
        "Coaching",
        "Performance Management",
        "Hiring",
        "OKRs",
      ],
      description: `Lead distributed Account Management teams and managers across EMEA, APAC and North America, including hiring, coaching, OKR setting and performance management.`,
      shortDescription:
        "Lead and coach distributed teams across EMEA, APAC and North America.",
    },
    {
      name: "Change Leadership",
      level: "Advanced",
      startYear: 2015,
      related: [
        "Global AM Strategy",
        "Onsite Activations",
        "Offsite Activations",
      ],
      description: `Lead teams through complexity while building functions from scratch and evolving global Account Management strategy for onsite and offsite activations.`,
      shortDescription:
        "Lead operational change, from global Account Management strategy to new functions built from scratch.",
    },
    {
      name: "AI Implementation",
      level: "Expert",
      startYear: 2025,
      related: ["Agentic AI", "Google Ad Manager", "Automation", "CMS"],
      description: `Implement agentic AI on Google Ad Manager so the team does more without adding headcount.${lr}
Reclaimed ~**24%** of team capacity (9 hrs per person per week, ~**€64K** net a year) and cut campaign set-up to under 2 minutes, while helping develop a CMS campaign managers use without engineers.`,
      shortDescription:
        "Put agentic AI on Google Ad Manager to reclaim team capacity and cut campaign set-up to under 2 minutes.",
    },
    {
      name: "Revenue Operations",
      level: "Expert",
      startYear: 2019,
      related: ["Invoicing", "Forecasting", "BigQuery", "Contracts"],
      description: `Own commercial and revenue operations from qualified lead to invoicing: IOs, contracts, and weekly revenue reporting and forecasting, automated in BigQuery.${lr}
Supported EMEA and global advertising targets, including **$41.8M** onsite and **$35M** offsite in 2024.`,
      shortDescription:
        "Own IOs, contracts, invoicing and revenue forecasting, with reporting automated in BigQuery.",
    },
  ],

  projects: [],
};

export default myCv;
