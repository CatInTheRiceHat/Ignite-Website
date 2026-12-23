import { developmentCourses } from './program.js';
import { DEFAULT_STAFF_IMAGE, interns } from './interns.js';

export { DEFAULT_STAFF_IMAGE, interns } from './interns.js';
export type { Intern } from './interns.js';

export interface Mentor {
  initial: string;
  name: string;
  role: string;
  school?: string;
  courses?: string[];
  image?: string;
  country?: string;
  educationLevel?: "University" | "High School";
  graduatingClass?: string;
}

export const mentors: Mentor[] = [
  {
    initial: "A",
    name: "Austin Zhao",
    courses: ["Marketing & Digital Design", "Productivity, Goal Setting & Decision Making"],
    role: "Cofounder, Chief Executive Officer",
    school: "Saratoga High School",
    image: "/staff/austin_zhao.webp",
    country: "United States",
    educationLevel: "High School",
    graduatingClass: "Class of 2028",
  },
  {
    initial: "E",
    name: "Elaine Che",
    courses: ["Project / Nonprofit Building"],
    role: "Cofounder, Chief Product and Technology Officer",
    school: "Saratoga High School",
    image: "/staff/elaine_che.webp",
    country: "United States",
    educationLevel: "High School",
    graduatingClass: "Class of 2028",
  },
  {
    initial: "M",
    name: "Michael Zhao",
    courses: ["Science Research"],
    role: "Cofounder, Chief Operations Officer",
    school: "Saratoga High School",
    image: "/staff/michael_zhao.webp",
    country: "United States",
    educationLevel: "High School",
    graduatingClass: "Class of 2028",
  },
  {
    initial: "M",
    name: "Miras Nguyen",
    role: "Director of Recruitment",
    school: "BASIS Oro Valley",
    image: "/staff/miras_nguyen.webp",
    educationLevel: "High School",
    graduatingClass: "Class of 2029",
  },
  {
    initial: "A",
    name: "Alice Xi",
    role: "Coordinator of Recruitment",
    school: "East Stroudsburg South Senior High School",
    image: DEFAULT_STAFF_IMAGE,
    educationLevel: "High School",
    graduatingClass: "Class of 2028",
  },
  {
    initial: "A",
    name: "Allen Yang",
    role: "Coordinator of Recruitment",
    school: "Mission San Jose High School",
    image: DEFAULT_STAFF_IMAGE,
    educationLevel: "High School",
    graduatingClass: "Class of 2028",
  },
  {
    initial: "D",
    name: "Delsin DiZoglio",
    role: "Coordinator of Recruitment",
    school: "Saratoga High School",
    image: "/staff/delsin_dizoglio.webp",
    educationLevel: "High School",
    graduatingClass: "Class of 2028",
  },
  {
    initial: "A",
    name: "Apollo King",
    role: "Coordinator of Recruitment",
    school: "Saratoga High School",
    image: DEFAULT_STAFF_IMAGE,
    educationLevel: "High School",
    graduatingClass: "Class of 2028",
  },
  {
    initial: "N",
    name: "Nikhil Tadepalli",
    role: "Course Developer",
    courses: ["Leadership, Teamwork & Conflict Resolution"],
    school: "Panther Creek High School",
    graduatingClass: "Class of 2029",
    image: "/staff/nikhil_tadepalli.webp",
  },
  {
    initial: "A",
    name: "Akshay Kolluru",
    role: "Course Developer",
    courses: ["Career Exploration & Pathway Planning"],
    school: "Heritage High School",
    graduatingClass: "Class of 2028",
    image: DEFAULT_STAFF_IMAGE,
  },
  {
    initial: "I",
    name: "Ivan Satsuta",
    courses: ["Professional Communication"],
    role: "Former Staff",
    school: "Saratoga High School",
    image: "/staff/Satsuta_Ivan.webp",
    country: "United States",
    educationLevel: "High School",
    graduatingClass: "Class of 2027",
  },
  {
    initial: "J",
    name: "Julie Ye",
    courses: ["AI Literacy"],
    role: "Former Staff",
    school: "Saratoga High School",
    image: "/staff/Ye_Julie.webp",
    country: "United States",
    educationLevel: "High School",
    graduatingClass: "Class of 2029",
  },
  {
    initial: "V",
    name: "Vivaan Gupta",
    courses: ["Entrepreneurship: From Idea to Launch"],
    role: "Course Developer",
    school: "Saratoga High School",
    image: "/staff/vivaan_gupta.webp",
    country: "United States",
    educationLevel: "High School",
    graduatingClass: "Class of 2028",
  },
  {
    initial: "E",
    name: "Edwin Wu",
    role: "Former Staff",
    school: "Saratoga High School",
    image: "/staff/Wu_Edwin.webp",
    country: "United States",
    educationLevel: "High School",
    graduatingClass: "Class of 2028",
  },
  {
    initial: "Ac",
    name: "Achyut Karthikeyan",
    role: "Course Developer",
    school: "Saratoga High School",
    image: "/staff/achyut_karthikeyan.webp",
    country: "United States",
    educationLevel: "High School",
    graduatingClass: "Class of 2028",
  },
  {
    initial: "E",
    name: "Emma Zhou",
    role: "Course Developer",
    courses: ["Productivity, Goal Setting & Decision Making", "Resilience & Stress Management"],
    school: "The Harker School",
    image: "/staff/Zhou_Emma.webp",
    country: "United States",
    educationLevel: "High School",
    graduatingClass: "Class of 2028",
  },
  {
    initial: "D",
    name: "David He",
    courses: ["AI Literacy", "Marketing & Digital Design", "Professional Communication"],
    role: "Former Staff",
    school: "The Harker School",
    image: "/staff/He_David.webp",
    country: "United States",
    educationLevel: "High School",
    graduatingClass: "Class of 2029",
  },
];

// Keep the historical roster fixed as new course developers join the team.
const summer2026MentorNames = new Set([
  "Elaine Che",
  "Austin Zhao",
  "Michael Zhao",
  "Ivan Satsuta",
  "Julie Ye",
  "Vivaan Gupta",
  "Edwin Wu",
  "Achyut Karthikeyan",
  "Emma Zhou",
  "David He",
]);

export const summer2026Mentors = mentors.filter((member) => summer2026MentorNames.has(member.name));



// Current course assignments come from the development catalog. Keep the original
// mentor course labels above for the historical Summer 2026 records page.
export const teamMembers: Mentor[] = [...mentors, ...interns].map((member) =>
  member.role === "Former Staff"
    ? member
    : {
        ...member,
        courses: developmentCourses.flatMap((course) =>
          (course.instructors ?? [])
            .filter((instructor) => instructor.name === member.name)
            .map((instructor) => `${course.title}${instructor.grades ? ` (Grades ${instructor.grades})` : ''}`),
        ),
      },
);

// Joined the recruitment team without going through the intern application, so they are not counted as interns.
const notInterns = new Set(["Miras Nguyen", "Allen Yang", "Delsin DiZoglio", "Apollo King"]);

/** The interns on the application list Austin confirmed on December 23, 2026. The cofounders are not interns. */
export const internCount = teamMembers.filter((member) => member.role !== "Former Staff" && !member.role.startsWith("Cofounder") && !notInterns.has(member.name)).length;
