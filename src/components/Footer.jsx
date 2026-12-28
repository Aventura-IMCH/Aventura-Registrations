import { OrnamentalDivider } from './OrnamentalMark';

const COMMITTEE_CREDITS = [
  { department: 'Students Welfare Department', names: 'Hemachandran, Pon Selvarasi' },
  { department: 'Media & Technical Department', names: 'Joshwa, Yuvashri' },
  { department: 'Culturals Department', names: 'Venkat Pavan Kumar, Kanimozhi' },
  { department: 'Academic Department', names: 'Mithun Kumar, Shreya' },
  { department: 'Sports Department', names: 'Ashwin Karthick, Lavanya' },
  { department: 'Accountancy Department', names: 'Mithilesh, Shree Raksha' },
  { department: 'Event Organising Department', names: 'Abdhul Rahuman, Poojha Shri' },
  { department: 'Class Representatives', names: 'Shankara Narayanan, Deepti' },
];

export default function Footer() {
  return (
    <footer className="no-print mt-16 border-t hairline bg-[#0f0c0c]">
      <div className="mx-auto max-w-[1280px] px-4 py-12 sm:px-6 lg:px-8">
        <OrnamentalDivider className="mb-10" />

        <div className="mx-auto max-w-[960px]">
          <p className="text-center font-display text-[26px] font-medium text-[#efe9de]">
            Organising Committee
          </p>

          <dl className="mt-6 grid grid-cols-1 gap-x-8 gap-y-4 sm:grid-cols-2">
            {COMMITTEE_CREDITS.map((entry) => (
              <div
                key={entry.department}
                className="flex flex-col justify-between gap-1 border-b hairline pb-3 sm:flex-row sm:items-baseline sm:gap-4"
              >
                <dt className="text-[13px] font-medium text-[#b4aa9d]">{entry.department}</dt>
                <dd className="text-[14px] text-[#efe9de] sm:text-right">{entry.names}</dd>
              </div>
            ))}
          </dl>
        </div>

        <div className="mt-10 flex flex-col items-center justify-between gap-5 border-t hairline pt-6 sm:flex-row">
          <div className="flex flex-wrap items-center justify-center gap-4 sm:justify-start">
            <img
              src="/assets/aventura-logo.webp"
              alt="Aventura 27"
              className="h-7 w-auto object-contain opacity-90"
            />
            <span className="h-6 w-px bg-[#efe9de]/12" aria-hidden="true" />
            <div className="flex items-center gap-2.5">
              <img
                src="/assets/nexorianz.webp"
                alt="Nexorianz batch emblem"
                className="h-9 w-9 rounded-full border brass-hairline object-cover"
              />
              <div className="leading-tight">
                <p className="font-display text-[17px] font-medium text-[#efe9de]">Nexorianz</p>
                <p className="text-[11px] text-[#90867a]">Organising batch</p>
              </div>
            </div>
          </div>

          <p className="text-[13px] text-[#90867a]">
            Developed by{' '}
            <a
              href="https://github.com/Yohith-Programmer101"
              target="_blank"
              rel="noopener noreferrer"
              className="text-[#cfa049] transition-colors hover:text-[#dfb564] hover:underline"
            >
              Yohith T
            </a>
          </p>
        </div>
      </div>
    </footer>
  );
}
