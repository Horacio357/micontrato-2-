import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { base44 } from "@/api/base44Client";
import { useAuth } from "@/lib/AuthContext";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Search, UserPlus, ShieldCheck, User, Sparkles } from "lucide-react";
import { toast } from "sonner";

export default function AdminUsuarios() {
  const queryClient = useQueryClient();
  const { user: currentUser } = useAuth();
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState("all");
  const [createOpen, setCreateOpen] = useState(false);

  const [newName, setNewName] = useState("");
  const [newEmail, setNewEmail] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [newRole, setNewRole] = useState("admin");

  const { data: users = [], isLoading } = useQuery({
    queryKey: ["admin-users-list"],
    queryFn: () => base44.entities.User.list("-created_at", 500),
  });

  const invalidateUsers = () => {
    queryClient.invalidateQueries({ queryKey: ["admin-users-list"] });
    queryClient.invalidateQueries({ queryKey: ["admin-pagos-users"] });
    queryClient.invalidateQueries({ queryKey: ["admin-contracts-users"] });
  };

  const updateMutation = useMutation({
    mutationFn: ({ id, data }) => base44.entities.User.update(id, data),
    onSuccess: () => {
      invalidateUsers();
      toast.success("Usuario actualizado");
    },
    onError: (err) => toast.error(err?.message || "No se pudo actualizar el usuario"),
  });

  const createMutation = useMutation({
    mutationFn: () =>
      base44.auth.createAdminUser({
        name: newName,
        email: newEmail,
        password: newPassword,
        role: newRole,
      }),
    onSuccess: () => {
      invalidateUsers();
      toast.success("Cuenta creada correctamente");
      setCreateOpen(false);
      setNewName("");
      setNewEmail("");
      setNewPassword("");
      setNewRole("admin");
    },
    onError: (err) => toast.error(err?.message || "No se pudo crear la cuenta"),
  });

  const filtered = users.filter((u) => {
    const q = search.toLowerCase();
    const matchSearch =
      !search ||
      u.email?.toLowerCase().includes(q) ||
      u.name?.toLowerCase().includes(q);
    const matchRole = roleFilter === "all" || u.role === roleFilter;
    return matchSearch && matchRole;
  });

  const adminCount = users.filter((u) => u.role === "admin").length;
  const activeProCount = users.filter((u) => u.subscription_status === "active" && u.role !== "admin").length;

  return (
    <div className="p-4 sm:p-8">
      <div className="mb-6 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs uppercase tracking-widest text-muted-foreground mb-1">Admin</p>
          <h1 className="font-display text-3xl sm:text-4xl font-semibold text-foreground">Usuarios y Admins</h1>
          <p className="text-sm text-muted-foreground mt-1">
            {users.length} cuentas · {adminCount} administradores · {activeProCount} clientes Pro
          </p>
        </div>
        <Button
          onClick={() => setCreateOpen(true)}
          className="bg-accent hover:bg-accent/90 text-accent-foreground shrink-0 gap-2"
        >
          <UserPlus className="w-4 h-4" />
          Agregar cuenta / admin
        </Button>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-3 mb-6">
        <div className="relative flex-1 min-w-[220px] max-w-md">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input
            className="pl-9"
            placeholder="Buscar por email o nombre..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <select
          className="border border-border bg-background text-sm px-3 py-2 text-foreground rounded-md"
          value={roleFilter}
          onChange={(e) => setRoleFilter(e.target.value)}
        >
          <option value="all">Todos los roles</option>
          <option value="admin">Solo administradores</option>
          <option value="user">Solo clientes</option>
        </select>
      </div>

      <Card className="border border-border">
        <div className="divide-y divide-border">
          {isLoading && <div className="p-8 text-center text-sm text-muted-foreground">Cargando...</div>}
          {!isLoading && filtered.length === 0 && (
            <div className="p-8 text-center text-sm text-muted-foreground">No hay usuarios que coincidan</div>
          )}
          {filtered.map((u) => {
            const isAdmin = u.role === "admin";
            const isSelf = u.id === currentUser?.id;
            const isPro = u.subscription_status === "active";
            return (
              <div key={u.id} className="px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-secondary/30 transition-colors">
                <div className="flex items-center gap-3 min-w-0">
                  <div className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 border ${
                    isAdmin ? "bg-indigo-50 border-indigo-200 text-indigo-700" : "bg-muted border-border text-muted-foreground"
                  }`}>
                    {isAdmin ? <ShieldCheck className="w-4 h-4" /> : <User className="w-4 h-4" />}
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <p className="text-sm font-medium text-foreground truncate">{u.name || u.email}</p>
                      {isSelf && <Badge variant="outline" className="text-[10px]">Tu cuenta</Badge>}
                    </div>
                    <p className="text-xs text-muted-foreground truncate">{u.email}</p>
                  </div>
                </div>

                <div className="flex items-center gap-2 flex-wrap shrink-0">
                  <Badge className={`text-xs border ${
                    isAdmin ? "bg-indigo-50 text-indigo-700 border-indigo-200" : "bg-muted text-muted-foreground border-border"
                  }`}>
                    {isAdmin ? "Admin" : "Cliente"}
                  </Badge>
                  <Badge className={`text-xs border ${
                    isPro ? "bg-emerald-50 text-emerald-700 border-emerald-200" : "bg-background text-muted-foreground border-border"
                  }`}>
                    {isPro ? "Pro activo" : "Sin plan"}
                  </Badge>

                  <Button
                    size="sm"
                    variant="outline"
                    className="text-xs h-8"
                    disabled={isSelf || updateMutation.isPending}
                    onClick={() =>
                      updateMutation.mutate({
                        id: u.id,
                        data: { role: isAdmin ? "user" : "admin" },
                      })
                    }
                  >
                    {isAdmin ? "Quitar admin" : "Hacer admin"}
                  </Button>

                  <Button
                    size="sm"
                    variant="outline"
                    className="text-xs h-8 gap-1"
                    disabled={updateMutation.isPending}
                    onClick={() =>
                      updateMutation.mutate({
                        id: u.id,
                        data: { subscription_status: isPro ? "none" : "active" },
                      })
                    }
                  >
                    <Sparkles className="w-3 h-3 text-accent" />
                    {isPro ? "Quitar Pro" : "Dar Pro"}
                  </Button>
                </div>
              </div>
            );
          })}
        </div>
      </Card>

      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Agregar cuenta al panel</DialogTitle>
            <DialogDescription>
              Creá una cuenta con contraseña inicial para un abogado u operador sin necesidad de tocar variables en Railway.
            </DialogDescription>
          </DialogHeader>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              createMutation.mutate();
            }}
            className="space-y-3 mt-2"
          >
            <div>
              <label className="text-xs font-medium text-foreground block mb-1">Nombre completo</label>
              <Input
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="Ej: Dra. María Fernández"
              />
            </div>
            <div>
              <label className="text-xs font-medium text-foreground block mb-1">Email *</label>
              <Input
                type="email"
                required
                value={newEmail}
                onChange={(e) => setNewEmail(e.target.value)}
                placeholder="abogada@estudio.com"
              />
            </div>
            <div>
              <label className="text-xs font-medium text-foreground block mb-1">Contraseña inicial * (mín. 6 caracteres)</label>
              <Input
                type="password"
                required
                minLength={6}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="••••••"
              />
            </div>
            <div>
              <label className="text-xs font-medium text-foreground block mb-1">Rol</label>
              <select
                className="w-full border border-border bg-background text-sm px-3 py-2 text-foreground rounded-md"
                value={newRole}
                onChange={(e) => setNewRole(e.target.value)}
              >
                <option value="admin">Administrador (acceso completo a /admin)</option>
                <option value="user">Cliente estándar</option>
              </select>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="ghost" onClick={() => setCreateOpen(false)}>
                Cancelar
              </Button>
              <Button type="submit" disabled={createMutation.isPending} className="bg-accent hover:bg-accent/90 text-accent-foreground">
                {createMutation.isPending ? "Creando..." : "Crear cuenta"}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
