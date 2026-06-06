import { useState } from 'react';
import { supabase } from '../lib/supabase';

const NETLIFY_SITE_ID = import.meta.env.VITE_NETLIFY_SITE_ID;
const NETLIFY_TOKEN = import.meta.env.VITE_NETLIFY_TOKEN;

export default function AdminRenovix() {
  const [emailAdmin, setEmailAdmin] = useState('');
  const [passwordAdmin, setPasswordAdmin] = useState('');
  const [autorizado, setAutorizado] = useState(false);
  const [mensaje, setMensaje] = useState('');

  // Datos del nuevo cliente
  const [clienteId, setClienteId] = useState('');
  const [nombreNegocio, setNombreNegocio] = useState('');
  const [adminEmail, setAdminEmail] = useState('');
  const [adminPassword, setAdminPassword] = useState('');

  const [cargando, setCargando] = useState(false);
  const [resultado, setResultado] = useState<{
    ok: boolean;
    mensaje: string;
  } | null>(null);

  // Login del super admin (vos)
  const ingresar = async () => {
    if (!emailAdmin || !passwordAdmin) {
      alert('Ingresá email y contraseña');
      return;
    }

    const { data, error } = await supabase.auth.signInWithPassword({
      email: emailAdmin,
      password: passwordAdmin,
    });

    if (error || !data.user) {
      alert('Email o contraseña incorrectos');
      return;
    }

    // Solo el super admin puede entrar
    const SUPER_ADMIN = import.meta.env.VITE_SUPER_ADMIN_EMAIL;
    if (data.user.email !== SUPER_ADMIN) {
      await supabase.auth.signOut();
      alert('No tenés acceso a este panel');
      return;
    }

    setAutorizado(true);
  };

  const cerrar = async () => {
    await supabase.auth.signOut();
    setAutorizado(false);
    setEmailAdmin('');
    setPasswordAdmin('');
  };

  const darDeAlta = async () => {
    if (!clienteId || !nombreNegocio || !adminEmail || !adminPassword) {
      alert('Completá todos los campos');
      return;
    }

    // Validar que clienteId sea solo letras y números sin espacios
    if (!/^[a-z0-9]+$/.test(clienteId)) {
      alert('El ID del cliente solo puede tener letras minúsculas y números, sin espacios');
      return;
    }

    setCargando(true);
    setResultado(null);

    try {
      // PASO 1: Crear registro en configuraciones_cliente
      const { error: errorConfig } = await supabase
        .from('configuraciones_cliente')
        .insert({
          cliente_id: clienteId,
          nombre_negocio: nombreNegocio,
          admin_email: adminEmail.trim().toLowerCase(),
          mostrar_mayorista: true,
          mostrar_credito_renovix: true,
        });

      if (errorConfig) {
        throw new Error(`Error en Supabase: ${errorConfig.message}`);
      }

      // PASO 2: Crear usuario en Supabase Auth
      const { error: errorAuth } = await supabase.auth.admin.createUser({
        email: adminEmail.trim().toLowerCase(),
        password: adminPassword,
        email_confirm: true,
      });

      if (errorAuth) {
        throw new Error(`Error creando usuario: ${errorAuth.message}`);
      }

      // PASO 3: Agregar domain alias en Netlify
      const dominioNuevo = `${clienteId}.renovix.com.ar`;

      const response = await fetch(
        `https://api.netlify.com/api/v1/sites/${NETLIFY_SITE_ID}/domain_aliases`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${NETLIFY_TOKEN}`,
          },
          body: JSON.stringify({ domain: dominioNuevo }),
        }
      );

      if (!response.ok) {
        const err = await response.json();
        throw new Error(`Error en Netlify: ${err.message || response.statusText}`);
      }

      setResultado({
        ok: true,
        mensaje: `✅ Cliente "${nombreNegocio}" dado de alta correctamente.\n🌐 URL: ${dominioNuevo}\n📧 Admin: ${adminEmail}`,
      });

      // Limpiar formulario
      setClienteId('');
      setNombreNegocio('');
      setAdminEmail('');
      setAdminPassword('');
    } catch (err: any) {
      setResultado({
        ok: false,
        mensaje: `❌ Error: ${err.message}`,
      });
    } finally {
      setCargando(false);
    }
  };

  // Pantalla de login
  if (!autorizado) {
    return (
      <div className="min-h-screen bg-stone-100 flex items-center justify-center px-4">
        <div className="bg-white border border-stone-200 shadow-sm p-8 w-full max-w-md">
          <div className="mb-8 text-center">
            <h1 className="text-2xl font-light text-stone-800 tracking-wide">
              RENOVIX
            </h1>
            <p className="text-stone-400 text-sm mt-1">Panel de administración</p>
          </div>

          <input
            type="email"
            placeholder="Email"
            value={emailAdmin}
            onChange={(e) => setEmailAdmin(e.target.value)}
            className="w-full border border-stone-200 px-4 py-3 mb-3 text-sm focus:outline-none focus:border-stone-500"
          />

          <input
            type="password"
            placeholder="Contraseña"
            value={passwordAdmin}
            onChange={(e) => setPasswordAdmin(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && ingresar()}
            className="w-full border border-stone-200 px-4 py-3 mb-4 text-sm focus:outline-none focus:border-stone-500"
          />

          <button
            onClick={ingresar}
            className="w-full bg-stone-900 text-white py-3 text-sm tracking-widest uppercase hover:bg-stone-700 transition-colors"
          >
            Ingresar
          </button>

          {mensaje && (
            <p className="text-red-500 text-sm mt-3 text-center">{mensaje}</p>
          )}
        </div>
      </div>
    );
  }

  // Panel principal
  return (
    <div className="min-h-screen bg-stone-100 px-4 py-10">
      <div className="max-w-2xl mx-auto">
        <div className="flex items-center justify-between mb-8">
          <div>
            <h1 className="text-2xl font-light text-stone-800 tracking-wide">
              RENOVIX
            </h1>
            <p className="text-stone-400 text-sm">Panel de administración</p>
          </div>
          <button
            onClick={cerrar}
            className="text-sm text-stone-500 hover:text-stone-800 underline"
          >
            Cerrar sesión
          </button>
        </div>

        <div className="bg-white border border-stone-200 shadow-sm p-8">
          <h2 className="text-xl font-semibold text-stone-800 mb-6">
            Dar de alta nuevo cliente
          </h2>

          <label className="block text-xs uppercase tracking-widest text-stone-500 mb-1">
            ID del cliente
          </label>
          <p className="text-xs text-stone-400 mb-2">
            Solo letras minúsculas y números, sin espacios. Ej: <strong>cocot</strong>, <strong>urbanlife</strong>
          </p>
          <input
            value={clienteId}
            onChange={(e) => setClienteId(e.target.value.toLowerCase().replace(/[^a-z0-9]/g, ''))}
            placeholder="nuevamarca"
            className="w-full border border-stone-200 px-4 py-3 mb-4 text-sm focus:outline-none focus:border-stone-500"
          />

          <label className="block text-xs uppercase tracking-widest text-stone-500 mb-1">
            Nombre del negocio
          </label>
          <input
            value={nombreNegocio}
            onChange={(e) => setNombreNegocio(e.target.value)}
            placeholder="Nueva Marca"
            className="w-full border border-stone-200 px-4 py-3 mb-4 text-sm focus:outline-none focus:border-stone-500"
          />

          <label className="block text-xs uppercase tracking-widest text-stone-500 mb-1">
            Email del admin del cliente
          </label>
          <input
            type="email"
            value={adminEmail}
            onChange={(e) => setAdminEmail(e.target.value)}
            placeholder="admin@nuevamarca.com"
            className="w-full border border-stone-200 px-4 py-3 mb-4 text-sm focus:outline-none focus:border-stone-500"
          />

          <label className="block text-xs uppercase tracking-widest text-stone-500 mb-1">
            Contraseña inicial del cliente
          </label>
          <input
            type="password"
            value={adminPassword}
            onChange={(e) => setAdminPassword(e.target.value)}
            placeholder="Mínimo 6 caracteres"
            className="w-full border border-stone-200 px-4 py-3 mb-6 text-sm focus:outline-none focus:border-stone-500"
          />

          {clienteId && (
            <div className="bg-stone-50 border border-stone-200 p-4 mb-6 text-sm text-stone-600">
              <p>🌐 URL del cliente: <strong>{clienteId}.renovix.com.ar</strong></p>
              <p>🔧 Panel admin: <strong>{clienteId}.renovix.com.ar/admin</strong></p>
            </div>
          )}

          <button
            onClick={darDeAlta}
            disabled={cargando}
            className="w-full bg-stone-900 text-white py-3 text-sm tracking-widest uppercase hover:bg-stone-700 transition-colors disabled:opacity-50"
          >
            {cargando ? 'Procesando...' : 'Dar de alta cliente'}
          </button>

          {resultado && (
            <div
              className={`mt-6 p-4 text-sm whitespace-pre-line border ${
                resultado.ok
                  ? 'bg-green-50 border-green-200 text-green-800'
                  : 'bg-red-50 border-red-200 text-red-800'
              }`}
            >
              {resultado.mensaje}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
