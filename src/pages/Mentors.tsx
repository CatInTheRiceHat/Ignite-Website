import { BookOpen, GraduationCap, MapPin } from 'lucide-react';
import StaffImage from '../components/ui/staff-image';
import { internCount, teamMembers, type Mentor } from '../data/mentors';

const isCoFounder = (role: string) => role.toLowerCase().startsWith('cofounder');
const isDirector = (role: string) => role.toLowerCase().startsWith('director');
const isRecruitmentCoordinator = (role: string) => role === 'Coordinator of Recruitment';
const currentStaff = teamMembers.filter((member) => member.role !== 'Former Staff');
const recruitmentDirector = currentStaff.find((member) => member.role === 'Director of Recruitment');
const staffSections = [
  {
    id: 'cofounders',
    title: 'Cofounders',
    members: currentStaff.filter((member) => isCoFounder(member.role)),
  },
  {
    id: 'directors',
    title: 'Directors',
    members: currentStaff.filter((member) => isDirector(member.role)),
  },
  {
    id: 'recruitment-team',
    title: 'Recruitment Team',
    lead: recruitmentDirector,
    members: currentStaff.filter((member) => isRecruitmentCoordinator(member.role)),
  },
  {
    id: 'interns',
    title: 'Interns',
    members: currentStaff.filter((member) => !isCoFounder(member.role) && !isDirector(member.role) && !isRecruitmentCoordinator(member.role)),
  },
  {
    id: 'former-staff',
    title: 'Former Staff',
    members: teamMembers.filter((member) => member.role === 'Former Staff'),
  },
];

const formatEducation = (educationLevel?: string, graduatingClass?: string) => {
  if (!graduatingClass) return null;

  const classLabel = graduatingClass.startsWith('Class of ')
    ? graduatingClass
    : `Class of ${graduatingClass}`;

  return educationLevel ? `${educationLevel}, ${classLabel}` : classLabel;
};

const MemberCard = ({ member }: { member: Mentor }) => (
  <article>
    <div
      className={`${
        isCoFounder(member.role)
          ? 'border-0 text-white shadow-orange-200/70'
          : 'border-b-8 border-[var(--primary-orange)] bg-white'
      } h-full overflow-hidden rounded-3xl p-6 shadow-sm sm:p-8`}
      style={isCoFounder(member.role) ? { background: 'linear-gradient(135deg, var(--primary-orange) 0%, var(--primary-orange-dark) 100%)' } : undefined}
    >
      <div className="mb-8 flex items-start gap-4 sm:gap-5">
        <div className="w-20 h-20 rounded-2xl overflow-hidden shadow-inner flex-shrink-0">
          <StaffImage
            src={member.image}
            alt={member.name}
            className="w-full h-full object-cover"
          />
        </div>
        <div className="min-w-0 flex-1">
          <h3 className={`mb-1 break-words text-xl font-bold leading-tight sm:text-2xl ${isCoFounder(member.role) ? 'text-white' : 'text-[var(--text-charcoal)]'}`}>{member.name}</h3>
          <p className={`break-words text-sm font-bold ${isCoFounder(member.role) ? 'text-white/90' : 'text-[var(--primary-orange)]'}`}>
            {member.role.split(', ').map((roleLine, roleLineIndex, roleLines) => (
              <span key={roleLine} className="block">
                {roleLine}{roleLineIndex < roleLines.length - 1 ? ',' : ''}
              </span>
            ))}
          </p>
        </div>
      </div>
      <div className="space-y-3">
        {member.school && (
          <div className={`flex items-start gap-2 rounded-xl px-4 py-2 text-sm font-semibold ${isCoFounder(member.role) ? 'bg-white/15 text-white shadow-inner' : 'bg-[var(--bg-cream)] text-[var(--text-light)]'}`}>
            <MapPin className={`mt-0.5 h-4 w-4 flex-shrink-0 ${isCoFounder(member.role) ? 'text-white' : 'text-[var(--primary-orange)]'}`} />
            <span className="min-w-0 break-words leading-relaxed">{member.school}{member.country ? `, ${member.country}` : ''}</span>
          </div>
        )}
        {member.courses && member.courses.length > 0 && (
          <div className={`flex items-start gap-2 rounded-xl px-4 py-2 text-sm font-semibold ${isCoFounder(member.role) ? 'bg-white/15 text-white shadow-inner' : 'bg-[var(--bg-cream)] text-[var(--text-light)]'}`}>
            <BookOpen className={`mt-0.5 h-4 w-4 flex-shrink-0 ${isCoFounder(member.role) ? 'text-white' : 'text-[var(--primary-orange)]'}`} />
            <div className="min-w-0 flex-1 break-words leading-relaxed">
              <ul className="space-y-1">
                {member.courses.map((course) => (
                  <li key={course}>{course}</li>
                ))}
              </ul>
            </div>
          </div>
        )}
        {formatEducation(member.educationLevel, member.graduatingClass) && (
          <div className={`flex items-start gap-2 rounded-xl px-4 py-2 text-sm font-semibold ${isCoFounder(member.role) ? 'bg-white/15 text-white shadow-inner' : 'bg-[var(--bg-cream)] text-[var(--text-light)]'}`}>
            <GraduationCap className={`mt-0.5 h-4 w-4 flex-shrink-0 ${isCoFounder(member.role) ? 'text-white' : 'text-[var(--primary-orange)]'}`} />
            <span className="min-w-0 break-words leading-relaxed">{formatEducation(member.educationLevel, member.graduatingClass)}</span>
          </div>
        )}
      </div>
    </div>
  </article>
);

