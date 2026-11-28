import { useState } from "react";
import { Link, useLocation, Outlet } from "react-router-dom";
import { FileText, BarChart2, DollarSign, CreditCard, Shield, Users, ChevronRight, Home, Menu, LogOut, LogIn, RefreshCw } from "lucide-react";
import { cn } from "@/lib/utils";
import { AnimatePresence, motion } from "framer-motion";
import BrandLogo from "@/components/ui/BrandLogo";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/lib/AuthContext";
import { toast } from "sonner";

const navItems = [
  { to: "/admin", label: "Dashboard", icon: BarChart2, exact: true },
  { to: "/admin/contratos", label: "Contratos", icon: FileText },
  { to: "/admin/metricas", label: "Métricas", icon: BarChart2 },
  { to: "/admin/precios", label: "Precios", icon: DollarSign },
  { to: "/admin/pagos", label: "Pagos y Suscripciones", icon: CreditCard },
  { to: "/admin/plantillas", label: "Plantillas", icon: FileText },
  { to: "/admin/legal", label: "Legal", icon: Shield },
  { to: "/admin/usuarios", label: "Usuarios", icon: Users },
];

function NavContent({ pathname, onNavigate, userEmail, onLogout }) {
  return (
    <>
      {/* Logo */}
      <div className="px-6 py-5 border-b border-border">
        <Link to="/" className="flex items-center gap-2" onClick={onNavigate}>
          <BrandLogo size="sm" />
        </Link>
        <p className="text-xs text-muted-foreground mt-1">Panel de administración</p>
      </div>

      {/* Nav */}
      <nav className="flex-1 py-4 px-3 space-y-0.5">
        {navItems.map(({ to, label, icon: Icon, exact }) => {
          const isActive = exact ? pathname === to : pathname === to || pathname.startsWith(to + "/");
          return (
            <Link
              key={to}
              to={to}
              onClick={onNavigate}
              className={cn(
                "flex items-center gap-3 px-3 py-2.5 text-sm transition-colors rounded-sm",
                isActive
                  ? "bg-secondary text-foreground font-medium"
                  : "text-muted-foreground hover:text-foreground hover:bg-secondary/50"
              )}
            >
              <Icon className="w-4 h-4 shrink-0" />
              {label}
              {isActive && <ChevronRight className="w-3.5 h-3.5 ml-auto" />}
            </Link>
          );
        })}
      </nav>

      {/* Footer */}
      <div className="px-3 py-4 border-t border-border space-y-1">
        {userEmail && (
          <p className="px-3 pb-1.5 text-[11px] text-muted-foreground truncate" title={userEmail}>
            {userEmail}
          </p>
        )}
        <Link
          to="/"
          onClick={onNavigate}
          className="flex items-center gap-3 px-3 py-2 text-sm text-muted-foreground hover:text-foreground hover:bg-secondary/50 transition-colors rounded-sm"
        >
          <Home className="w-4 h-4" />
          Ir al sitio
        </Link>
        <button
          type="button"
          onClick={() => {
            onNavigate();
            onLogout();
          }}
          className="w-full flex items-center gap-3 px-3 py-2 text-sm text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-colors rounded-sm text-left"
        >
          <LogOut className="w-4 h-4" />
          Cerrar sesión
        </button>
      </div>
    </>
  );
}

