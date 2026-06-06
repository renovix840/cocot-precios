import { useEffect, useState } from 'react';

import Header from './components/Header';
import Hero from './components/Hero';
import About from './components/About';
import Collections from './components/Collections';
import Wholesale from './components/Wholesale';
import Contact from './components/Contact';
import Footer from './components/Footer';
import Maintenance from './components/Maintenance';
import AdminRenovix from './components/AdminRenovix';

function App() {
  const [mostrarMayorista, setMostrarMayorista] = useState(true);
  const [esAdmin, setEsAdmin] = useState(false);
  const [esSuperAdmin, setEsSuperAdmin] = useState(false);

  useEffect(() => {
    const hostname = window.location.hostname;
    const rutaActual = window.location.pathname.toLowerCase();

    // Panel super admin de Renovix
    if (hostname === 'admin.renovix.com.ar') {
      setEsSuperAdmin(true);
      return;
    }

    // Panel admin del cliente
    setEsAdmin(rutaActual === '/admin');

    const valor = localStorage.getItem('mostrarMayorista');
    setMostrarMayorista(valor !== 'false');
  }, []);

  if (esSuperAdmin) {
    return <AdminRenovix />;
  }

  if (esAdmin) {
    return <Maintenance />;
  }

  return (
    <div className="min-h-screen">
      <Header />
      <Hero />
      <About />
      <Collections />

      {mostrarMayorista && <Wholesale />}

      <Contact />
      <Footer />
    </div>
  );
}

export default App;