const Mentors = () => {

  return (
    <div className="bg-[var(--bg-cream)] min-h-screen">
      {/* Page Header */}
      <section className="relative min-h-96 text-center text-white lg:aspect-[2064/512] lg:min-h-0">
        <div className="relative z-10 px-4 pt-8 lg:absolute lg:left-[34%] lg:top-1/2 lg:w-[34%] lg:-translate-y-1/2 lg:p-0 [text-shadow:0_2px_8px_rgb(0_0_0/0.6)]">
          <h1 className="font-rammetto text-5xl lg:text-[4.5vw]/[1.2]">Our Team</h1>
          <p className="mt-4 text-balance text-xl font-semibold md:text-2xl lg:mt-[0.8vw] lg:text-[1.6vw]/[1.4]">{internCount} interns helping students find their fire.</p>
        </div>
        <img
          src="/backgrounds/TeamH.webp"
          alt=""
          className="absolute inset-0 h-full w-full object-cover object-[2%_50%] md:object-center"
          width={2064}
          height={512}
          fetchPriority="high"
        />
        <div className="absolute inset-0 bg-black/40 lg:bg-black/25" />
      </section>

      {/* Intro Section */}
      <section className="py-20">
        <div className="max-w-4xl mx-auto px-4 text-center">
          <h2 className="text-4xl font-rammetto text-[var(--primary-orange)] mb-6">Learn from Students Like You</h2>
          <p className="text-xl text-[var(--text-light)] leading-relaxed">
            Our student interns remember what it felt like to be younger and unsure where to start.
            They help students practice skills they wish they had learned earlier.
          </p>
        </div>
      </section>

      {/* Team Grid */}
      <div className="pb-32">
        <div className="max-w-7xl mx-auto space-y-20 px-4">
          {staffSections.map(({ id, title, lead, members }) => (
            <section key={id} aria-labelledby={id}>
              <h2 id={id} className="mb-10 text-3xl font-rammetto text-[var(--primary-orange)] md:text-4xl">{title}</h2>
              {lead && (
                <div className="flex flex-col items-center">
                  <div className="flex items-center gap-4 rounded-full border-2 border-[var(--primary-orange)] bg-white py-2 pl-2 pr-7">
                    <StaffImage src={lead.image} alt="" className="h-16 w-16 flex-none rounded-full object-cover" />
                    <p className="leading-snug"><strong className="block font-display text-xl">{lead.name}</strong><span className="font-bold text-[var(--primary-orange)]">{lead.role}</span></p>
                  </div>
                  <span aria-hidden="true" className="h-10 w-1 bg-[var(--primary-orange)]" />
                </div>
              )}
              <div className={`grid grid-cols-1 md:grid-cols-2 ${lead ? 'gap-6 rounded-3xl border-2 border-[var(--primary-orange)] bg-[#FFE6CC] p-4 sm:p-8' : 'lg:grid-cols-3 gap-10'}`}>
                {members.map((member) => <MemberCard key={member.name} member={member} />)}
              </div>
            </section>
          ))}
        </div>
      </div>

    </div>
  );
};

export default Mentors;
