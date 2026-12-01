export type TeacherDashboardDestination = 'home' | 'students' | 'modules' | 'analytics' | 'account';

interface Props {
  active: TeacherDashboardDestination;
  onNavigate: (destination: TeacherDashboardDestination) => void;
}

const items: Array<{ id: TeacherDashboardDestination; label: string }> = [
  { id: 'home', label: 'Beranda' },
  { id: 'students', label: 'Siswa' },
  { id: 'modules', label: 'Modul' },
  { id: 'analytics', label: 'Analitik AI' },
  { id: 'account', label: 'Akun' },
];

export function TeacherDashboardBottomNav({ active, onNavigate }: Props) {
  return (
    <nav
      aria-label="Navigasi dashboard guru"
      className="fixed inset-x-4 bottom-3 z-30 rounded-[25px] border border-blue-300/70 bg-gradient-to-b from-[#2468c8] to-[#0b438d] pb-[env(safe-area-inset-bottom)] shadow-[0_10px_28px_rgba(9,43,105,0.28)] sm:inset-x-4 sm:rounded-[28px] lg:left-1/2 lg:right-auto lg:w-full lg:max-w-5xl lg:-translate-x-1/2"
    >
      <div className="mx-auto flex min-h-[76px] max-w-5xl items-stretch justify-around px-1.5 sm:px-4">
        {items.map((item) => {
          const selected = active === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onNavigate(item.id)}
              aria-current={selected ? 'page' : undefined}
              className={`flex min-w-0 flex-1 flex-col items-center justify-center gap-0.5 rounded-[19px] px-0.5 py-1.5 text-[11px] font-semibold leading-tight transition-colors sm:text-xs ${
                selected ? 'bg-[#123f82] text-[#ffd33d]' : 'text-white hover:bg-white/10'
              }`}
            >
              <span className="flex h-8 w-10 items-center justify-center">
                <NavIcon destination={item.id} />
              </span>
              <span className="max-w-full truncate whitespace-nowrap">{item.label}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}

function NavIcon({ destination }: { destination: TeacherDashboardDestination }) {
  const common = {
    'aria-hidden': true as const,
    viewBox: '0 0 24 24',
    fill: 'none',
    className: 'h-7 w-7',
    stroke: 'currentColor',
    strokeWidth: 1.8,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
  };

  switch (destination) {
    case 'home':
      return <svg {...common}><path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1V10Z" /></svg>;
    case 'students':
      return <svg {...common}><path d="M16 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2m6-10a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm6-7.5a4 4 0 0 1 0 7.8m2 3.2a4 4 0 0 1 2 3.5V21" /></svg>;
    case 'modules':
      return <svg {...common}><path d="M12 7v14m0-14C10.5 5.7 8.5 5 5 5H3v13h3c2.5 0 4.5.7 6 2m0-13c1.5-1.3 3.5-2 7-2h2v13h-3c-2.5 0-4.5.7-6 2" /></svg>;
    case 'analytics':
      return <svg {...common}><path d="M3 3v18h18M7 14l4-4 4 3 6-7" /></svg>;
    case 'account':
      return <svg {...common}><circle cx="12" cy="8" r="4" /><path d="M5 21v-2a7 7 0 0 1 14 0v2Z" /></svg>;
  }
}