export default function AdminLayout() {
  const { pathname } = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [rechecking, setRechecking] = useState(false);
  const { user, logout, checkUserAuth } = useAuth();

  const handleRecheck = async () => {
    setRechecking(true);
    try {
      const updated = await checkUserAuth();
      if (updated?.role === 'admin') {
        toast.success('Permisos de administrador verificados.');
      } else {
        toast.info('Tu sesión actual aún no tiene rol administrador. Probá cerrar sesión y volver a ingresar.');
      }
    } finally {
      setRechecking(false);
    }
  };

  if (user?.role !== 'admin') {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center px-4">
        <div className="bg-card border border-border p-8 w-full max-w-md shadow-sm text-center rounded-xl space-y-5">
          <BrandLogo className="mx-auto" />
          {!user ? (
            <>
              <div>
                <h1 className="text-lg font-semibold text-foreground mb-1.5">Acceso de Administrador</h1>
                <p className="text-sm text-muted-foreground">
                  Iniciá sesión con una cuenta autorizada para ingresar al panel.
                </p>
              </div>
              <div className="space-y-2.5 pt-1">
                <Link to="/login?returnTo=/admin" className="block">
                  <Button className="w-full bg-slate-800 hover:bg-slate-700 text-white gap-2">
                    <LogIn className="w-4 h-4" />
                    Iniciar sesión
                  </Button>
                </Link>
                <Link to="/" className="block">
                  <Button variant="ghost" className="w-full">
                    Volver al inicio
                  </Button>
                </Link>
              </div>
            </>
          ) : (
            <>
              <div>
                <h1 className="text-lg font-semibold text-foreground mb-1.5">Acceso Denegado</h1>
                <p className="text-sm text-muted-foreground">
                  No tenés permisos de administrador con esta cuenta.
                </p>
                <p className="mt-3 text-xs text-muted-foreground bg-muted/60 border border-border rounded-md py-1.5 px-3 truncate">
                  Sesión actual: <span className="font-medium text-foreground">{user.email}</span>
                </p>
              </div>
              <div className="space-y-2.5 pt-1">
                <Button
                  type="button"
                  onClick={() => logout('/login?returnTo=/admin')}
                  className="w-full bg-slate-800 hover:bg-slate-700 text-white gap-2"
                >
                  <LogOut className="w-4 h-4" />
                  Cerrar sesión y cambiar de cuenta
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  disabled={rechecking}
                  onClick={handleRecheck}
                  className="w-full gap-2"
                >
                  <RefreshCw className={`w-4 h-4 ${rechecking ? 'animate-spin' : ''}`} />
                  {rechecking ? 'Verificando...' : 'Reintentar verificación'}
                </Button>
                <Link to="/" className="block">
                  <Button variant="ghost" className="w-full">
                    Volver al inicio
                  </Button>
                </Link>
              </div>
            </>
          )}
        </div>
      </div>
    );
  }

  const currentItem = navItems.find(({ to, exact }) =>
    exact ? pathname === to : pathname === to || pathname.startsWith(to + "/")
  );

  return (
    <div className="min-h-screen bg-background flex">
      {/* Desktop Sidebar */}
      <aside className="hidden md:flex w-60 border-r border-border bg-card flex-col shrink-0">
        <NavContent
          pathname={pathname}
          onNavigate={() => {}}
          userEmail={user?.email}
          onLogout={() => logout('/login?returnTo=/admin')}
        />
      </aside>

      {/* Mobile overlay */}
      <AnimatePresence>
        {mobileOpen && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 bg-black/50 z-40 md:hidden"
              onClick={() => setMobileOpen(false)}
            />
            <motion.aside
              initial={{ x: -260 }}
              animate={{ x: 0 }}
              exit={{ x: -260 }}
              transition={{ type: "tween", duration: 0.22 }}
              className="fixed top-0 left-0 h-full w-60 bg-card flex flex-col z-50 md:hidden"
            >
              <NavContent
                pathname={pathname}
                onNavigate={() => setMobileOpen(false)}
                userEmail={user?.email}
                onLogout={() => logout('/login?returnTo=/admin')}
              />
            </motion.aside>
          </>
        )}
      </AnimatePresence>

      {/* Main content */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Mobile top bar */}
        <header className="md:hidden flex items-center gap-3 px-4 py-3 bg-card border-b border-border sticky top-0 z-30">
          <button
            onClick={() => setMobileOpen(true)}
            className="text-foreground/70 hover:text-foreground"
          >
            <Menu className="w-5 h-5" />
          </button>
          <BrandLogo size="sm" />
          {currentItem && (
            <span className="ml-auto text-xs text-muted-foreground">{currentItem.label}</span>
          )}
        </header>

        <main className="flex-1 overflow-auto font-sans text-foreground">
          <Outlet />
        </main>
      </div>
    </div>
  );
}