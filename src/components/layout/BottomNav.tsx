import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Home, Calendar, CalendarDays, Dumbbell, LogOut, Menu, Phone, Settings, Target, Trophy, Users } from 'lucide-react';
import { useAuth } from '@/hooks/useAuth';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';

const navItems = [
    { name: 'Inicio', href: '/dashboard', icon: Home },
    { name: 'Planificación', href: '/temporadas', icon: Calendar },
    { name: 'Ejercicios', href: '/ejercicios', icon: Dumbbell },
    { name: 'Calendario', href: '/calendario', icon: CalendarDays },
];

const moreItems = [
    { name: 'Jugadores', href: '/jugadores', icon: Users },
    { name: 'Partidos', href: '/partidos', icon: Trophy },
    { name: 'Porteros', href: '/porteros', icon: Target },
    { name: 'Ajustes', href: '/profile', icon: Settings },
    { name: 'Contacto', href: '/contacto', icon: Phone },
];

const itemClass = (active: boolean) =>
    `flex flex-col items-center gap-1 min-w-[64px] transition-all duration-200 ${active ? 'text-emerald-500' : 'text-muted-foreground'}`;

function NavContent({ name, icon: Icon, active }: { name: string; icon: typeof Home; active: boolean }) {
    return (
        <>
            <div className={`p-1 rounded-xl transition-all ${active ? 'bg-emerald-500/10' : ''}`}>
                <Icon className={`h-5 w-5 ${active ? 'stroke-[2.5px]' : ''}`} />
            </div>
            <span className={`text-[10px] font-bold uppercase tracking-tighter ${active ? 'opacity-100' : 'opacity-70'}`}>{name}</span>
        </>
    );
}

export default function BottomNav() {
    const { pathname } = useLocation();
    const navigate = useNavigate();
    const { signOut } = useAuth();
    const isActive = (href: string) => pathname === href || pathname.startsWith(`${href}/`);

    const handleSignOut = async () => {
        await signOut();
        navigate('/login');
    };

    return (
        <nav className="fixed bottom-0 left-0 right-0 z-50 bg-background/95 backdrop-blur-lg border-t border-border flex items-center justify-around px-2 py-3 md:hidden">
            {navItems.map((item) => (
                <Link key={item.href} to={item.href} className={itemClass(isActive(item.href))}>
                    <NavContent name={item.name} icon={item.icon} active={isActive(item.href)} />
                </Link>
            ))}
            <DropdownMenu>
                <DropdownMenuTrigger className={itemClass(moreItems.some((i) => isActive(i.href)))}>
                    <NavContent name="Más" icon={Menu} active={moreItems.some((i) => isActive(i.href))} />
                </DropdownMenuTrigger>
                <DropdownMenuContent side="top" align="end" className="w-52 mb-2 bg-card border-border">
                    {moreItems.map(({ name, href, icon: Icon }) => (
                        <DropdownMenuItem key={href} onClick={() => navigate(href)} className={`py-3 gap-3 ${isActive(href) ? 'text-emerald-500' : ''}`}>
                            <Icon className="h-4 w-4" /> {name}
                        </DropdownMenuItem>
                    ))}
                    <DropdownMenuSeparator />
                    <DropdownMenuItem onClick={handleSignOut} className="py-3 gap-3 text-red-500">
                        <LogOut className="h-4 w-4" /> Cerrar sesión
                    </DropdownMenuItem>
                </DropdownMenuContent>
            </DropdownMenu>
        </nav>
    );
}
