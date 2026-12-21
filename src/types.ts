export const SECTION_IDS = [
  "profile",
  "work",
  "skills",
  "education",
  "projects",
] as const;

export type SectionId = (typeof SECTION_IDS)[number];

export interface CvSection {
  id: SectionId;
  visible: boolean;
}

export interface Cv {
  name: string;
  bio: string;
  title: string;
  subtitle: string;
  email: string;
  phone: string;
  website: string;
  address1: string;
  address2: string;
  portrait: Picture[];
  profile: string;
  pdfSummary: string;
  socials: SocialLink[];
  work: Job[];
  education: Education[];
  skills: Skill[];
  projects: Project[];
  sections: CvSection[];
}

export interface SocialLink {
  label: string;
  href: string;
  detail: string;
}

export interface Picture {
  src: string;
  width: number;
  height: number;
}

export interface Job {
  title: string;
  company: string;
  location: string;
  type: string;
  dates: DateRange;
  techs: string[];
  website: string;
  description: string;
  shortDescription: string;
}

export interface DateRange {
  from: string;
  to?: string;
}

export interface Education {
  school: string;
  diploma: string;
  location: string;
  date: string;
  description: string;
  shortDescription: string;
}

export interface Skill {
  name: string;
  level: string;
  startYear: number;
  related: string[];
  description: string;
  shortDescription: string;
}

export interface Project {
  name: string;
  description: string;
  shortDescription: string;
  website: string;
  pictures: Picture[];
}

export interface CvVersion {
  id: string;
  slug: string | null;
  isCanonical: boolean;
  label: string;
  data: Cv;
  styleId: string;
  createdAt: string;
  updatedAt: string;
}

export interface CvStyle {
  id: string;
  label: string;
  isDefault: boolean;
  siteCss: string;
  pdfCss: string;
  createdAt: string;
  updatedAt: string;
}

export interface CvStyleRevision {
  id: string;
  styleId: string;
  label: string;
  siteCss: string;
  pdfCss: string;
  note: string;
  createdAt: string;
}

export interface CvRevision {
  id: string;
  versionId: string;
  label: string;
  slug: string | null;
  data: Cv;
  note: string;
  createdAt: string;
}

export type ChangeKind = "modified" | "added" | "removed";

export interface CvChange {
  path: string;
  label: string;
  kind: ChangeKind;
  before?: string;
  after?: string;
}

export const DEFAULT_SECTIONS: CvSection[] = [
  { id: "profile", visible: true },
  { id: "work", visible: true },
  { id: "skills", visible: true },
  { id: "education", visible: true },
  { id: "projects", visible: false },
];
