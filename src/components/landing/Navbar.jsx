import { Link } from "react-router-dom";
import { Menu, X, LogOut, LogIn, Shield } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import BrandLogo from "@/components/ui/BrandLogo";
import { useAuth } from "@/lib/AuthContext";

export default function Navbar() {
  const [open, setOpen] = useState(false);
  const { isAuthenticated, user, logout } = useAuth();

  return (
    <nav className="fixed top-0 left-0 right-0 z-50 bg-background/80 backdrop-blur-xl border-b border-border/50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16">
          <Link to="/" className="flex items-center gap-2 shrink-0">
            <BrandLogo />
          </Link>

          <div className="hidden md:flex items-center gap-6 lg:gap-8">
            <a href="/#como-funciona" className="text-sm text-muted-foreground hover:text-foreground transition-colors whitespace-nowrap">
              Cómo funciona
            </a>
            <a href="/#contratos" className="text-sm text-muted-foreground hover:text-foreground transition-colors whitespace-nowrap">
              Contratos
            </a>
            <a href="/#contratos" className="text-sm text-muted-foreground hover:text-foreground transition-colors whitespace-nowrap">
              Precios
            </a>
            <a href="/#faq" className="text-sm text-muted-foreground hover:text-foreground transition-colors whitespace-nowrap">
              FAQ
            </a>
          </div>

          <div className="hidden md:flex items-center gap-2">
            {isAuthenticated ? (
              <>
                {user?.role === 'admin' && (
                  <Link to="/admin">
                    <Button variant="outline" size="sm" className="gap-1.5">
                      <Shield className="w-3.5 h-3.5" />
                      Admin
                    </Button>
                  </Link>
                )}
                <Link to="/mi-cuenta"><Button variant="ghost" size="sm">Mi cuenta</Button></Link>
                <Link to="/mis-contratos">
                  <Button variant="ghost" size="sm">Mis contratos</Button>
                </Link>
                <Link to="/crear">
                  <Button size="sm" className="bg-accent hover:bg-accent/90 text-accent-foreground">
                    Crear contrato
                  </Button>
                </Link>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => logout('/login')}
                  title={user?.email ? `Cerrar sesión (${user.email})` : 'Cerrar sesión'}
                  className="text-muted-foreground hover:text-destructive gap-1.5"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  Salir
                </Button>
              </>
            ) : (
              <>
                <Link to="/login">
                  <Button variant="ghost" size="sm" className="gap-1.5">
                    <LogIn className="w-3.5 h-3.5" />
                    Iniciar sesión
                  </Button>
                </Link>
                <Link to="/mis-contratos">
                  <Button variant="ghost" size="sm">Mis contratos</Button>
                </Link>
                <Link to="/crear">
                  <Button size="sm" className="bg-accent hover:bg-accent/90 text-accent-foreground">
                    Crear contrato
                  </Button>
                </Link>
              </>
            )}
          </div>

          <button className="md:hidden" onClick={() => setOpen(!open)} aria-label="Menú">
            {open ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            className="md:hidden border-t border-border bg-background"
          >
            <div className="px-4 py-4 space-y-3">
              <a href="/#como-funciona" className="block text-sm text-muted-foreground" onClick={() => setOpen(false)}>Cómo funciona</a>
              <a href="/#contratos" className="block text-sm text-muted-foreground" onClick={() => setOpen(false)}>Contratos</a>
              <a href="/#contratos" className="block text-sm text-muted-foreground" onClick={() => setOpen(false)}>Precios</a>
              <a href="/#faq" className="block text-sm text-muted-foreground" onClick={() => setOpen(false)}>FAQ</a>
              <div className="pt-3 border-t border-border space-y-2">
                {isAuthenticated ? (
                  <>
                    {user?.email && (
                      <p className="text-xs text-muted-foreground px-2 truncate">
                        Sesión: {user.email}
                      </p>
                    )}
                    {user?.role === 'admin' && (
                      <Link to="/admin" onClick={() => setOpen(false)} className="block">
                        <Button variant="outline" size="sm" className="w-full gap-1.5">
                          <Shield className="w-3.5 h-3.5" />
                          Panel Admin
                        </Button>
                      </Link>
                    )}
                    <Link to="/mi-cuenta" onClick={() => setOpen(false)} className="block"><Button variant="ghost" size="sm" className="w-full">Mi cuenta</Button></Link>
                    <Link to="/mis-contratos" onClick={() => setOpen(false)} className="block">
                      <Button variant="ghost" size="sm" className="w-full">Mis contratos</Button>
                    </Link>
                    <Link to="/crear" onClick={() => setOpen(false)} className="block">
                      <Button size="sm" className="w-full bg-accent hover:bg-accent/90 text-accent-foreground">
                        Crear contrato
                      </Button>
                    </Link>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        setOpen(false);
                        logout('/login');
                      }}
                      className="w-full text-destructive border-destructive/30 hover:bg-destructive/10 gap-1.5"
                    >
                      <LogOut className="w-3.5 h-3.5" />
                      Cerrar sesión
                    </Button>
                  </>
                ) : (
                  <>
                    <Link to="/login" onClick={() => setOpen(false)} className="block">
                      <Button variant="outline" size="sm" className="w-full gap-1.5">
                        <LogIn className="w-3.5 h-3.5" />
                        Iniciar sesión
                      </Button>
                    </Link>
                    <Link to="/mis-contratos" onClick={() => setOpen(false)} className="block">
                      <Button variant="ghost" size="sm" className="w-full">Mis contratos</Button>
                    </Link>
                    <Link to="/crear" onClick={() => setOpen(false)} className="block">
                      <Button size="sm" className="w-full bg-accent hover:bg-accent/90 text-accent-foreground">
                        Crear contrato
                      </Button>
                    </Link>
                  </>
                )}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </nav>
  );
}