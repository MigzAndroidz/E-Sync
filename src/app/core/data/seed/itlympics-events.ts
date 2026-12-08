import { EsyncEvent } from '../../models';

export type EventSeed = Omit<EsyncEvent, 'registeredCount'>;

/** The 15 official ITlympics events (used by the emulator seed script and the in-memory demo). */
export const OFFICIAL_ITLYMPICS_EVENTS: EventSeed[] = [
  {
    id: 'evt_pc_assembly',
    title: 'PC Assembly and Disassembly',
    category: 'Hardware',
    date: '2026-12-12',
    time: '08:30 AM - 11:30 AM',
    venue: 'Hardware Lab 101',
    capacity: 30,
    description:
      'Timed precision hardware build, cable management, and POST troubleshooting challenge.'
  },
  {
    id: 'evt_database',
    title: 'Database Programming',
    category: 'Programming',
    date: '2026-12-12',
    time: '09:00 AM - 12:00 PM',
    venue: 'PLV Computer Lab 202',
    capacity: 40,
    description:
      'Relational schema normalization, complex SQL querying, and stored-procedure optimization.'
  },
  {
    id: 'evt_web_design',
    title: 'Web Design',
    category: 'Web & UI',
    date: '2026-12-12',
    time: '10:00 AM - 01:00 PM',
    venue: 'Innovation Lab 301',
    capacity: 40,
    description:
      'Responsive front-end design and accessibility implementation from a surprise event brief.'
  },
  {
    id: 'evt_pc_networking',
    title: 'PC Networking',
    category: 'Networking',
    date: '2026-12-12',
    time: '01:00 PM - 04:00 PM',
    venue: 'Networking Lab 402',
    capacity: 30,
    description:
      'Structured cabling, subnetting, router/switch VLAN configuration, and connectivity diagnostics.'
  },
  {
    id: 'evt_java',
    title: 'Java Programming',
    category: 'Programming',
    date: '2026-12-12',
    time: '01:30 PM - 04:30 PM',
    venue: 'PLV Computer Lab 204',
    capacity: 45,
    description:
      'Object-oriented algorithmic problem solving and data structure challenges in Java.'
  },
  {
    id: 'evt_csharp',
    title: 'C# Programming',
    category: 'Programming',
    date: '2026-12-12',
    time: '02:00 PM - 05:00 PM',
    venue: 'PLV Computer Lab 205',
    capacity: 40,
    description:
      '.NET application logic, LINQ data processing, and clean software engineering challenges in C#.'
  },
  {
    id: 'evt_python',
    title: 'Python Programming',
    category: 'Programming',
    date: '2026-12-13',
    time: '08:30 AM - 11:30 AM',
    venue: 'Innovation Lab 302',
    capacity: 50,
    description:
      'Fast-paced computational challenges, automation scripting, and algorithmic problem solving in Python.'
  },
  {
    id: 'evt_quiz_bee',
    title: 'IT Quiz Bee',
    category: 'Academic',
    date: '2026-12-13',
    time: '09:00 AM - 12:00 PM',
    venue: 'VITS Auditorium',
    capacity: 60,
    description:
      'Multi-round collegiate trivia covering CS fundamentals, networking, AI, and emerging tech.'
  },
  {
    id: 'evt_cybersecurity',
    title: 'Cybersecurity',
    category: 'Security',
    date: '2026-12-13',
    time: '01:00 PM - 04:30 PM',
    venue: 'Security Operations Lab 401',
    capacity: 30,
    description:
      'Capture-the-flag defensive and offensive security challenges across web, crypto, and forensics.'
  },
  {
    id: 'evt_linux_admin',
    title: 'Linux Administration',
    category: 'Systems',
    date: '2026-12-13',
    time: '01:30 PM - 04:30 PM',
    venue: 'Systems Lab 305',
    capacity: 30,
    description:
      'Server hardening, bash scripting, systemd service management, and permissions troubleshooting.'
  },
  {
    id: 'evt_motion_graphics',
    title: 'Motion Graphics',
    category: 'Multimedia',
    date: '2026-12-14',
    time: '08:30 AM - 12:00 PM',
    venue: 'Multimedia Studio A',
    capacity: 30,
    description:
      'Keyframe animation, kinetic typography, and visual storytelling under a 3.5-hour sprint.'
  },
  {
    id: 'evt_digital_poster',
    title: 'Digital Poster Making',
    category: 'Multimedia',
    date: '2026-12-14',
    time: '09:00 AM - 12:00 PM',
    venue: 'Multimedia Studio B',
    capacity: 35,
    description:
      'Original digital illustration and layout composition centered on the ITlympics theme.'
  },
  {
    id: 'evt_battle_bands',
    title: 'Battle of the Bands',
    category: 'Culture & Arts',
    date: '2026-12-14',
    time: '05:30 PM - 08:30 PM',
    venue: 'University Covered Court',
    capacity: 80,
    description:
      'Live musical showcase featuring student bands from participating IT departments.'
  },
  {
    id: 'evt_gamecon',
    title: 'GameCon',
    category: 'Esports',
    date: '2026-12-14',
    time: '01:00 PM - 05:00 PM',
    venue: 'E-Sports Arena Hall',
    capacity: 64,
    description:
      'Competitive collegiate esports tournament brackets and live shoutcasted finals.'
  },
  {
    id: 'evt_film_fest',
    title: 'IT Film Fest',
    category: 'Multimedia',
    date: '2026-12-14',
    time: '02:00 PM - 05:30 PM',
    venue: 'AVR Main Theater',
    capacity: 100,
    description:
      'Short film screening and judging celebrating creative tech narratives by IT students.'
  }
];
