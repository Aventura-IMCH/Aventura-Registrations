import { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Menu, X } from 'lucide-react';

export default function Navbar() {
  const { pathname } = useLocation();
  const [open, setOpen] = useState(false);

  const navItems = [
    { to: '/', label: 'Register' },
    { to: '/manage', label: 'Manage entry' },
  ];

  return (
    <header className="no-print sticky top-0 z-40 h-16 border-b hairline bg-[#0f0c0c]/90 backdrop-blur-md">
      <div className="mx-auto flex h-full max-w-[1280px] items-center justify-between px-4 sm:px-6 lg:px-8">
        <Link to="/" className="flex items-center gap-3 shrink-0" onClick={() => setOpen(false)}>
          <img
            src="/assets/aventura-logo.webp"
            alt="Aventura 27"
            className="h-8 w-auto object-contain"
          />
        </Link>

        <nav className="hidden items-center gap-6 md:flex" aria-label="Main navigation">
          {navItems.map((item) => {
            const active = pathname === item.to;
            return (
              <Link
                key={item.to}
                to={item.to}
                className={`text-[14px] transition-colors duration-150 ease-stage ${
                  active ? 'text-[#efe9de] font-medium' : 'text-[#b4aa9d] hover:text-[#efe9de]'
                }`}
              >
                {item.label}
              </Link>
            );
          })}
          <Link
            to="/admin"
            className={`text-[14px] transition-colors duration-150 ease-stage ${
              pathname === '/admin' ? 'text-[#cfa049] font-medium' : 'text-[#90867a] hover:text-[#efe9de]'
            }`}
          >
            Admin
          </Link>
        </nav>

        <button
          type="button"
          className="inline-flex h-9 w-9 items-center justify-center rounded-[8px] border hairline bg-[#1a1615] text-[#efe9de] md:hidden"
          onClick={() => setOpen((v) => !v)}
          aria-label={open ? 'Close menu' : 'Open menu'}
        >
          {open ? <X size={18} strokeWidth={1.5} /> : <Menu size={18} strokeWidth={1.5} />}
        </button>
      </div>

      {open && (
        <div className="border-b hairline bg-[#141111] px-4 py-3 md:hidden">
          <div className="flex flex-col gap-1">
            {navItems.map((item) => {
              const active = pathname === item.to;
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  onClick={() => setOpen(false)}
                  className={`flex h-10 items-center rounded-[8px] px-3 text-[14px] transition-colors duration-150 ease-stage ${
                    active ? 'bg-[#241f1e] text-[#efe9de] font-medium' : 'text-[#b4aa9d] hover:bg-[#1a1615]'
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
            <Link
              to="/admin"
              onClick={() => setOpen(false)}
              className={`flex h-10 items-center rounded-[8px] px-3 text-[14px] transition-colors duration-150 ease-stage ${
                pathname === '/admin'
                  ? 'bg-[#241f1e] text-[#cfa049] font-medium'
                  : 'text-[#90867a] hover:bg-[#1a1615]'
              }`}
            >
              Admin
            </Link>
          </div>
        </div>
      )}
    </header>
  );
}
